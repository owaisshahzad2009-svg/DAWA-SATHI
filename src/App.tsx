import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Camera,
  Check,
  FileImage,
  Globe,
  HeartPulse,
  Keyboard,
  MessageSquare,
  Mic,
  MicOff,
  Pill,
  Send,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BasicHealthPanel } from './components/BasicHealthPanel';
import { Emergency108Overlay } from './components/Emergency108Overlay';
import { FamilyCaregiverPanel } from './components/FamilyCaregiverPanel';
import { IncomingReminderModal } from './components/IncomingReminderModal';
import { LanguagePicker } from './components/LanguagePicker';
import { MedicineCard } from './components/MedicineCard';
import { PrescriptionStepper } from './components/PrescriptionStepper';
import { OfflineBanner, PWAInstallButton, useOnlineStatus } from './components/PWAInstallButton';
import { enhancePrescriptionImage } from './utils/imageEnhance';
import { getDemoPrescriptionSampleFallback } from './utils/samplePrescription';
import { getMedicineSpokenText } from './data/demoData';
import { getLanguageConfig, TRANSLATIONS } from './i18n/translations';
import {
  detectEmergency,
  detectSpokenLanguage,
  isSingleWordCommandAllowed,
  runOfflineNlu,
} from './services/offlineNlu';
import { getDefaultState, loadOfflineState, saveOfflineState } from './services/offlineStore';
import {
  isVoiceInputSupported,
  speakText,
  stopSpeaking,
  VoiceListener,
} from './services/voiceEngine';
import {
  AnalyzePrescriptionResponse,
  AppView,
  ChatMessage,
  ConversationMode,
  DoseLog,
  FamilyAlert,
  Medicine,
  SupportedLanguage,
  VoiceUnderstandResponse,
} from './types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getCurrentDayLabel(): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[new Date().getDay()] ?? 'Sun';
}

export default function App() {
  const initialDefaults = getDefaultState();
  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguage] = useState<SupportedLanguage>(initialDefaults.language);
  const [languageSelected, setLanguageSelected] = useState(initialDefaults.languageSelected);
  const [showLanguageDrawer, setShowLanguageDrawer] = useState(false);

  const [medicines, setMedicines] = useState<Medicine[]>(initialDefaults.medicines);
  const [doseLogs, setDoseLogs] = useState<DoseLog[]>(initialDefaults.doseLogs);
  const [familyAlerts, setFamilyAlerts] = useState<FamilyAlert[]>(initialDefaults.familyAlerts);
  const [messages, setMessages] = useState<ChatMessage[]>(initialDefaults.messages);

  const [activeView, setActiveView] = useState<AppView>('chat');
  const [desktopRightTab, setDesktopRightTab] = useState<'medicines' | 'health'>('medicines');
  const [mode, setMode] = useState<ConversationMode>('onboarding_language');

  // Voice & Noise states
  const [isListening, setIsListening] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [noiseFailures, setNoiseFailures] = useState(0);
  const [pulseMicPrompt, setPulseMicPrompt] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Prescription scanning states
  const [pendingMeds, setPendingMeds] = useState<Medicine[]>([]);
  const [pendingIndex, setPendingIndex] = useState(0);
  const [isBlurryScan, setIsBlurryScan] = useState(false);
  const [scanImagePreview, setScanImagePreview] = useState<string | undefined>(undefined);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  // Misheard drug confirmation
  const [misheardCandidate, setMisheardCandidate] = useState<string | null>(null);

  // Overlays
  const [activeReminderMed, setActiveReminderMed] = useState<Medicine | null>(null);
  const [showEmergency, setShowEmergency] = useState(false);

  // Demo text fallback
  const [showDemoInput, setShowDemoInput] = useState(false);
  const [demoText, setDemoText] = useState('');

  const isOnline = useOnlineStatus();
  const listenerRef = useRef<VoiceListener | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const greetedOnBootRef = useRef(false);

  const t = TRANSLATIONS[language];
  const langConfig = getLanguageConfig(language);

  // Speak-first, then show large text
  const speakAndShow = useCallback(
    (
      text: string,
      targetLang: SupportedLanguage,
      extra?: Partial<Omit<ChatMessage, 'id' | 'sender' | 'text' | 'timestamp' | 'language'>>
    ) => {
      speakText(text, targetLang, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });

      const msg: ChatMessage = {
        id: makeId('msg'),
        sender: 'assistant',
        text,
        timestamp: Date.now(),
        language: targetLang,
        ...extra,
      };
      setMessages((prev) => [...prev.slice(-30), msg]);
    },
    []
  );

  // Hydrate offline data from IndexedDB / localStorage
  useEffect(() => {
    let mounted = true;
    loadOfflineState().then((stored) => {
      if (!mounted) return;
      setLanguage(stored.language);
      setLanguageSelected(stored.languageSelected);
      setMedicines(stored.medicines);
      setDoseLogs(stored.doseLogs);
      setFamilyAlerts(stored.familyAlerts);
      setMessages(stored.messages);
      setMode(stored.languageSelected ? 'idle' : 'onboarding_language');
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist offline data on changes
  useEffect(() => {
    if (!hydrated) return;
    void saveOfflineState({
      language,
      languageSelected,
      medicines,
      doseLogs,
      familyAlerts,
      messages,
    });
  }, [hydrated, language, languageSelected, medicines, doseLogs, familyAlerts, messages]);

  // Initial voice greeting on load
  useEffect(() => {
    if (!hydrated || greetedOnBootRef.current) return;
    greetedOnBootRef.current = true;
    if (!languageSelected && messages.length === 0) {
      speakAndShow(TRANSLATIONS.hi.onboardingPrompt, 'hi');
    }
  }, [hydrated, languageSelected, messages.length, speakAndShow]);

  // Scroll chat to newest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pendingMeds, isBlurryScan, noiseFailures]);

  // Cleanup voice listener on unmount
  useEffect(() => {
    return () => {
      listenerRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const handleSelectLanguage = useCallback(
    (chosen: SupportedLanguage) => {
      const cfg = getLanguageConfig(chosen);
      const confirmMsg = TRANSLATIONS[chosen].onboardingConfirm(cfg.nativeName);
      setLanguage(chosen);
      setLanguageSelected(true);
      setShowLanguageDrawer(false);
      setMode('idle');
      setNoiseFailures(0);
      setPulseMicPrompt(false);
      speakAndShow(confirmMsg, chosen);
    },
    [speakAndShow]
  );

  const logDose = useCallback(
    (med: Medicine, status: 'taken' | 'missed', replyLang: SupportedLanguage) => {
      const bundle = TRANSLATIONS[replyLang];
      const newLog: DoseLog = {
        id: makeId('dose'),
        medicineId: med.id,
        medicineName: med.name,
        timing: med.timing[0] ?? 'morning',
        status,
        timestamp: Date.now(),
        dayLabel: getCurrentDayLabel(),
      };
      setDoseLogs((prev) => [...prev, newLog]);
      const reply = status === 'taken' ? bundle.doseTakenReply : bundle.doseMissedReply;
      speakAndShow(reply, replyLang);
      setNoiseFailures(0);
      setPulseMicPrompt(false);
    },
    [speakAndShow]
  );

  const handleEscalateFamily = useCallback(
    (med: Medicine) => {
      const notice = TRANSLATIONS[language].familyNotifiedNotice(med.name);
      const alert: FamilyAlert = {
        id: makeId('alert'),
        medicineName: med.name,
        timestamp: Date.now(),
        reason: 'no_answer_60s',
        message: notice,
      };
      setFamilyAlerts((prev) => [alert, ...prev]);
      speakAndShow(notice, language, { isWarning: true });
    },
    [language, speakAndShow]
  );

  const triggerEmergency = useCallback(
    (lang: SupportedLanguage) => {
      const spoken = TRANSLATIONS[lang].emergencySpoken;
      setShowEmergency(true);
      setActiveReminderMed(null);
      speakAndShow(spoken, lang, { isEmergency: true });
    },
    [speakAndShow]
  );

  // Confirm or reject prescription flow
  const handleConfirmPrescriptionYes = useCallback(() => {
    if (pendingMeds.length > 0) {
      setMedicines(pendingMeds);
    }
    setPendingMeds([]);
    setPendingIndex(0);
    setScanImagePreview(undefined);
    setIsBlurryScan(false);
    setMode('idle');
    speakAndShow(t.prescriptionSaved, language);
  }, [language, pendingMeds, speakAndShow, t.prescriptionSaved]);

  const handleConfirmPrescriptionNo = useCallback(() => {
    setPendingMeds([]);
    setPendingIndex(0);
    setScanImagePreview(undefined);
    setIsBlurryScan(false);
    setMode('idle');
    speakAndShow(t.retakePhotoPrompt, language);
    fileInputRef.current?.click();
  }, [language, speakAndShow, t.retakePhotoPrompt]);

  // Process any voice or demo text transcript
  const processTranscript = useCallback(
    async (rawTranscript: string, confidence = 0.9) => {
      const cleaned = rawTranscript.trim();
      if (!cleaned) return;

      const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
      const singleWordAllowed = isSingleWordCommandAllowed(cleaned, mode);

      // Noise / low confidence / under 2 words guard
      if (!singleWordAllowed && (confidence < 0.55 || wordCount < 2)) {
        setNoiseFailures((prev) => prev + 1);
        setPulseMicPrompt(true);
        speakAndShow(t.noiseRetryPrompt, language, { isWarning: true });
        return;
      }

      // Valid speech arrived -> reset noise counter
      setNoiseFailures(0);
      setPulseMicPrompt(false);

      // Append user transcript bubble
      setMessages((prev) => [
        ...prev.slice(-30),
        {
          id: makeId('usr'),
          sender: 'user',
          text: cleaned,
          timestamp: Date.now(),
          language,
        },
      ]);

      // Immediate zero-latency emergency safety check
      if (detectEmergency(cleaned)) {
        triggerEmergency(language);
        return;
      }

      // Onboarding language selection check
      if (mode === 'onboarding_language') {
        const spokenLang = detectSpokenLanguage(cleaned);
        if (spokenLang) {
          handleSelectLanguage(spokenLang);
          return;
        }
      }

      // Active incoming reminder call voice handling
      if (activeReminderMed) {
        const offlineRes = runOfflineNlu({
          transcript: cleaned,
          language,
          mode: 'reminder_call',
          medicines,
        });
        if (offlineRes.intent === 'dose_taken') {
          const med = activeReminderMed;
          setActiveReminderMed(null);
          logDose(med, 'taken', language);
          return;
        }
        if (offlineRes.intent === 'dose_missed') {
          const med = activeReminderMed;
          setActiveReminderMed(null);
          logDose(med, 'missed', language);
          return;
        }
      }

      setIsProcessing(true);
      let nluResult: VoiceUnderstandResponse | null = null;

      if (isOnline) {
        try {
          const res = await fetch('/api/voice/understand', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              transcript: cleaned,
              language,
              mode,
              medicines,
              currentReminderMed: activeReminderMed?.name,
            }),
          });
          if (res.ok) {
            nluResult = (await res.json()) as VoiceUnderstandResponse;
          }
        } catch {
          // Fall back to offline NLU on network failure
        }
      }

      if (!nluResult) {
        nluResult = runOfflineNlu({
          transcript: cleaned,
          language,
          mode,
          medicines,
        });
      }

      setIsProcessing(false);

      if (nluResult.isEmergency || nluResult.intent === 'emergency') {
        triggerEmergency(language);
        return;
      }

      if (nluResult.intent === 'select_language' && nluResult.detectedLanguage) {
        handleSelectLanguage(nluResult.detectedLanguage);
        return;
      }

      if (mode === 'confirming_prescription' || mode === 'reviewing_prescription') {
        if (nluResult.intent === 'confirm_yes') {
          handleConfirmPrescriptionYes();
          return;
        }
        if (nluResult.intent === 'confirm_no') {
          handleConfirmPrescriptionNo();
          return;
        }
      }

      if (mode === 'confirming_misheard_drug') {
        if (nluResult.intent === 'confirm_yes') {
          const confirmed = misheardCandidate ?? 'Metformin 500 mg';
          const matchedMed =
            medicines.find((m) =>
              m.name.toLowerCase().includes(confirmed.split(' ')[0].toLowerCase())
            ) ?? medicines[0];
          setMisheardCandidate(null);
          setMode('idle');
          if (matchedMed) {
            speakAndShow(getMedicineSpokenText(matchedMed, language), language);
          } else {
            speakAndShow(t.prescriptionSaved, language);
          }
          return;
        }
        if (nluResult.intent === 'confirm_no') {
          setMisheardCandidate(null);
          setMode('idle');
          setPulseMicPrompt(true);
          speakAndShow(t.noiseRetryPrompt, language);
          return;
        }
      }

      if (nluResult.intent === 'dose_taken') {
        const targetMed = activeReminderMed ?? medicines[0];
        if (activeReminderMed) setActiveReminderMed(null);
        if (targetMed) {
          logDose(targetMed, 'taken', language);
          return;
        }
      }

      if (nluResult.intent === 'dose_missed') {
        const targetMed = activeReminderMed ?? medicines[0];
        if (activeReminderMed) setActiveReminderMed(null);
        if (targetMed) {
          logDose(targetMed, 'missed', language);
          return;
        }
      }

      if (nluResult.intent === 'clarify_drug' && nluResult.heardDrugOrDose) {
        setMisheardCandidate(nluResult.heardDrugOrDose);
        setMode('confirming_misheard_drug');
        speakAndShow(t.misheardConfirm(nluResult.heardDrugOrDose), language);
        return;
      }

      if (nluResult.intent === 'scan_prescription') {
        speakAndShow(t.cameraLabel, language);
        fileInputRef.current?.click();
        return;
      }

      speakAndShow(nluResult.replyText || t.unknownQuestion, language, {
        intent: nluResult.intent,
      });
    },
    [
      activeReminderMed,
      handleConfirmPrescriptionNo,
      handleConfirmPrescriptionYes,
      handleSelectLanguage,
      isOnline,
      language,
      logDose,
      medicines,
      misheardCandidate,
      mode,
      speakAndShow,
      t,
      triggerEmergency,
    ]
  );

  // Start dual-path voice listening (noise-suppressed audio capture + live browser interim)
  const startListening = useCallback(() => {
    if (isListening) {
      listenerRef.current?.finish();
      setMicLevel(0);
      return;
    }

    setIsSpeaking(false);
    stopSpeaking();

    if (!isVoiceInputSupported()) {
      setShowDemoInput(true);
      setNoiseFailures((prev) => prev + 1);
      setPulseMicPrompt(true);
      speakAndShow(t.noiseRetryPrompt, language, { isWarning: true });
      return;
    }

    if (!listenerRef.current) {
      listenerRef.current = new VoiceListener();
    }

    setInterimText('');
    setMicLevel(0);
    const started = listenerRef.current.start({
      language,
      silenceMs: 8000,
      onVolumeLevel: (lvl) => setMicLevel(lvl),
      onInterim: (txt) => setInterimText(txt),
      onResult: async (res) => {
        setIsListening(false);
        setInterimText('');
        setMicLevel(0);

        let finalTranscript = res.transcript.trim();
        let finalConfidence = res.confidence;

        if (res.audioBlob && res.audioBlob.size > 800 && isOnline) {
          setIsProcessing(true);
          try {
            const audioDataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result ?? ''));
              reader.onerror = () => reject(new Error('Audio read failed'));
              reader.readAsDataURL(res.audioBlob!);
            });
            const audioBase64 = audioDataUrl.split(',')[1] ?? '';
            if (audioBase64) {
              const transcribeRes = await fetch('/api/voice/transcribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  audioBase64,
                  mimeType: res.audioMimeType || res.audioBlob.type || 'audio/webm',
                  language,
                  medicines,
                }),
              });
              if (transcribeRes.ok) {
                const json = (await transcribeRes.json()) as {
                  transcript?: string;
                  confidence?: number;
                };
                if (json.transcript && json.transcript.trim().length > 0) {
                  finalTranscript = json.transcript.trim();
                  finalConfidence = json.confidence ?? 0.94;
                }
              }
            }
          } catch {
            // Keep Web Speech fallback transcript if audio transcription fails
          } finally {
            setIsProcessing(false);
          }
        }

        if (!finalTranscript) {
          setNoiseFailures((prev) => prev + 1);
          setPulseMicPrompt(true);
          speakAndShow(t.noiseRetryPrompt, language, { isWarning: true });
          return;
        }

        void processTranscript(finalTranscript, finalConfidence);
      },
      onSilenceTimeout: () => {
        setIsListening(false);
        setInterimText('');
        setMicLevel(0);
        // 8s silence: ask once "Kya aap wahan hain?" and wait quietly
        speakAndShow(t.silenceCheckPrompt, language);
      },
      onError: () => {
        setIsListening(false);
        setInterimText('');
        setMicLevel(0);
        setNoiseFailures((prev) => prev + 1);
        setPulseMicPrompt(true);
        speakAndShow(t.noiseRetryPrompt, language, { isWarning: true });
      },
      onEnd: () => {
        setIsListening(false);
        setInterimText('');
        setMicLevel(0);
      },
    });

    if (started) {
      setIsListening(true);
    }
  }, [isListening, isOnline, language, medicines, processTranscript, speakAndShow, t]);

  // Analyze prescription image (real camera/upload or sample prescription)
  const analyzePrescriptionImage = useCallback(
    async (base64: string, mimeType: string, previewUrl: string, isDemoSample = false) => {
      setIsAnalyzingImage(true);
      setIsBlurryScan(false);
      setScanImagePreview(previewUrl);
      setPendingMeds([]);
      setPendingIndex(0);

      setMessages((prev) => [
        ...prev.slice(-30),
        {
          id: makeId('usr-img'),
          sender: 'user',
          text: 'Yeh meri dawai hai, samjhao.',
          timestamp: Date.now(),
          language,
          imagePreview: previewUrl,
        },
      ]);

      try {
        let data: AnalyzePrescriptionResponse | null = null;

        if (isOnline) {
          const res = await fetch('/api/prescription/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: base64,
              mimeType,
              language,
            }),
          });
          if (res.ok) {
            data = (await res.json()) as AnalyzePrescriptionResponse;
          } else if (!isDemoSample) {
            const errJson = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(errJson.error || 'Vision analysis failed');
          }
        }

        if (!data && isDemoSample) {
          data = getDemoPrescriptionSampleFallback(language);
        }

        if (!data) {
          setIsBlurryScan(true);
          speakAndShow(t.blurryPrescription, language, { isWarning: true });
          return;
        }

        if (data.unclear || data.medicines.length === 0) {
          setIsBlurryScan(true);
          setMode('idle');
          speakAndShow(t.blurryPrescription, language, { isWarning: true });
          return;
        }

        const parsedMeds: Medicine[] = data.medicines.map((m, i) => ({
          id: makeId(`scan-${i}`),
          name: m.name,
          dose: m.dose,
          purpose: m.purpose,
          purposeMap: { [language]: m.purpose },
          timing: m.timing.length > 0 ? m.timing : ['morning'],
          foodRelation: m.foodRelation,
          spokenExplanation: { [language]: m.spokenExplanation },
          customSpokenExplanation: m.spokenExplanation,
        }));

        setPendingMeds(parsedMeds);
        setPendingIndex(0);
        setMode('reviewing_prescription');

        // Read the first medicine immediately (speak-first!)
        const firstText = getMedicineSpokenText(parsedMeds[0], language);
        speakAndShow(firstText, language);
      } catch {
        setIsBlurryScan(true);
        speakAndShow(t.blurryPrescription, language, { isWarning: true });
      } finally {
        setIsAnalyzingImage(false);
      }
    },
    [isOnline, language, speakAndShow, t.blurryPrescription]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsAnalyzingImage(true);
    try {
      const enhanced = await enhancePrescriptionImage(file);
      if (enhanced.base64) {
        await analyzePrescriptionImage(
          enhanced.base64,
          enhanced.mimeType,
          enhanced.previewUrl,
          false
        );
        return;
      }
    } catch {
      // Fallback to raw reader below if enhancement fails
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) {
        setIsAnalyzingImage(false);
        return;
      }
      const base64 = dataUrl.slice(commaIdx + 1);
      const mimeType = file.type || 'image/jpeg';
      void analyzePrescriptionImage(base64, mimeType, dataUrl, false);
    };
    reader.onerror = () => {
      setIsAnalyzingImage(false);
    };
    reader.readAsDataURL(file);
  };

  const handleUseSamplePrescription = async () => {
    const sampleUrl = '/src/assets/images/sample_prescription_1795334897219.jpg';
    try {
      const resp = await fetch(sampleUrl);
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result ?? '');
        const base64 = dataUrl.split(',')[1] ?? '';
        void analyzePrescriptionImage(base64, 'image/jpeg', sampleUrl, true);
      };
      reader.readAsDataURL(blob);
    } catch {
      const fallback = getDemoPrescriptionSampleFallback(language);
      const parsedMeds: Medicine[] = fallback.medicines.map((m, i) => ({
        id: makeId(`scan-${i}`),
        name: m.name,
        dose: m.dose,
        purpose: m.purpose,
        purposeMap: { [language]: m.purpose },
        timing: m.timing,
        foodRelation: m.foodRelation,
        spokenExplanation: { [language]: m.spokenExplanation },
      }));
      setPendingMeds(parsedMeds);
      setPendingIndex(0);
      setScanImagePreview(sampleUrl);
      setMode('reviewing_prescription');
      speakAndShow(getMedicineSpokenText(parsedMeds[0], language), language);
    }
  };

  const handleStepNextMedicine = () => {
    if (pendingIndex < pendingMeds.length - 1) {
      const nextIdx = pendingIndex + 1;
      setPendingIndex(nextIdx);
      speakAndShow(getMedicineSpokenText(pendingMeds[nextIdx], language), language);
    } else {
      setMode('confirming_prescription');
      speakAndShow(t.askConfirmPrescription, language);
    }
  };

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoText.trim()) return;
    const text = demoText.trim();
    setDemoText('');
    void processTranscript(text, 0.92);
  };

  // Determine today's latest dose status per medicine
  const getTodayStatus = (medId: string): 'taken' | 'missed' | null => {
    const todayStr = new Date().toDateString();
    const todays = doseLogs.filter(
      (l) => l.medicineId === medId && new Date(l.timestamp).toDateString() === todayStr
    );
    if (todays.length === 0) return null;
    return todays[todays.length - 1].status;
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111827] flex flex-col">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E6E8EC] bg-[#F8F9FA]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
          {/* Zone 1: Brand Title */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('chat');
            }}
            className="flex items-center gap-2.5 text-xl sm:text-2xl font-extrabold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#18202C] text-white">
              <HeartPulse className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Dawa Saathi</span>
          </a>

          {/* Zone 2: Desktop Single-Line View Links */}
          <nav aria-label="Primary views" className="hidden lg:flex items-center gap-7 text-base font-bold text-[#6B7280]">
            <button
              type="button"
              onClick={() => setActiveView('chat')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'chat'
                  ? 'text-[#111827] underline decoration-[#235D52] decoration-2 underline-offset-8'
                  : 'hover:text-[#111827]'
              }`}
            >
              {t.navChat}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('medicines')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'medicines'
                  ? 'text-[#111827] underline decoration-[#235D52] decoration-2 underline-offset-8'
                  : 'hover:text-[#111827]'
              }`}
            >
              {t.navMedicines}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('family')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'family'
                  ? 'text-[#111827] underline decoration-[#235D52] decoration-2 underline-offset-8'
                  : 'hover:text-[#111827]'
              }`}
            >
              {t.navFamily}
            </button>
          </nav>

          {/* Zone 3: Language Switcher + PWA Install */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setShowLanguageDrawer((prev) => !prev)}
              aria-expanded={showLanguageDrawer}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E6EA] bg-white px-3.5 py-2 text-base font-extrabold text-[#111827] transition-all hover:border-[#235D52]/40 hover:bg-[#EDF3F1]/60 whitespace-nowrap shrink-0"
            >
              <Globe className="h-4 w-4 text-[#235D52]" aria-hidden="true" />
              <span>{langConfig.nativeName}</span>
            </button>
          </div>
        </div>

        <OfflineBanner label={t.offlineBanner} />
      </header>

      {/* Main Responsive Workspace */}
      <main id="top" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:pt-8 lg:pb-12">
        {/* Language Onboarding / Switcher Panel */}
        {(!languageSelected || showLanguageDrawer) && (
          <div className="mb-6">
            <LanguagePicker
              currentLanguage={language}
              onSelectLanguage={handleSelectLanguage}
              onPlayGreeting={() => speakAndShow(t.onboardingPrompt, language)}
              compact={languageSelected}
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
          {/* Primary Voice-Note Chat Column */}
          <section
            aria-label={t.navChat}
            className={`lg:col-span-7 flex flex-col gap-5 ${
              activeView !== 'chat' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Clean Unboxed Active Language Context Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E8EC] pb-3.5">
              <div className="flex items-baseline gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
                  {langConfig.nativeName}
                </h1>
                <span aria-hidden="true" className="text-[#CBD2D9]">
                  ·
                </span>
                <span className="text-base sm:text-lg font-semibold text-[#6B7280]">{t.appTitle}</span>
              </div>

              <button
                type="button"
                onClick={() => setActiveReminderMed(medicines[0] ?? initialDefaults.medicines[0])}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E6EA] bg-white px-4 py-2 text-sm font-bold text-[#1F2937] transition-colors hover:border-[#235D52]/40 hover:bg-[#EDF3F1]/70 whitespace-nowrap shrink-0"
              >
                <BellRing className="h-4 w-4 text-[#235D52]" aria-hidden="true" />
                <span>{t.simulateReminderLabel}</span>
              </button>
            </div>

            {/* Active Prescription Stepper or Blurry Retake Card */}
            {(pendingMeds.length > 0 || isBlurryScan) && (
              <PrescriptionStepper
                language={language}
                medicines={pendingMeds}
                currentIndex={pendingIndex}
                isBlurry={isBlurryScan}
                isConfirming={mode === 'confirming_prescription'}
                imagePreview={scanImagePreview}
                onSpeak={(txt) =>
                  speakText(txt, language, {
                    onStart: () => setIsSpeaking(true),
                    onEnd: () => setIsSpeaking(false),
                  })
                }
                onNext={handleStepNextMedicine}
                onConfirmYes={handleConfirmPrescriptionYes}
                onConfirmNo={handleConfirmPrescriptionNo}
                onRetake={() => {
                  setIsBlurryScan(false);
                  fileInputRef.current?.click();
                }}
              />
            )}

            {/* Misheard Drug Confirmation Card */}
            {mode === 'confirming_misheard_drug' && misheardCandidate && (
              <section className="rounded-3xl border border-[#CBD2D9] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03),0_8px_24px_-8px_rgba(16,24,40,0.06)]">
                <p className="text-xl sm:text-2xl font-extrabold text-[#111827]">
                  {t.misheardConfirm(misheardCandidate)}
                </p>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void processTranscript('haan', 1)}
                    className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-[#235D52] px-5 py-3 text-xl font-extrabold text-white hover:bg-[#1C4B42]"
                  >
                    <Check className="h-6 w-6" aria-hidden="true" />
                    <span>{t.yesLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void processTranscript('nahi', 1)}
                    className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border border-[#D5D9E0] bg-[#F8F9FA] px-5 py-3 text-xl font-extrabold text-[#111827] hover:bg-[#EFF1F4]"
                  >
                    <X className="h-6 w-6" aria-hidden="true" />
                    <span>{t.noLabel}</span>
                  </button>
                </div>
              </section>
            )}

            {/* Voice-Note Chat Stream */}
            <div
              aria-live="polite"
              className="chat-scroll flex min-h-[270px] max-h-[44vh] flex-col gap-4 overflow-y-auto rounded-3xl border border-[#E6E8EC] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03),0_8px_24px_-8px_rgba(16,24,40,0.05)]"
            >
              {messages.length === 0 ? (
                <div className="my-auto py-8 text-center">
                  <p className="text-xl font-bold text-[#6B7280]">{t.tapMicHint}</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isAssistant = msg.sender === 'assistant';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAssistant ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[92%] sm:max-w-[85%] rounded-3xl p-4 sm:p-5 ${
                          msg.isEmergency
                            ? 'border-2 border-red-600 bg-red-50/80 text-red-950'
                            : msg.isWarning
                            ? 'border border-[#D5D9E0] bg-[#F4F5F7] text-[#111827]'
                            : isAssistant
                            ? 'border border-[#E6E8EC] bg-[#F6F8F9] text-[#111827]'
                            : 'bg-[#18202C] text-white'
                        }`}
                      >
                        {msg.imagePreview && (
                          <img
                            src={msg.imagePreview}
                            alt="Uploaded prescription"
                            referrerPolicy="no-referrer"
                            className="mb-3 max-h-44 w-full rounded-2xl object-cover"
                          />
                        )}
                        <p className="text-lg sm:text-xl font-bold leading-relaxed">{msg.text}</p>

                        {isAssistant && (
                          <div className="mt-3 flex items-center justify-between gap-4 border-t border-[#E6E8EC] pt-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                speakText(msg.text, msg.language, {
                                  onStart: () => setIsSpeaking(true),
                                  onEnd: () => setIsSpeaking(false),
                                })
                              }
                              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#DCE3E1] bg-white px-3.5 py-2 text-sm font-extrabold text-[#235D52] transition-colors hover:bg-[#EDF3F1]"
                            >
                              <Volume2 className="h-5 w-5" aria-hidden="true" />
                              <span>{t.replayVoice}</span>
                            </button>
                            <span className="font-num text-xs font-semibold text-[#6B7280]">
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {interimText && (
                <div className="flex justify-end">
                  <div className="rounded-3xl border border-dashed border-[#235D52]/50 bg-[#EDF3F1] px-5 py-3 text-lg font-bold text-[#173D36]">
                    {interimText}
                  </div>
                </div>
              )}

              {(isProcessing || isAnalyzingImage) && (
                <div className="flex items-center gap-3 rounded-2xl bg-[#F4F6F7] px-5 py-3 text-lg font-bold text-[#374151]">
                  <span>{t.processingText}</span>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* 2-Failure Noise Fallback Tap Buttons ("Le li" / "Bhool gaya") */}
            {noiseFailures >= 2 && (
              <div
                role="region"
                aria-label="Quick tap dose buttons"
                className="rounded-3xl border border-[#E6E8EC] bg-white p-4 sm:p-5"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => logDose(medicines[0] ?? initialDefaults.medicines[0], 'taken', language)}
                    className="flex min-h-[68px] items-center justify-center gap-2.5 rounded-2xl bg-[#235D52] px-5 py-3 text-2xl font-extrabold text-white shadow-xs hover:bg-[#1C4B42] active:scale-[0.98]"
                  >
                    <Check className="h-7 w-7" aria-hidden="true" />
                    <span>{t.takenLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => logDose(medicines[0] ?? initialDefaults.medicines[0], 'missed', language)}
                    className="flex min-h-[68px] items-center justify-center gap-2.5 rounded-2xl border border-[#D5D9E0] bg-[#F8F9FA] px-5 py-3 text-2xl font-extrabold text-[#111827] hover:bg-[#EFF1F4] active:scale-[0.98]"
                  >
                    <X className="h-7 w-7" aria-hidden="true" />
                    <span>{t.missedLabel}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Tactile Voice & Camera Console */}
            <section
              aria-label="Voice and camera controls"
              className="rounded-3xl border border-[#E6E8EC] bg-white p-5 sm:p-7 shadow-[0_1px_3px_rgba(16,24,40,0.03),0_10px_28px_-8px_rgba(16,24,40,0.06)]"
            >
              {/* Clean Voice Assistant Status Header */}
              <div
                className={`mb-6 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                  isListening
                    ? 'rounded-2xl bg-[#F3F4F6] px-4 py-3 text-[#111827]'
                    : isSpeaking
                    ? 'rounded-2xl bg-[#EDF3F1] px-4 py-3 text-[#173D36]'
                    : 'border-b border-[#EEF0F3] pb-4 text-[#111827]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  {/* 5-bar voice equalizer (driven by live micLevel when listening) */}
                  <div className="flex h-6 items-center gap-1 shrink-0" aria-hidden="true">
                    {[0.6, 0.9, 1.0, 0.85, 0.65].map((weight, idx) => {
                      const activeHeight = isListening
                        ? Math.max(8, Math.min(24, Math.round(8 + (micLevel / 100) * 16 * weight)))
                        : undefined;
                      return (
                        <span
                          key={idx}
                          style={
                            isListening
                              ? { height: `${activeHeight}px` }
                              : isSpeaking
                              ? { animationDelay: `${idx * 100}ms` }
                              : undefined
                          }
                          className={`w-1.5 rounded-full transition-all duration-75 ${
                            isListening
                              ? 'bg-[#111827]'
                              : isSpeaking
                              ? 'h-5 bg-[#235D52] animate-voice-bar'
                              : 'h-2.5 bg-[#D1D5DB]'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-extrabold">
                      {isListening
                        ? t.listeningText
                        : isSpeaking
                        ? t.voiceAssistantSpeaking
                        : isProcessing || isAnalyzingImage
                        ? t.processingText
                        : t.voiceAssistantReady}
                    </p>
                    {isListening && (
                      <div className="mt-1.5 h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-[#D5D9E0]">
                        <div
                          className="h-full rounded-full bg-[#235D52] transition-all duration-75"
                          style={{ width: `${Math.max(8, micLevel)}%` }}
                        />
                      </div>
                    )}
                    {interimText && (
                      <p className="mt-1 truncate text-sm font-bold text-[#374151]">&ldquo;{interimText}&rdquo;</p>
                    )}
                  </div>
                </div>

                {isSpeaking && (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setIsSpeaking(false);
                    }}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#DCE3E1] bg-white px-4 py-2 text-sm font-extrabold text-[#173D36] transition-colors hover:bg-[#F8F9FA] whitespace-nowrap shrink-0"
                  >
                    <VolumeX className="h-5 w-5" aria-hidden="true" />
                    <span>{t.stopVoiceLabel}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
                {/* Sculptural Huge Mic Button (100px+) — single focal accent */}
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="relative">
                    {(isListening || pulseMicPrompt) && (
                      <span className="animate-mic-ripple pointer-events-none absolute inset-0 rounded-full bg-[#235D52]/25" />
                    )}
                    <button
                      type="button"
                      onClick={startListening}
                      aria-label={isListening ? t.listeningText : t.speakLabel}
                      className={`relative flex h-[100px] w-[100px] min-h-[100px] min-w-[100px] items-center justify-center rounded-full border-2 transition-all duration-150 active:scale-95 ${
                        isListening
                          ? 'border-[#111827] bg-[#111827] text-white ring-8 ring-[#111827]/10 shadow-[0_12px_28px_-6px_rgba(17,24,39,0.35)]'
                          : 'border-[#1C4B42] bg-[#235D52] text-white ring-8 ring-[#235D52]/10 shadow-[0_12px_28px_-6px_rgba(35,93,82,0.35)] hover:bg-[#1C4B42]'
                      }`}
                    >
                      {isListening ? (
                        <MicOff className="h-11 w-11" aria-hidden="true" />
                      ) : (
                        <Mic className="h-11 w-11" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <div className="space-y-0.5">
                    <span className="block text-xl font-extrabold text-[#111827]">
                      {isListening ? t.listeningText : t.speakLabel}
                    </span>
                    <span className="block text-sm font-medium text-[#6B7280]">
                      {isListening ? t.tapStopMicHint : t.tapMicHint}
                    </span>
                  </div>
                </div>

                <div className="hidden sm:block h-24 w-px bg-[#EEF0F3]" aria-hidden="true" />

                {/* Refined Huge Camera Button (80px+) — quiet obsidian neutral */}
                <div className="flex flex-col items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => void handleFileChange(e)}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isAnalyzingImage}
                    className="flex min-h-[80px] min-w-[196px] items-center justify-center gap-3 rounded-2xl bg-[#18202C] px-6 py-4 text-xl font-extrabold text-white shadow-[0_8px_20px_-6px_rgba(24,32,44,0.3)] transition-all duration-150 hover:bg-[#111827] active:scale-[0.98] disabled:opacity-60"
                  >
                    <Camera className="h-8 w-8 shrink-0" aria-hidden="true" />
                    <span>{t.cameraLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleUseSamplePrescription()}
                    disabled={isAnalyzingImage}
                    className="inline-flex min-h-[44px] items-center gap-2 text-base font-bold text-[#4B5563] underline decoration-[#D1D5DB] underline-offset-4 transition-colors hover:text-[#111827] hover:decoration-[#235D52]"
                  >
                    <FileImage className="h-5 w-5" aria-hidden="true" />
                    <span>{t.samplePrescriptionLabel}</span>
                  </button>
                </div>
              </div>

              <p className="mt-5 text-center text-sm font-medium text-[#6B7280]">
                {t.voiceCommandsHint}
              </p>

              {/* Optional Collapsible Demo Text Fallback */}
              <div className="mt-4 border-t border-[#EEF0F3] pt-3">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowDemoInput((prev) => !prev)}
                    className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-[#6B7280] transition-colors hover:text-[#111827]"
                  >
                    <Keyboard className="h-4 w-4" aria-hidden="true" />
                    <span>{t.typeDemoToggle}</span>
                  </button>
                </div>

                {showDemoInput && (
                  <div className="mt-3 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void processTranscript(t.demoPrompts.lowSugar, 0.95)}
                        className="min-h-[44px] rounded-xl border border-[#E6E8EC] bg-[#F8F9FA] px-3.5 py-2 text-sm font-bold text-[#111827] hover:bg-[#EDF3F1]"
                      >
                        {t.demoPrompts.lowSugar}
                      </button>
                      <button
                        type="button"
                        onClick={() => void processTranscript(t.demoPrompts.emergency, 0.95)}
                        className="min-h-[44px] rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2 text-sm font-bold text-red-900 hover:bg-red-100/70"
                      >
                        {t.demoPrompts.emergency}
                      </button>
                      <button
                        type="button"
                        onClick={() => void processTranscript('le liya', 0.95)}
                        className="min-h-[44px] rounded-xl border border-[#DCE3E1] bg-[#EDF3F1] px-3.5 py-2 text-sm font-bold text-[#173D36] hover:bg-[#E2ECE9]"
                      >
                        &ldquo;le liya&rdquo;
                      </button>
                      <button
                        type="button"
                        onClick={() => void processTranscript('Metformin paanch sau', 0.95)}
                        className="min-h-[44px] rounded-xl border border-[#E6E8EC] bg-[#F8F9FA] px-3.5 py-2 text-sm font-bold text-[#111827] hover:bg-[#EFF1F4]"
                      >
                        &ldquo;Metformin paanch sau&rdquo;
                      </button>
                    </div>

                    <form onSubmit={handleDemoSubmit} className="flex gap-2">
                      <input
                        type="text"
                        value={demoText}
                        onChange={(e) => setDemoText(e.target.value)}
                        placeholder={t.typeDemoPlaceholder}
                        className="min-h-[56px] flex-1 rounded-2xl border border-[#D5D9E0] bg-[#F8F9FA] px-4 text-base font-medium text-[#111827] focus:border-[#235D52] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-[#18202C] px-5 text-base font-extrabold text-white hover:bg-[#111827]"
                      >
                        <Send className="h-5 w-5" aria-hidden="true" />
                        <span>{t.sendLabel}</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </section>
          </section>

          {/* Right Column: Medicines / Basic Health + Family Caregiver Summary */}
          <aside className="lg:col-span-5 flex flex-col gap-6">
            {/* Desktop Neat Segmented Switcher for Today's Medicines vs Basic Health */}
            <div className="hidden lg:grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E6E8EC] bg-white p-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
              <button
                type="button"
                onClick={() => setDesktopRightTab('medicines')}
                className={`min-h-[48px] rounded-xl px-4 py-2 text-base font-extrabold transition-all ${
                  desktopRightTab === 'medicines'
                    ? 'bg-[#18202C] text-white'
                    : 'text-[#6B7280] hover:bg-[#F8F9FA] hover:text-[#111827]'
                }`}
              >
                {t.todaysMedicinesTitle}
              </button>
              <button
                type="button"
                onClick={() => setDesktopRightTab('health')}
                className={`min-h-[48px] rounded-xl px-4 py-2 text-base font-extrabold transition-all ${
                  desktopRightTab === 'health'
                    ? 'bg-[#18202C] text-white'
                    : 'text-[#6B7280] hover:bg-[#F8F9FA] hover:text-[#111827]'
                }`}
              >
                {t.basicHealthTitle}
              </button>
            </div>

            {/* Today's Medicines List */}
            <section
              aria-label={t.todaysMedicinesTitle}
              className={`space-y-4 ${
                activeView === 'medicines'
                  ? 'block'
                  : desktopRightTab === 'medicines'
                  ? 'hidden lg:block'
                  : 'hidden'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-2xl font-extrabold text-[#111827] tracking-tight">
                  {t.todaysMedicinesTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveReminderMed(medicines[0] ?? initialDefaults.medicines[0])}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E6EA] bg-white px-3.5 py-2 text-sm font-bold text-[#1F2937] transition-colors hover:border-[#235D52]/40 hover:bg-[#EDF3F1]/70"
                >
                  <BellRing className="h-4 w-4 text-[#235D52]" aria-hidden="true" />
                  <span>{t.simulateReminderLabel}</span>
                </button>
              </div>

              <div className="space-y-4">
                {medicines.map((med) => (
                  <MedicineCard
                    key={med.id}
                    medicine={med}
                    language={language}
                    onSpeak={(txt) =>
                      speakText(txt, language, {
                        onStart: () => setIsSpeaking(true),
                        onEnd: () => setIsSpeaking(false),
                      })
                    }
                    onMarkDose={(m, status) => logDose(m, status, language)}
                    todayStatus={getTodayStatus(med.id)}
                  />
                ))}
              </div>
            </section>

            {/* Basic Health Help (Fever, Cold, Headache, Stomach/Gas, Low Sugar) */}
            <div
              className={
                activeView === 'medicines'
                  ? 'block'
                  : desktopRightTab === 'health'
                  ? 'hidden lg:block'
                  : 'hidden'
              }
            >
              <BasicHealthPanel
                language={language}
                onSelectTopic={(topicId, spokenText, label) => {
                  setMessages((prev) => [
                    ...prev.slice(-30),
                    {
                      id: makeId('usr-topic'),
                      sender: 'user',
                      text: label,
                      timestamp: Date.now(),
                      language,
                    },
                  ]);
                  setActiveView('chat');
                  speakAndShow(spokenText, language, { intent: topicId });
                }}
              />
            </div>

            {/* Family Weekly Card */}
            <div
              className={`${activeView === 'medicines' ? 'hidden lg:block' : 'block'} ${
                activeView === 'chat' ? 'hidden lg:block' : ''
              }`}
            >
              <FamilyCaregiverPanel
                language={language}
                doseLogs={doseLogs}
                familyAlerts={familyAlerts}
                onPlaySummary={(script) => speakAndShow(script, language)}
              />
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (height 64px, within 15% cap) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-3 border-t border-[#E6E8EC] bg-white/95 backdrop-blur-md lg:hidden"
      >
        <button
          type="button"
          onClick={() => setActiveView('chat')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs font-extrabold transition-colors ${
            activeView === 'chat' ? 'text-[#235D52]' : 'text-[#6B7280]'
          }`}
        >
          <MessageSquare className="h-6 w-6" aria-hidden="true" />
          <span className="truncate max-w-full px-1">{t.navChat}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('medicines')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs font-extrabold transition-colors ${
            activeView === 'medicines' ? 'text-[#235D52]' : 'text-[#6B7280]'
          }`}
        >
          <Pill className="h-6 w-6" aria-hidden="true" />
          <span className="truncate max-w-full px-1">{t.navMedicines}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('family')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs font-extrabold transition-colors ${
            activeView === 'family' ? 'text-[#235D52]' : 'text-[#6B7280]'
          }`}
        >
          <Users className="h-6 w-6" aria-hidden="true" />
          <span className="truncate max-w-full px-1">{t.navFamily}</span>
        </button>
      </nav>

      {/* Incoming-Call Reminder Screen */}
      {activeReminderMed && (
        <IncomingReminderModal
          medicine={activeReminderMed}
          language={language}
          isListening={isListening}
          onSpeak={(txt) =>
            speakText(txt, language, {
              onStart: () => setIsSpeaking(true),
              onEnd: () => setIsSpeaking(false),
            })
          }
          onStartVoiceAnswer={startListening}
          onAnswerTaken={() => {
            const med = activeReminderMed;
            setActiveReminderMed(null);
            logDose(med, 'taken', language);
          }}
          onAnswerMissed={() => {
            const med = activeReminderMed;
            setActiveReminderMed(null);
            logDose(med, 'missed', language);
          }}
          onEscalateFamily={handleEscalateFamily}
          onDismiss={() => setActiveReminderMed(null)}
        />
      )}

      {/* Full-Screen Emergency 108 Screen */}
      {showEmergency && (
        <Emergency108Overlay
          language={language}
          onSpeak={(txt) =>
            speakText(txt, language, {
              onStart: () => setIsSpeaking(true),
              onEnd: () => setIsSpeaking(false),
            })
          }
          onClose={() => setShowEmergency(false)}
        />
      )}
    </div>
  );
}
