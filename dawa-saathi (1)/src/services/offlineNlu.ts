import { getBasicHealthAdvice } from '../data/basicHealthTopics';
import { getLanguageConfig, SUPPORTED_LANGUAGES, TRANSLATIONS } from '../i18n/translations';
import { ConversationMode, Medicine, SupportedLanguage, VoiceUnderstandResponse } from '../types';

const EMERGENCY_PATTERNS: RegExp[] = [
  /chest\s*pain/i,
  /seene\s*(mein|me|m)?\s*dard/i,
  /chhati\s*(mein|me)?\s*dard/i,
  /सीने\s*में\s*दर्द/,
  /छातीत\s*दुख/,
  /বুকে\s*ব্যথা/,
  /நெஞ்சு\s*வலி/,
  /ఛాతీ\s*నొప్పి/,
  /ಎದೆ\s*ನೋವು/,
  /faint(ing|ed)?/i,
  /behosh/i,
  /chakkar\s*(aakar|aa\s*kar)?\s*gir/i,
  /बेहोश/,
  /अज्ञान/,
  /অজ্ঞান/,
  /மயக்கம்/,
  /స్పృహ/,
  /ಪ್ರಜ್ಞೆ/,
  /cannot\s*breathe/i,
  /can'?t\s*breathe/i,
  /saans\s*(nahi|na|phool|ruk)/i,
  /साँस\s*(नहीं|फूल|रुक)/,
  /सास\s*(नहीं|फूल)/,
  /শ্বাসকষ্ট/,
  /শ্বাস\s*নিতে/,
  /மூச்சு/,
  /ఊపిరి/,
  /ಉಸಿರಾಟ/,
  /നെഞ്ചുവേദന|നെഞ്ച്\s*വേദന|ബോധക്ഷയം|ശ്വാസം/,
];

const LOW_SUGAR_PATTERNS: RegExp[] = [
  /sugar\s*(kam|low|ghat|gira|gir)/i,
  /low\s*sugar/i,
  /hypo/i,
  /शुगर\s*(कम|लो|घट|गिर)/,
  /सुगर\s*कम/,
  /সুগার\s*কম/,
  /চিনি\s*কম/,
  /சர்க்கரை\s*குறை/,
  /சுகர்\s*குறை/,
  /షుగర్\s*తగ్గ/,
  /ಶುಗರ್\s*ಕಡಿಮೆ/,
  /साखर\s*कमी/,
  /ഷുഗർ\s*കുറ/,
];

const FEVER_PATTERNS: RegExp[] = [
  /\bfever\b/i,
  /\bbukha+r\b/i,
  /\bbokha+r\b/i,
  /\btaap\b/i,
  /बुखार|बुख़ार|ताप|ज्वर|জ্বর|காய்ச்சல்|జ్వరం|ಜ್ವರ|പനി/,
];

const COLD_PATTERNS: RegExp[] = [
  /\bcold\b/i,
  /\bcough\b/i,
  /\bsardi\b/i,
  /\bzukham\b/i,
  /\bjukam\b/i,
  /\bkhansi\b/i,
  /सर्दी|जुकाम|खांसी|खाँसी|খোকলা|সর্দি|কাশি|சளி|இருமல்|జలుబు|దగ్గు|ಶೀತ|ಕೆಮ್ಮು|ജലദോഷം|ചുമ/,
];

const HEADACHE_PATTERNS: RegExp[] = [
  /head\s*ache/i,
  /(sar|sir|matha|doke)\s*(mein|me|dukh|dard)/i,
  /सिर\s*दर्द|सर\s*दर्द|माथा\s*दर्द|डोकेदुखी|মাথা\s*ব্যথা|தலைவலி|తలనొప్పి|ತಲೆನೋವು|തലവേദന/,
];

const STOMACH_PATTERNS: RegExp[] = [
  /stomach\s*(ache|pain)/i,
  /\bgas\b/i,
  /\bacidity\b/i,
  /(pet|pait)\s*(mein|me)?\s*(dard|kharab|gas)/i,
  /पेट\s*दर्द|गैस|एसिडिटी|पोटदुखी|পেট\s*ব্যথা|গ্যাস|வயிற்று\s*வலி|కడుపు\s*నొప్పి|ಹೊಟ್ಟೆ\s*ನೋವು|വയറുവേദന|ഗ്യാസ്/,
];

const TAKEN_PATTERNS: RegExp[] = [
  /\ble\s*li(ya|ye|yi)?\b/i,
  /\blee\s*li(ya)?\b/i,
  /\ble\s*lee\b/i,
  /\bkha\s*li(ya)?\b/i,
  /\btaken\b/i,
  /\bhad\s*it\b/i,
  /ले\s*ली/,
  /ले\s*लिया/,
  /ली\s*ली/,
  /खा\s*ली/,
  /খেয়ে\s*নিয়েছি/,
  /খেয়েছি/,
  /எடுத்துக்கொண்டேன்/,
  /சாப்பிட்டேன்/,
  /घेतली/,
  /వేసుకున్నాను/,
  /ತೆಗೆದುಕೊಂಡೆ/,
  /കഴിച്ചു/,
];

const MISSED_PATTERNS: RegExp[] = [
  /\bbhool\s*gay(a|i|e)\b/i,
  /\bbhul\s*gay(a|i|e)\b/i,
  /\bnahi\s*li(ya)?\b/i,
  /\bmiss(ed)?\b/i,
  /\bforgot\b/i,
  /भूल\s*गया/,
  /भूल\s*गई/,
  /नहीं\s*ली/,
  /ভুলে\s*গেছি/,
  /খাইনি/,
  /மறந்துவிட்டேன்/,
  /எடுக்கவில்லை/,
  /विसरलो/,
  /घेतली\s*नाही/,
  /మర్చిపోయాను/,
  /వేసుకోలేదు/,
  /ಮರೆತುಹೋಯಿತು/,
  /ತೆಗೆದುಕೊಳ್ಳಲಿಲ್ಲ/,
  /മറന്നു/,
];

const YES_PATTERNS: RegExp[] = [
  /^(haan|ha|han|yes|yeah|yep|ok|okay|theek\s*hai|thik\s*hai|sahi\s*hai|bilkul|ji\s*haan|ji)$/i,
  /\b(haan|theek\s*hai|sahi\s*hai|yes|correct)\b/i,
  /हाँ|हां|जी|सही\s*है|ठीक\s*है/,
  /হ্যাঁ|ঠিক\s*আছে/,
  /ஆம்|சரி/,
  /हो|बरोबर/,
  /అవును|సరే/,
  /ಹೌದು|ಸರಿ/,
  /അതെ|ശരി/,
];

const NO_PATTERNS: RegExp[] = [
  /^(nahi|na|no|nope|galat|wrong)$/i,
  /\b(nahi|galat|wrong|dobara)\b/i,
  /नहीं|गलत/,
  /না|ভুল/,
  /இல்லை|தவறு/,
  /नाही|चूक/,
  /కాదు|తప్పు/,
  /ಇಲ್ಲ|ತಪ್ಪು/,
  /അല്ല|വേണ്ട/,
];

export function detectEmergency(text: string): boolean {
  return EMERGENCY_PATTERNS.some((p) => p.test(text));
}

export function detectSpokenLanguage(text: string): SupportedLanguage | null {
  const lower = text.trim().toLowerCase();
  for (const lang of SUPPORTED_LANGUAGES) {
    if (lang.spokenAliases.some((alias) => lower.includes(alias.toLowerCase()))) {
      return lang.code;
    }
  }
  return null;
}

export function isSingleWordCommandAllowed(text: string, mode: ConversationMode): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  if (mode === 'onboarding_language' && detectSpokenLanguage(cleaned)) return true;
  if (
    (mode === 'confirming_prescription' || mode === 'confirming_misheard_drug' || mode === 'reviewing_prescription') &&
    (YES_PATTERNS.some((p) => p.test(cleaned)) || NO_PATTERNS.some((p) => p.test(cleaned)))
  ) {
    return true;
  }
  if (/^(repeat|dobara|next|agla|help|madad|history|medicines|dawai)$/i.test(cleaned)) {
    return true;
  }
  if (TAKEN_PATTERNS.some((p) => p.test(cleaned)) || MISSED_PATTERNS.some((p) => p.test(cleaned))) {
    return true;
  }
  if (detectEmergency(cleaned)) return true;
  return false;
}

// Detect misheard drug names or spoken dose changes like "Metformin paanch sau", "Matphormin 500"
function detectDrugOrDoseMention(text: string, medicines: Medicine[]): string | null {
  const lower = text.toLowerCase();
  const phoneticMap: Array<{ pattern: RegExp; canonical: string }> = [
    { pattern: /met\s*for\s*min|mat\s*phor\s*min|metformin|मेटफॉर्मिन/i, canonical: 'Metformin' },
    { pattern: /amlo\s*dip|amlodeep|amlodipine|अमलोडिपिन/i, canonical: 'Amlodipine' },
    { pattern: /glime\s*piride|glimi|glimepiride|ग्लिमेपिराइड/i, canonical: 'Glimepiride' },
  ];

  for (const item of phoneticMap) {
    if (item.pattern.test(lower)) {
      const doseMatch = lower.match(/\b(500|1000|250|5|10|1|2)\b/);
      const hindiNum =
        /paanch\s*sau|panch\s*so|पाँच\s*सौ|पांच\s*सौ/i.test(lower)
          ? '500 mg'
          : /paanch|panch|पाँच|पांच/i.test(lower)
          ? '5 mg'
          : /ek|एक/i.test(lower)
          ? '1 mg'
          : '';
      const doseStr = doseMatch ? `${doseMatch[1]} mg` : hindiNum;
      if (doseStr || /paanch|sau|mg|goli|tablet/i.test(lower)) {
        return doseStr ? `${item.canonical} ${doseStr}` : item.canonical;
      }
      const foundMed = medicines.find((m) => m.name.toLowerCase().includes(item.canonical.toLowerCase()));
      return foundMed ? foundMed.name : item.canonical;
    }
  }
  return null;
}

export function runOfflineNlu(params: {
  transcript: string;
  language: SupportedLanguage;
  mode: ConversationMode;
  medicines: Medicine[];
}): VoiceUnderstandResponse {
  const { transcript, language, mode, medicines } = params;
  const t = TRANSLATIONS[language];
  const cleaned = transcript.trim();

  if (detectEmergency(cleaned)) {
    return {
      intent: 'emergency',
      correctedTranscript: cleaned,
      replyText: t.emergencySpoken,
      isEmergency: true,
      confidenceOk: true,
    };
  }

  if (mode === 'onboarding_language') {
    const detected = detectSpokenLanguage(cleaned);
    if (detected) {
      const cfg = getLanguageConfig(detected);
      return {
        intent: 'select_language',
        detectedLanguage: detected,
        correctedTranscript: cleaned,
        replyText: TRANSLATIONS[detected].onboardingConfirm(cfg.nativeName),
        isEmergency: false,
        confidenceOk: true,
      };
    }
  }

  if (mode === 'confirming_prescription' || mode === 'confirming_misheard_drug') {
    if (YES_PATTERNS.some((p) => p.test(cleaned))) {
      return {
        intent: 'confirm_yes',
        correctedTranscript: cleaned,
        replyText: t.prescriptionSaved,
        isEmergency: false,
        confidenceOk: true,
      };
    }
    if (NO_PATTERNS.some((p) => p.test(cleaned))) {
      return {
        intent: 'confirm_no',
        correctedTranscript: cleaned,
        replyText: t.retakePhotoPrompt,
        isEmergency: false,
        confidenceOk: true,
      };
    }
  }

  if (TAKEN_PATTERNS.some((p) => p.test(cleaned))) {
    return {
      intent: 'dose_taken',
      correctedTranscript: cleaned,
      replyText: t.doseTakenReply,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (MISSED_PATTERNS.some((p) => p.test(cleaned))) {
    return {
      intent: 'dose_missed',
      correctedTranscript: cleaned,
      replyText: t.doseMissedReply,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (LOW_SUGAR_PATTERNS.some((p) => p.test(cleaned))) {
    return {
      intent: 'low_sugar',
      correctedTranscript: cleaned,
      replyText: t.lowSugarAdvice,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (FEVER_PATTERNS.some((p) => p.test(cleaned))) {
    return {
      intent: 'fever',
      correctedTranscript: cleaned,
      replyText: getBasicHealthAdvice('fever', language),
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (COLD_PATTERNS.some((p) => p.test(cleaned))) {
    return {
      intent: 'cold',
      correctedTranscript: cleaned,
      replyText: getBasicHealthAdvice('cold', language),
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (HEADACHE_PATTERNS.some((p) => p.test(cleaned))) {
    return {
      intent: 'headache',
      correctedTranscript: cleaned,
      replyText: getBasicHealthAdvice('headache', language),
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (STOMACH_PATTERNS.some((p) => p.test(cleaned))) {
    return {
      intent: 'stomach',
      correctedTranscript: cleaned,
      replyText: getBasicHealthAdvice('stomach', language),
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (/^(repeat|dobara|phir\s*se|ek\s*baar\s*aur)/i.test(cleaned) || /repeat|phir\s*se\s*bolo|dobara\s*bolo|फिर\s*से|दोबारा\s*बोलो/i.test(cleaned)) {
    return {
      intent: 'repeat_last',
      correctedTranscript: cleaned,
      replyText: t.tapMicHint,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (/dheere\s*bolo|slow\s*down|speak\s*slow|aaram\s*se\s*bolo|धीरे\s*बोलो/i.test(cleaned)) {
    return {
      intent: 'slow_down',
      correctedTranscript: cleaned,
      replyText: t.voiceAssistantReady,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (/tez\s*bolo|normal\s*speed|speak\s*fast|तेज़\s*बोलो/i.test(cleaned)) {
    return {
      intent: 'normal_speed',
      correctedTranscript: cleaned,
      replyText: t.voiceAssistantReady,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (mode === 'reviewing_prescription' && /\b(next|agla|aage|अगला)\b/i.test(cleaned)) {
    return {
      intent: 'next_step',
      correctedTranscript: cleaned,
      replyText: t.nextMedicine,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (/family\s*summary|kitni\s*dawai|history|रिपोर्ट|परिवार/i.test(cleaned)) {
    return {
      intent: 'family_summary',
      correctedTranscript: cleaned,
      replyText: t.familyCardTitle,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (/kaunsi\s*dawa|read\s*my\s*medicines|today'?s?\s*medicines|subah\s*ki\s*dawai|आज\s*की\s*दवाई/i.test(cleaned)) {
    return {
      intent: 'medicine_question',
      correctedTranscript: cleaned,
      replyText: t.todaysMedicinesTitle,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (/\b(help|madad)\b|kya\s*kar\s*sakte|मदद/i.test(cleaned)) {
    return {
      intent: 'help_overview',
      correctedTranscript: cleaned,
      replyText: `${t.voiceCommandsHint}. ${t.doctorDisclaimer}`,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  if (/parchi|prescription|photo|dawai\s*samjhao|samjhao|पर्ची|दवाई\s*समझाओ/i.test(cleaned)) {
    return {
      intent: 'scan_prescription',
      correctedTranscript: cleaned,
      replyText: t.cameraLabel,
      isEmergency: false,
      confidenceOk: true,
    };
  }

  const drugMention = detectDrugOrDoseMention(cleaned, medicines);
  if (drugMention) {
    return {
      intent: 'clarify_drug',
      correctedTranscript: cleaned,
      heardDrugOrDose: drugMention,
      replyText: t.misheardConfirm(drugMention),
      isEmergency: false,
      confidenceOk: true,
    };
  }

  // Fallback for unknown questions
  return {
    intent: 'unknown',
    correctedTranscript: cleaned,
    replyText: t.unknownQuestion,
    isEmergency: false,
    confidenceOk: true,
  };
}
