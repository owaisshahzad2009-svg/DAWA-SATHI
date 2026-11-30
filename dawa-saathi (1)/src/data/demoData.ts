import { DoseLog, Medicine, SupportedLanguage } from '../types';

export const DEMO_MEDICINES: Medicine[] = [
  {
    id: 'med-metformin-500',
    name: 'Metformin 500 mg',
    dose: '500 mg',
    purpose: 'For sugar (diabetes)',
    purposeMap: {
      hi: 'शुगर के लिए',
      bn: 'সুগারের জন্য',
      ta: 'சர்க்கரை நோய்க்கானது',
      mr: 'शुगरसाठी',
      te: 'షుగర్ కోసం',
      kn: 'ಶುಗರ್‌ಗಾಗಿ',
      ml: 'ഷുഗറിന് വേണ്ടി',
      en: 'For blood sugar',
    },
    timing: ['morning', 'night'],
    foodRelation: 'after_food',
    scheduledHour: '08:30',
    spokenExplanation: {
      hi: 'यह मेटफॉर्मिन 500 एमजी है। यह शुगर के लिए है। सुबह और रात खाने के बाद लीजिए।',
      bn: 'এটি মেটফরমিন ৫০০ এমজি। এটি সুগারের জন্য। সকাল এবং রাতে খাওয়ার পরে খাবেন।',
      ta: 'இது மெட்ஃபார்மின் 500 மி.கி. இது சர்க்கரை நோய்க்கானது. காலை மற்றும் இரவு சாப்பாட்டிற்குப் பின் எடுங்கள்.',
      mr: 'हे मेटफॉर्मिन ५०० एमजी आहे. हे शुगरसाठी आहे. सकाळी आणि रात्री जेवणानंतर घ्या.',
      te: 'ఇది మెట్‌ఫార్మిన్ 500 ఎంజి. ఇది షుగర్ కోసం. ఉదయం మరియు రాత్రి భోజనం తర్వాత వేసుకోండి.',
      kn: 'ಇದು ಮೆಟ್‌ಫಾರ್ಮಿನ್ 500 ಎಂಜಿ. ಇದು ಶುಗರ್‌ಗಾಗಿ. ಬೆಳಿಗ್ಗೆ ಮತ್ತು ರಾತ್ರಿ ಊಟದ ನಂತರ ತೆಗೆದುಕೊಳ್ಳಿ.',
      ml: 'ഇത് മെറ്റ്ഫോർമിൻ 500 എംജി ആണ്. ഇത് ഷുഗറിന് വേണ്ടിയാണ്. രാവിലെയും രാത്രിയും ഭക്ഷണത്തിന് ശേഷം കഴിക്കുക.',
      en: 'This is Metformin 500 mg. It is for blood sugar. Take it morning and night after food.',
    },
  },
  {
    id: 'med-amlodipine-5',
    name: 'Amlodipine 5 mg',
    dose: '5 mg',
    purpose: 'For blood pressure',
    purposeMap: {
      hi: 'ब्लड प्रेशर (BP) के लिए',
      bn: 'ব্লাড প্রেসারের (BP) জন্য',
      ta: 'இரத்த அழுத்தத்திற்கானது (BP)',
      mr: 'ब्लड प्रेशरसाठी (BP)',
      te: 'బ్లడ్ ప్రెషర్ (BP) కోసం',
      kn: 'ಬಿಪಿ (ರಕ್ತದೊತ್ತಡ) ಗಾಗಿ',
      ml: 'ബിപി (രക്തസമ്മർദ്ദം) കുറയ്ക്കാൻ',
      en: 'For blood pressure',
    },
    timing: ['morning'],
    foodRelation: 'after_food',
    scheduledHour: '09:00',
    spokenExplanation: {
      hi: 'यह अमलोडिपिन 5 एमजी है। यह ब्लड प्रेशर के लिए है। हर रोज़ सुबह नाश्ते के बाद लीजिए।',
      bn: 'এটি অ্যামলোডিপিন ৫ এমজি। এটি ব্লাড প্রেসারের জন্য। প্রতিদিন সকালে খাওয়ার পরে খাবেন।',
      ta: 'இது அம்லோடிபின் 5 மி.கி. இது இரத்த அழுத்தத்திற்கானது. தினமும் காலையில் சாப்பாட்டிற்குப் பின் எடுங்கள்.',
      mr: 'हे अमलोडिपिन ५ एमजी आहे. हे ब्लड प्रेशरसाठी आहे. रोज सकाळी जेवणानंतर घ्या.',
      te: 'ఇది ఆమ్లోడిపైన్ 5 ఎంజి. ఇది బిపి కోసం. ప్రతిరోజూ ఉదయం భోజనం తర్వాత వేసుకోండి.',
      kn: 'ಇದು ಆಮ್ಲೋಡಿಪಿನ್ 5 ಎಂಜಿ. ಇದು ಬಿಪಿಗಾಗಿ. ಪ್ರತಿದಿನ ಬೆಳಿಗ್ಗೆ ಊಟದ ನಂತರ ತೆಗೆದುಕೊಳ್ಳಿ.',
      ml: 'ഇത് അംലോഡിപിൻ 5 എംജി ആണ്. ഇത് ബിപിയ്ക്ക് വേണ്ടിയാണ്. എല്ലാ ദിവസവും രാവിലെ പ്രഭാതഭക്ഷണത്തിന് ശേഷം കഴിക്കുക.',
      en: 'This is Amlodipine 5 mg. It is for blood pressure. Take it every morning after breakfast.',
    },
  },
  {
    id: 'med-glimepiride-1',
    name: 'Glimepiride 1 mg',
    dose: '1 mg',
    purpose: 'For sugar (diabetes)',
    purposeMap: {
      hi: 'शुगर के लिए',
      bn: 'সুগারের জন্য',
      ta: 'சர்க்கரை நோய்க்கானது',
      mr: 'शुगरसाठी',
      te: 'షుగర్ కోసం',
      kn: 'ಶುಗರ್‌ಗಾಗಿ',
      ml: 'ഷുഗറിന് വേണ്ടി',
      en: 'For blood sugar',
    },
    timing: ['morning'],
    foodRelation: 'before_food',
    scheduledHour: '07:45',
    spokenExplanation: {
      hi: 'यह ग्लिमेपिराइड 1 एमजी है। यह शुगर के लिए है। सुबह नाश्ते से पहले लीजिए।',
      bn: 'এটি গ্লিমেপিরাইড ১ এমজি। এটি সুগারের জন্য। সকালে খাওয়ার আগে খাবেন।',
      ta: 'இது கிளிமெபிரைட் 1 மி.கி. இது சர்க்கரை நோய்க்கானது. காலையில் சாப்பாட்டிற்கு முன் எடுங்கள்.',
      mr: 'हे ग्लिमेपिराइड १ एमजी आहे. हे शुगरसाठी आहे. सकाळी नाश्त्याच्या आधी घ्या.',
      te: 'ఇది గ్లిమెపిరైడ్ 1 ఎంజి. ఇది షుగర్ కోసం. ఉదయం అల్పాహారానికి ముందు వేసుకోండి.',
      kn: 'ಇದು ಗ್ಲಿಮೆಪಿರೈಡ್ 1 ಎಂಜಿ. ಇದು ಶುಗರ್‌ಗಾಗಿ. ಬೆಳಿಗ್ಗೆ ತಿಂಡಿಗೆ ಮುಂಚೆ ತೆಗೆದುಕೊಳ್ಳಿ.',
      ml: 'ഇത് ഗ്ലിമെപിറൈഡ് 1 എംജി ആണ്. ഇത് ഷുഗറിന് വേണ്ടിയാണ്. രാവിലെ ഭക്ഷണത്തിന് മുമ്പ് കഴിക്കുക.',
      en: 'This is Glimepiride 1 mg. It is for blood sugar. Take it every morning before breakfast.',
    },
  },
];

export function getMedicineSpokenText(med: Medicine, lang: SupportedLanguage): string {
  if (med.spokenExplanation?.[lang]) {
    return med.spokenExplanation[lang]!;
  }
  if (med.customSpokenExplanation) {
    return med.customSpokenExplanation;
  }
  return med.spokenExplanation?.hi ?? `${med.name}. ${med.purpose}.`;
}

export function getMedicinePurposeText(med: Medicine, lang: SupportedLanguage): string {
  return med.purposeMap?.[lang] ?? med.purpose;
}

// 21 weekly baseline doses: 17 taken, 4 missed ("Maa ne 21 mein se 17 dawai li")
export function createDemoWeeklyLogs(): DoseLog[] {
  const now = Date.now();
  const dayMs = 86400000;
  const entries: Array<{ dayOffset: number; medId: string; medName: string; timing: 'morning' | 'night'; status: 'taken' | 'missed'; dayLabel: string }> = [
    { dayOffset: 6, medId: 'med-glimepiride-1', medName: 'Glimepiride 1 mg', timing: 'morning', status: 'taken', dayLabel: 'Mon' },
    { dayOffset: 6, medId: 'med-amlodipine-5', medName: 'Amlodipine 5 mg', timing: 'morning', status: 'taken', dayLabel: 'Mon' },
    { dayOffset: 6, medId: 'med-metformin-500', medName: 'Metformin 500 mg', timing: 'night', status: 'taken', dayLabel: 'Mon' },

    { dayOffset: 5, medId: 'med-glimepiride-1', medName: 'Glimepiride 1 mg', timing: 'morning', status: 'taken', dayLabel: 'Tue' },
    { dayOffset: 5, medId: 'med-amlodipine-5', medName: 'Amlodipine 5 mg', timing: 'morning', status: 'taken', dayLabel: 'Tue' },
    { dayOffset: 5, medId: 'med-metformin-500', medName: 'Metformin 500 mg', timing: 'night', status: 'missed', dayLabel: 'Tue' },

    { dayOffset: 4, medId: 'med-glimepiride-1', medName: 'Glimepiride 1 mg', timing: 'morning', status: 'taken', dayLabel: 'Wed' },
    { dayOffset: 4, medId: 'med-amlodipine-5', medName: 'Amlodipine 5 mg', timing: 'morning', status: 'taken', dayLabel: 'Wed' },
    { dayOffset: 4, medId: 'med-metformin-500', medName: 'Metformin 500 mg', timing: 'night', status: 'taken', dayLabel: 'Wed' },

    { dayOffset: 3, medId: 'med-glimepiride-1', medName: 'Glimepiride 1 mg', timing: 'morning', status: 'missed', dayLabel: 'Thu' },
    { dayOffset: 3, medId: 'med-amlodipine-5', medName: 'Amlodipine 5 mg', timing: 'morning', status: 'taken', dayLabel: 'Thu' },
    { dayOffset: 3, medId: 'med-metformin-500', medName: 'Metformin 500 mg', timing: 'night', status: 'taken', dayLabel: 'Thu' },

    { dayOffset: 2, medId: 'med-glimepiride-1', medName: 'Glimepiride 1 mg', timing: 'morning', status: 'taken', dayLabel: 'Fri' },
    { dayOffset: 2, medId: 'med-amlodipine-5', medName: 'Amlodipine 5 mg', timing: 'morning', status: 'taken', dayLabel: 'Fri' },
    { dayOffset: 2, medId: 'med-metformin-500', medName: 'Metformin 500 mg', timing: 'night', status: 'missed', dayLabel: 'Fri' },

    { dayOffset: 1, medId: 'med-glimepiride-1', medName: 'Glimepiride 1 mg', timing: 'morning', status: 'taken', dayLabel: 'Sat' },
    { dayOffset: 1, medId: 'med-amlodipine-5', medName: 'Amlodipine 5 mg', timing: 'morning', status: 'taken', dayLabel: 'Sat' },
    { dayOffset: 1, medId: 'med-metformin-500', medName: 'Metformin 500 mg', timing: 'night', status: 'taken', dayLabel: 'Sat' },

    { dayOffset: 0, medId: 'med-glimepiride-1', medName: 'Glimepiride 1 mg', timing: 'morning', status: 'taken', dayLabel: 'Sun' },
    { dayOffset: 0, medId: 'med-amlodipine-5', medName: 'Amlodipine 5 mg', timing: 'morning', status: 'taken', dayLabel: 'Sun' },
    { dayOffset: 0, medId: 'med-metformin-500', medName: 'Metformin 500 mg', timing: 'night', status: 'missed', dayLabel: 'Sun' },
  ];

  return entries.map((e, idx) => ({
    id: `demo-log-${idx}`,
    medicineId: e.medId,
    medicineName: e.medName,
    timing: e.timing,
    status: e.status,
    timestamp: now - e.dayOffset * dayMs,
    dayLabel: e.dayLabel,
  }));
}
