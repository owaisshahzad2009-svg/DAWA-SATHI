import { getLanguageConfig } from '../i18n/translations';
import { SupportedLanguage } from '../types';

export interface SpeechListenResult {
  transcript: string;
  confidence: number;
  isFinal: boolean;
  audioBlob?: Blob;
  audioMimeType?: string;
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

// Audible cue tone when mic starts or stops so laptop users hear recording state clearly
export function playMicCue(type: 'start' | 'stop'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = type === 'start' ? [523.25, 698.46] : [659.25, 493.88];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.18);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore audio context errors if blocked
  }
}

const ttsCache = new Map<string, string>();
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

export function stopSpeaking(): void {
  if (activeSpeakAbort) {
    activeSpeakAbort.abort();
    activeSpeakAbort = null;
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

function speakWithBrowserSynthesis(
  text: string,
  language: SupportedLanguage,
  finish: () => void,
  onStart?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onStart?.();
    finish();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const config = getLanguageConfig(language);
    utterance.lang = config.bcp47;
    utterance.volume = 1.0;
    utterance.rate = 0.88; // Clear, unhurried pace for older adults
    utterance.pitch = 1.0;

    const voices = cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
    const exactVoice =
      voices.find((v) => v.lang.toLowerCase() === config.bcp47.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(language.toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase() === 'hi-in') ||
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    if (exactVoice) {
      utterance.voice = exactVoice;
    }

    utterance.onstart = () => onStart?.();
    utterance.onend = finish;
    utterance.onerror = finish;

    onStart?.();
    window.speechSynthesis.speak(utterance);

    // Prevent Chrome/Edge from pausing long utterances mid-sentence
    activeResumeInterval = window.setInterval(() => {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10000);

    activeFallbackTimer = window.setTimeout(finish, Math.max(5000, text.length * 105));
  } catch {
    onStart?.();
    finish();
  }
}

export function speakText(
  text: string,
  language: SupportedLanguage,
  options?: { onStart?: () => void; onEnd?: () => void }
): void {
  const cleaned = text.trim();
  if (!cleaned) {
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

  const playDataUri = async (dataUri: string): Promise<boolean> => {
    if (ended) return true;
    try {
      const audio = new Audio(dataUri);
      audio.volume = 1.0;
      activeAudioEl = audio;
      audio.onended = finish;
      audio.onerror = () => {
        if (!ended) {
          speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
        }
      };
      options?.onStart?.();
      await audio.play();
      activeFallbackTimer = window.setTimeout(finish, Math.max(8000, cleaned.length * 130));
      return true;
    } catch {
      return false;
    }
  };

  const cacheKey = `${language}|${cleaned}`;
  const cachedUri = ttsCache.get(cacheKey);
  if (cachedUri) {
    void playDataUri(cachedUri).then((ok) => {
      if (!ok && !ended) {
        speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
      }
    });
    return;
  }

  // Use crystal-clear Gemini TTS when online so all 8 Indian languages are loudly & clearly audible on laptops
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    const controller = new AbortController();
    activeSpeakAbort = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 6500);
    options?.onStart?.();

    void fetch('/api/voice/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleaned, language }),
      signal: controller.signal,
    })
      .then(async (res) => {
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error('TTS request failed');
        const json = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!json.audioBase64) throw new Error('Missing TTS audio');
        const dataUri = `data:${json.mimeType || 'audio/wav'};base64,${json.audioBase64}`;
        if (ttsCache.size >= 24) {
          const oldest = ttsCache.keys().next().value;
          if (oldest) ttsCache.delete(oldest);
        }
        ttsCache.set(cacheKey, dataUri);
        const played = await playDataUri(dataUri);
        if (!played && !ended) {
          speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
        }
      })
      .catch((err) => {
        clearTimeout(timeoutId);
        if (controller.signal.aborted && activeSpeakAbort !== controller) {
          return;
        }
        if (!ended) {
          speakWithBrowserSynthesis(cleaned, language, finish, options?.onStart);
        }
        void err;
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

    // 1. Start noise-suppressed laptop/mobile mic capture + live volume meter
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

          // Web Audio level meter + automatic post-speech pause detection
          try {
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              this.audioCtx = ctx;
              const src = ctx.createMediaStreamSource(stream);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 512;
              src.connect(analyser);
              const data = new Uint8Array(analyser.frequencyBinCount);
              let lastVoiceTs = 0;

              this.levelInterval = window.setInterval(() => {
                if (!this.active) return;
                analyser.getByteTimeDomainData(data);
                let sumSq = 0;
                for (let i = 0; i < data.length; i++) {
                  const norm = (data[i] - 128) / 128;
                  sumSq += norm * norm;
                }
                const rms = Math.sqrt(sumSq / data.length);
                const level = Math.min(100, Math.round(rms * 420));
                params.onVolumeLevel?.(level);

                if (rms > 0.025) {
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
                } else if (
                  this.hasReceivedSpeech &&
                  lastVoiceTs > 0 &&
                  Date.now() - lastVoiceTs > 1800 &&
                  this.autoStopTimer === null
                ) {
                  // Pause of 1.8s after speaking -> auto-finish cleanly
                  this.autoStopTimer = window.setTimeout(() => {
                    if (this.active) {
                      this.finish();
                    }
                  }, 150);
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
          // If SpeechRecognition isn't available either, report error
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
      recognition.continuous = false;
      recognition.maxAlternatives = 2;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (!this.active) return;
        this.hasReceivedSpeech = true;
        if (this.silenceTimer !== null) {
          clearTimeout(this.silenceTimer);
          this.silenceTimer = null;
        }

        const lastIdx = event.results.length - 1;
        const result = event.results[lastIdx];
        if (!result) return;
        const alt = result[0];
        const transcript = (alt?.transcript ?? '').trim();
        const confidence =
          typeof alt?.confidence === 'number' && alt.confidence > 0 ? alt.confidence : 0.82;

        if (transcript) {
          this.latestTranscript = transcript;
          this.latestConfidence = confidence;
        }

        if (result.isFinal) {
          this.finish();
        } else {
          params.onInterim(transcript);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (!this.active) return;
        // If MediaRecorder is actively capturing speech on laptop, ignore transient browser STT errors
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
        // If MediaRecorder is active and recording, let it finish naturally or on pause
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
        return; // onstop will deliver the Blob + transcript
      } catch {
        // fall through to immediate delivery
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
          gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.16 + 0.04);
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
