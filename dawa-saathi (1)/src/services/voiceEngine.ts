import { getLanguageConfig } from '../i18n/translations';
import { SupportedLanguage } from '../types';

export interface SpeechListenResult {
  transcript: string;
  confidence: number;
  isFinal: boolean;
  audioBlob?: Blob;
  audioMimeType?: string;
}

export type VoicePersona = 'Kore' | 'Charon';

export interface VoicePreferences {
  muted: boolean;
  slowPace: boolean;
  voiceName: VoicePersona;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isVoiceInputSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const hasMediaRecorder =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';
  return isSpeechRecognitionSupported() || hasMediaRecorder;
}

let voicePreferences: VoicePreferences = {
  muted: false,
  slowPace: true,
  voiceName: 'Kore',
};

export function getVoicePreferences(): VoicePreferences {
  return { ...voicePreferences };
}

export function setVoicePreferences(next: Partial<VoicePreferences>): VoicePreferences {
  voicePreferences = { ...voicePreferences, ...next };
  if (voicePreferences.muted) {
    stopSpeaking();
  }
  return getVoicePreferences();
}

let sharedAudioCtx: AudioContext | null = null;
let pendingAutoplaySpeech: {
  text: string;
  language: SupportedLanguage;
  options?: { onStart?: () => void; onEnd?: () => void };
} | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockVoiceAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  if (pendingAutoplaySpeech && !voicePreferences.muted) {
    const queued = pendingAutoplaySpeech;
    pendingAutoplaySpeech = null;
    speakText(queued.text, queued.language, queued.options);
  }
}

if (typeof window !== 'undefined') {
  const handleFirstGesture = () => {
    unlockVoiceAudio();
  };
  window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
  window.addEventListener('keydown', handleFirstGesture, { passive: true });
}

// Audible cue tone when mic starts or stops so laptop & phone users hear recording state clearly
export function playMicCue(type: 'start' | 'stop'): void {
  if (voicePreferences.muted) return;
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = type === 'start' ? [523.25, 698.46] : [659.25, 493.88];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.18);
    });
  } catch {
    // Ignore audio context errors if blocked
  }
}

const ttsBufferCache = new Map<string, ArrayBuffer>();
const inflightTtsRequests = new Map<string, Promise<ArrayBuffer>>();
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeSpeakAbort: AbortController | null = null;
let activeFallbackTimer: number | null = null;
let activeResumeInterval: number | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const loadVoices = () => {
    cachedVoices = window.speechSynthesis.getVoices();
  };
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function stopSpeaking(): void {
  pendingAutoplaySpeech = null;
  if (activeSpeakAbort) {
    activeSpeakAbort.abort();
    activeSpeakAbort = null;
  }
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore
    }
    activeBufferSource = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeFallbackTimer !== null) {
    clearTimeout(activeFallbackTimer);
    activeFallbackTimer = null;
  }
  if (activeResumeInterval !== null) {
    clearInterval(activeResumeInterval);
    activeResumeInterval = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function splitIntoSpeakableChunks(text: string): string[] {
  const parts = text
    .split(/(?<=[।.!?])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

function speakWithBrowserSynthesis(
  text: string,
  language: SupportedLanguage,
  finish: () => void,
  onStart?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || voicePreferences.muted) {
    finish();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const config = getLanguageConfig(language);
    const voices = cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
    const exactVoice =
      voices.find((v) => v.lang.toLowerCase() === config.bcp47.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(language.toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase() === 'hi-in') ||
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    const chunks = splitIntoSpeakableChunks(text);
    let idx = 0;
    let startedOnce = false;

    const speakNext = () => {
      if (idx >= chunks.length || voicePreferences.muted) {
        finish();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[idx]);
      utterance.lang = config.bcp47;
      utterance.volume = 1.0;
      utterance.rate = voicePreferences.slowPace ? 0.86 : 1.0;
      utterance.pitch = voicePreferences.voiceName === 'Charon' ? 0.92 : 1.02;
      if (exactVoice) utterance.voice = exactVoice;

      utterance.onstart = () => {
        if (!startedOnce) {
          startedOnce = true;
          onStart?.();
        }
      };
      utterance.onend = () => {
        idx += 1;
        speakNext();
      };
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    };

    onStart?.();
    speakNext();

    activeResumeInterval = window.setInterval(() => {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10000);

    activeFallbackTimer = window.setTimeout(finish, Math.max(6000, text.length * 125));
  } catch {
    finish();
  }
}

function sanitizeSpeechText(raw: string): string {
  return raw
    .replace(/[*_`#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildTtsCacheKey(text: string, language: SupportedLanguage): string {
  return `${language}|${voicePreferences.voiceName}|${voicePreferences.slowPace ? 'slow' : 'norm'}|${text}`;
}

function fetchTtsAudio(
  cleaned: string,
  language: SupportedLanguage,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  const cacheKey = buildTtsCacheKey(cleaned, language);
  const existing = ttsBufferCache.get(cacheKey);
  if (existing) return Promise.resolve(existing);

  const inflight = inflightTtsRequests.get(cacheKey);
  if (inflight) return inflight;

  const reqPromise = fetch('/api/voice/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: cleaned,
      language,
      slowPace: voicePreferences.slowPace,
      voiceName: voicePreferences.voiceName,
    }),
    signal,
  })
    .then(async (res) => {
      if (!res.ok) throw new Error('TTS request failed');
      const json = (await res.json()) as { audioBase64?: string };
      if (!json.audioBase64) throw new Error('Missing TTS audio');
      const wavBuffer = base64ToArrayBuffer(json.audioBase64);
      if (ttsBufferCache.size >= 36) {
        const oldest = ttsBufferCache.keys().next().value;
        if (oldest) ttsBufferCache.delete(oldest);
      }
      ttsBufferCache.set(cacheKey, wavBuffer);
      return wavBuffer;
    })
    .finally(() => {
      inflightTtsRequests.delete(cacheKey);
    });

  inflightTtsRequests.set(cacheKey, reqPromise);
  return reqPromise;
}

export function prefetchSpeech(text: string, language: SupportedLanguage): void {
  const cleaned = sanitizeSpeechText(text);
  if (!cleaned || voicePreferences.muted) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  void fetchTtsAudio(cleaned, language).catch(() => {});
}

export function speakText(
  text: string,
  language: SupportedLanguage,
  options?: { onStart?: () => void; onEnd?: () => void }
): void {
  const cleaned = sanitizeSpeechText(text);
  if (!cleaned || voicePreferences.muted) {
    options?.onEnd?.();
    return;
  }

  stopSpeaking();

  let ended = false;
  const finish = () => {
    if (!ended) {
      ended = true;
      if (activeFallbackTimer !== null) {
        clearTimeout(activeFallbackTimer);
        activeFallbackTimer = null;
      }
      if (activeResumeInterval !== null) {
        clearInterval(activeResumeInterval);
        activeResumeInterval = null;
      }
      options?.onEnd?.();
    }
  };

  // Play WAV buffer through Web Audio DynamicsCompressor + Gain boost (1.55x) so laptop & phone speakers are crisp and audible
  const playEnhancedBuffer = async (wavBuffer: ArrayBuffer): Promise<'played' | 'blocked' | 'failed'> => {
    if (ended) return 'played';
    try {
      const ctx = getOrCreateAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended') {
          try {
            await ctx.resume();
          } catch {
            return 'blocked';
          }
          if ((ctx.state as string) === 'suspended') {
            return 'blocked';
          }
        }

        const audioBuffer = await ctx.decodeAudioData(wavBuffer.slice(0));
        if (ended) return 'played';

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = voicePreferences.slowPace ? 0.94 : 1.04;

        // Cut sub-95Hz laptop speaker muddiness + boost 2500Hz vocal presence for crystal-clear speech
        const highpassFilter = ctx.createBiquadFilter();
        highpassFilter.type = 'highpass';
        highpassFilter.frequency.setValueAtTime(95, ctx.currentTime);

        const presenceFilter = ctx.createBiquadFilter();
        presenceFilter.type = 'peaking';
        presenceFilter.frequency.setValueAtTime(2500, ctx.currentTime);
        presenceFilter.Q.setValueAtTime(1.0, ctx.currentTime);
        presenceFilter.gain.setValueAtTime(4.0, ctx.currentTime);

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-20, ctx.currentTime);
        compressor.knee.setValueAtTime(18, ctx.currentTime);
        compressor.ratio.setValueAtTime(4, ctx.currentTime);
        compressor.attack.setValueAtTime(0.005, ctx.currentTime);
        compressor.release.setValueAtTime(0.12, ctx.currentTime);

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(1.65, ctx.currentTime);

        source.connect(highpassFilter);
        highpassFilter.connect(presenceFilter);
        presenceFilter.connect(compressor);
        compressor.connect(gainNode);
        gainNode.connect(ctx.destination);

        activeBufferSource = source;
        source.onended = () => {
          if (activeBufferSource === source) {
            activeBufferSource = null;
          }
          finish();
        };

        options?.onStart?.();
        source.start(0);

        const durationMs = Math.ceil((audioBuffer.duration / source.playbackRate.value) * 1000) + 1200;
        activeFallbackTimer = window.setTimeout(finish, Math.max(4000, durationMs));
        return 'played';
      }
    } catch {
      // Fall back to HTMLAudioElement below
    }

    try {
      const blob = new Blob([wavBuffer], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.volume = 1.0;
      audio.playbackRate = voicePreferences.slowPace ? 0.94 : 1.04;
      activeAudioEl = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        finish();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        if (!ended) {
          speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
        }
      };
      options?.onStart?.();
      await audio.play();
      activeFallbackTimer = window.setTimeout(finish, Math.max(8000, cleaned.length * 135));
      return 'played';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        return 'blocked';
      }
      return 'failed';
    }
  };

  const cacheKey = buildTtsCacheKey(cleaned, language);
  const cachedBuf = ttsBufferCache.get(cacheKey);
  if (cachedBuf) {
    void playEnhancedBuffer(cachedBuf).then((status) => {
      if (status === 'blocked' && !ended) {
        pendingAutoplaySpeech = { text: cleaned, language, options };
        finish();
      } else if (status === 'failed' && !ended) {
        speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
      }
    });
    return;
  }

  // Use crystal-clear Gemini TTS when online so all 8 Indian languages are loudly & clearly audible
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    const controller = new AbortController();
    activeSpeakAbort = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 11000);

    void fetchTtsAudio(cleaned, language, controller.signal)
      .then(async (wavBuffer) => {
        clearTimeout(timeoutId);
        const status = await playEnhancedBuffer(wavBuffer);
        if (status === 'blocked' && !ended) {
          pendingAutoplaySpeech = { text: cleaned, language, options };
          finish();
        } else if (status === 'failed' && !ended) {
          speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
        }
      })
      .catch(() => {
        clearTimeout(timeoutId);
        if (controller.signal.aborted && activeSpeakAbort !== controller) {
          return;
        }
        if (!ended) {
          speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
        }
      });
    return;
  }

  speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export class VoiceListener {
  private recognition: SpeechRecognitionInstance | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private levelInterval: number | null = null;
  private silenceTimer: number | null = null;
  private autoStopTimer: number | null = null;
  private maxRecordTimer: number | null = null;
  private audioChunks: BlobPart[] = [];
  private recordedMime = 'audio/webm';
  private hasReceivedSpeech = false;
  private latestTranscript = '';
  private latestConfidence = 0.85;
  private active = false;
  private delivering = false;
  private currentParams: {
    onInterim: (text: string) => void;
    onResult: (result: SpeechListenResult) => void;
    onSilenceTimeout: () => void;
    onError: (err: string) => void;
    onEnd: () => void;
    onVolumeLevel?: (level: number) => void;
  } | null = null;

  start(params: {
    language: SupportedLanguage;
    onInterim: (text: string) => void;
    onResult: (result: SpeechListenResult) => void;
    onSilenceTimeout: () => void;
    onError: (err: string) => void;
    onEnd: () => void;
    onVolumeLevel?: (level: number) => void;
    silenceMs?: number;
  }): boolean {
    this.stop();
    unlockVoiceAudio();

    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    const hasMediaRecorder =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';

    if (!Ctor && !hasMediaRecorder) {
      params.onError('speech-recognition-unsupported');
      return false;
    }

    this.active = true;
    this.delivering = false;
    this.hasReceivedSpeech = false;
    this.latestTranscript = '';
    this.latestConfidence = 0.85;
    this.audioChunks = [];
    this.currentParams = params;

    playMicCue('start');

    const silenceDuration = params.silenceMs ?? 8000;
    this.silenceTimer = window.setTimeout(() => {
      if (this.active && !this.hasReceivedSpeech) {
        this.cleanupHardwareAndTimers();
        this.active = false;
        playMicCue('stop');
        params.onSilenceTimeout();
      }
    }, silenceDuration);

    // Safety cap at 20s so an open mic in a noisy room delivers cleanly
    this.maxRecordTimer = window.setTimeout(() => {
      if (this.active) {
        this.finish();
      }
    }, 20000);

    // 1. Start noise-suppressed laptop/mobile mic capture + adaptive ambient floor volume meter
    if (hasMediaRecorder) {
      void navigator.mediaDevices
        .getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
        })
        .then((stream) => {
          if (!this.active) {
            stream.getTracks().forEach((tr) => tr.stop());
            return;
          }
          this.mediaStream = stream;

          // Web Audio level meter + adaptive noise floor + automatic post-speech pause detection
          try {
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              if (ctx.state === 'suspended') {
                void ctx.resume().catch(() => {});
              }
              this.audioCtx = ctx;
              const src = ctx.createMediaStreamSource(stream);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 512;
              src.connect(analyser);
              const data = new Uint8Array(analyser.frequencyBinCount);
              let lastVoiceTs = 0;
              let ambientFloor = 0.008;
              let frameCount = 0;
              let consecutiveVoiced = 0;

              this.levelInterval = window.setInterval(() => {
                if (!this.active) return;
                analyser.getByteTimeDomainData(data);
                let sumSq = 0;
                for (let i = 0; i < data.length; i++) {
                  const norm = (data[i] - 128) / 128;
                  sumSq += norm * norm;
                }
                const rms = Math.sqrt(sumSq / data.length);
                frameCount += 1;

                if (frameCount <= 5) {
                  ambientFloor = frameCount === 1 ? rms : ambientFloor * 0.65 + rms * 0.35;
                } else if (rms < ambientFloor * 1.4) {
                  ambientFloor = ambientFloor * 0.92 + rms * 0.08;
                }

                const voiceThreshold = Math.max(0.014, Math.min(0.06, ambientFloor * 2.2));
                const normalizedAboveFloor = Math.max(0, rms - ambientFloor * 0.7);
                const level = Math.min(100, Math.round(normalizedAboveFloor * 620));
                params.onVolumeLevel?.(level);

                if (rms > voiceThreshold) {
                  consecutiveVoiced += 1;
                  if (consecutiveVoiced >= 2 || this.hasReceivedSpeech) {
                    lastVoiceTs = Date.now();
                    if (!this.hasReceivedSpeech) {
                      this.hasReceivedSpeech = true;
                      if (this.silenceTimer !== null) {
                        clearTimeout(this.silenceTimer);
                        this.silenceTimer = null;
                      }
                    }
                    if (this.autoStopTimer !== null) {
                      clearTimeout(this.autoStopTimer);
                      this.autoStopTimer = null;
                    }
                  }
                } else {
                  consecutiveVoiced = 0;
                  if (
                    this.hasReceivedSpeech &&
                    lastVoiceTs > 0 &&
                    Date.now() - lastVoiceTs > 2000 &&
                    this.autoStopTimer === null
                  ) {
                    this.autoStopTimer = window.setTimeout(() => {
                      if (this.active) {
                        this.finish();
                      }
                    }, 150);
                  }
                }
              }, 80);
            }
          } catch {
            // Level meter optional
          }

          try {
            const chosenMime = pickSupportedAudioMime();
            const recorder = chosenMime
              ? new MediaRecorder(stream, { mimeType: chosenMime })
              : new MediaRecorder(stream);
            this.recordedMime = recorder.mimeType || chosenMime || 'audio/webm';
            this.mediaRecorder = recorder;

            recorder.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) {
                this.audioChunks.push(ev.data);
              }
            };

            recorder.onstop = () => {
              if (!this.delivering) return;
              const blob =
                this.audioChunks.length > 0
                  ? new Blob(this.audioChunks, { type: this.recordedMime })
                  : undefined;
              const transcript = this.latestTranscript;
              const confidence = this.latestConfidence;
              const mime = this.recordedMime;
              const savedParams = this.currentParams;
              this.cleanupHardwareAndTimers();
              this.active = false;
              this.delivering = false;
              savedParams?.onResult({
                transcript,
                confidence,
                isFinal: true,
                audioBlob: blob,
                audioMimeType: mime,
              });
            };

            recorder.start(250);
          } catch {
            // Fall back to SpeechRecognition only if MediaRecorder cannot start
          }
        })
        .catch(() => {
          if (!Ctor && this.active) {
            this.cleanupHardwareAndTimers();
            this.active = false;
            params.onError('microphone-permission-denied');
          }
        });
    }

    // 2. Run SpeechRecognition in parallel for instant interim captions and offline fallback
    if (Ctor) {
      const recognition = new Ctor();
      this.recognition = recognition;
      const config = getLanguageConfig(params.language);
      recognition.lang = config.bcp47;
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 2;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (!this.active) return;
        this.hasReceivedSpeech = true;
        if (this.silenceTimer !== null) {
          clearTimeout(this.silenceTimer);
          this.silenceTimer = null;
        }

        const fullParts: string[] = [];
        let latestConf = 0.85;
        let allFinal = true;
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (!res) continue;
          const alt = res[0];
          const text = (alt?.transcript ?? '').trim();
          if (text) fullParts.push(text);
          if (typeof alt?.confidence === 'number' && alt.confidence > 0) {
            latestConf = alt.confidence;
          }
          if (!res.isFinal) allFinal = false;
        }

        const combinedTranscript = fullParts.join(' ').trim();
        if (combinedTranscript) {
          this.latestTranscript = combinedTranscript;
          this.latestConfidence = latestConf;
          params.onInterim(combinedTranscript);
        }

        if (allFinal && !(this.mediaRecorder && this.mediaRecorder.state === 'recording')) {
          this.finish();
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (!this.active) return;
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
          return;
        }
        this.cleanupHardwareAndTimers();
        this.active = false;
        if (event.error === 'no-speech') {
          params.onSilenceTimeout();
        } else {
          params.onError(event.error);
        }
      };

      recognition.onend = () => {
        if (!this.active || this.delivering) return;
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
          return;
        }
        this.cleanupHardwareAndTimers();
        this.active = false;
        if (this.latestTranscript) {
          params.onResult({
            transcript: this.latestTranscript,
            confidence: this.latestConfidence,
            isFinal: true,
          });
        } else {
          params.onEnd();
        }
      };

      try {
        recognition.start();
      } catch {
        this.recognition = null;
      }
    }

    return true;
  }

  finish(): void {
    if (!this.active || this.delivering) return;
    this.delivering = true;
    playMicCue('stop');

    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      try {
        this.mediaRecorder.stop();
        return;
      } catch {
        // fall through
      }
    }

    const transcript = this.latestTranscript;
    const confidence = this.latestConfidence;
    const savedParams = this.currentParams;
    this.cleanupHardwareAndTimers();
    this.active = false;
    this.delivering = false;
    if (transcript) {
      savedParams?.onResult({ transcript, confidence, isFinal: true });
    } else {
      savedParams?.onSilenceTimeout();
    }
  }

  stop(): void {
    this.delivering = false;
    this.active = false;
    this.cleanupHardwareAndTimers();
  }

  private cleanupHardwareAndTimers(): void {
    if (this.silenceTimer !== null) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.autoStopTimer !== null) {
      clearTimeout(this.autoStopTimer);
      this.autoStopTimer = null;
    }
    if (this.maxRecordTimer !== null) {
      clearTimeout(this.maxRecordTimer);
      this.maxRecordTimer = null;
    }
    if (this.levelInterval !== null) {
      clearInterval(this.levelInterval);
      this.levelInterval = null;
    }
    this.currentParams?.onVolumeLevel?.(0);

    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    if (this.mediaRecorder) {
      try {
        if (this.mediaRecorder.state !== 'inactive') {
          this.mediaRecorder.stop();
        }
      } catch {
        // ignore
      }
      this.mediaRecorder = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((tr) => tr.stop());
      this.mediaStream = null;
    }
    if (this.audioCtx) {
      try {
        void this.audioCtx.close();
      } catch {
        // ignore
      }
      this.audioCtx = null;
    }
  }
}

// Gentle synthesized reminder ringtone using Web Audio API (100% offline, zero external files)
export class ReminderRingtone {
  private ctx: AudioContext | null = null;
  private intervalId: number | null = null;

  start(): void {
    this.stop();
    if (voicePreferences.muted) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const playChime = () => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.16);
          gain.gain.setValueAtTime(0.001, now + idx * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.2, now + idx * 0.16 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.35);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now + idx * 0.16);
          osc.stop(now + idx * 0.16 + 0.38);
        });
      };

      playChime();
      this.intervalId = window.setInterval(playChime, 2600);
    } catch {
      // Ignore Web Audio restrictions if blocked before gesture
    }
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // ignore
      }
      this.ctx = null;
    }
  }
}
