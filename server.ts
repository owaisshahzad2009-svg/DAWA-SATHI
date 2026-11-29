import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = 3000;
const ALLOWED_LANGUAGES = new Set(['hi', 'bn', 'ta', 'mr', 'te', 'kn', 'ml', 'en']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
]);

const LANGUAGE_DISPLAY: Record<string, string> = {
  hi: 'Hindi (Devanagari script, warm plain everyday words)',
  bn: 'Bengali (Bangla script, warm plain everyday words)',
  ta: 'Tamil (Tamil script, warm plain everyday words)',
  mr: 'Marathi (Devanagari script, warm plain everyday words)',
  te: 'Telugu (Telugu script, warm plain everyday words)',
  kn: 'Kannada (Kannada script, warm plain everyday words)',
  ml: 'Malayalam (Malayalam script, warm plain everyday words)',
  en: 'Simple Indian English (warm plain everyday words)',
};

const DOCTOR_CLOSING: Record<string, string> = {
  hi: 'डॉक्टर या दवाई वाले से ज़रूर पूछिए।',
  bn: 'ডাক্তার বা ওষুধের দোকানে অবশ্যই জিজ্ঞাসা করুন।',
  ta: 'மருத்துவர் அல்லது மருந்தகத்தில் கட்டாயம் கேளுங்கள்.',
  mr: 'डॉक्टर किंवा औषधवाल्याला नक्की विचारा.',
  te: 'డాక్టర్ లేదా మందుల షాపు వారిని తప్పకుండా అడగండి.',
  kn: 'ವೈದ್ಯರು ಅಥವಾ ಔಷಧಿ ಅಂಗಡಿಯವರನ್ನು ತಪ್ಪದೆ ಕೇಳಿ.',
  ml: 'ഡോക്ടറോടോ മരുന്ന് കടയിലോ തീർച്ചയായും ചോദിക്കുക.',
  en: 'Please check with your doctor or pharmacist.',
};

const BLURRY_FALLBACK: Record<string, string> = {
  hi: 'पर्ची साफ नहीं दिख रही, दोबारा फोटो लीजिए।',
  bn: 'প্রেসক্রিপশন পরিষ্কার দেখা যাচ্ছে না, আবার ছবি তুলুন।',
  ta: 'மருந்து சீட்டு தெளிவாக இல்லை, மீண்டும் படம் எடுங்கள்.',
  mr: 'प्रिस्क्रिप्शन स्पष्ट दिसत नाही, पुन्हा फोटो काढा.',
  te: 'చీటీ స్పష్టంగా కనిపించడం లేదు, మళ్ళీ ఫోటో తీయండి.',
  kn: 'ಚೀಟಿ ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣುತ್ತಿಲ್ಲ, ಮತ್ತೆ ಫೋಟೋ ತೆಗೆಯಿರಿ.',
  ml: 'കുറിപ്പടി വ്യക്തമല്ല, ദയവായി വീണ്ടും ഫോട്ടോ എടുക്കുക.',
  en: 'The prescription is not clear, please take the photo again.',
};

function getAiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasAiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/prescription/analyze', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, language } = req.body ?? {};

      if (typeof language !== 'string' || !ALLOWED_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Invalid language selection.' });
        return;
      }
      if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image format. Please use JPEG, PNG, or WebP.' });
        return;
      }
      if (typeof imageBase64 !== 'string' || imageBase64.length < 100 || imageBase64.length > 10_000_000) {
        res.status(400).json({ error: 'Invalid or oversized prescription image.' });
        return;
      }

      const ai = getAiClient();
      const targetLanguageDesc = LANGUAGE_DISPLAY[language] ?? LANGUAGE_DISPLAY.hi;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            {
              text: `Carefully transcribe and interpret this Indian medical prescription, even if the doctor's handwriting is heavily scribbled, rushed, slanted, or cursive.
Target output language: ${targetLanguageDesc}.
How to decode scribbled Indian prescriptions accurately:
1. Read line by line from top to bottom. Ignore crossed-out/scribbled-over corrections.
2. Examine first/last letters, ascenders/descenders (t, l, d, p, g, y), and syllable rhythm against common Indian chronic & acute medicines (e.g., Metformin / Glycomet, Glimepiride / Amaryl, Amlodipine / Amlokind, Telmisartan / Telma, Atorvastatin / Atorva, Pantoprazole / Pan / Pan-D, Paracetamol / Dolo 650, Azithromycin / Azithral, Amoxyclav / Augmentin, Ecosprin, Clopitab, Thyronorm, Shelcal, Neurobion, Montair LC, Cetirizine).
3. Decode standard Indian prescription shorthand:
   - Prefixes: Tab / T. (Tablet), Cap / C. (Capsule), Syp (Syrup), Inj, Drop
   - Frequency: 1-0-1 / BD / BID (morning & night), 1-0-0 / OD / M (morning), 0-0-1 / HS / N (night), 1-1-1 / TDS / TID (morning, afternoon, night), 0-1-0 (afternoon), SOS (when needed)
   - Food timing: AC / BBF / BF / Before food, PC / AF / After food, With meals
   - Duration: x 5d, x 10d, x 1m (do not confuse duration days with mg strength)
4. Only set unclear=true if the image is genuinely out-of-focus blurry, too dark/washed-out, cropped, or the strokes are completely illegible blobs where you cannot safely read the medicine or dose. NEVER invent or fabricate a medicine or dose if illegible.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          systemInstruction: `You are Dawa Saathi, a warm voice-first medicine assistant for older adults (50+) in small towns and villages in India.
Rules for reading scribbled doctor handwriting:
1. Carefully trace letter shapes, dosage numbers (mg/mcg/ml), and frequency dashes (1-0-1, OD, BD, HS, AC, PC) before deciding if a line is legible.
2. Never guess or invent any medicine name or dose if handwriting is truly unreadable or blurry. Set unclear=true instead.
3. Output all human-facing fields (purpose, spokenExplanation, spokenSummary) in ${targetLanguageDesc}.
4. Keep medicine names clean and recognizable (e.g., "Metformin 500 mg", "Amlodipine 5 mg", "Dolo 650 mg").
5. Keep "purpose" super simple in plain words (e.g., sugar, blood pressure, fever, heart, acidity) — zero medical jargon.
6. Each medicine's "spokenExplanation" MUST be EXACTLY 3 short sentences:
   Sentence 1: What medicine it is ("Yeh Metformin 500 mg hai.")
   Sentence 2: What it is for ("Yeh sugar ke liye hai.")
   Sentence 3: When to take it and before/after food ("Subah aur raat khaane ke baad lijiye.")
   Write these 3 sentences in natural native script of ${targetLanguageDesc}.
7. Timing array must only contain values from: "morning", "afternoon", "night".
8. foodRelation must be one of: "before_food", "after_food", "with_food".`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              unclear: { type: Type.BOOLEAN },
              unclearReason: { type: Type.STRING },
              spokenSummary: { type: Type.STRING },
              medicines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    purpose: { type: Type.STRING },
                    dose: { type: Type.STRING },
                    timing: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    foodRelation: { type: Type.STRING },
                    spokenExplanation: { type: Type.STRING },
                  },
                  required: ['name', 'purpose', 'dose', 'timing', 'foodRelation', 'spokenExplanation'],
                },
              },
            },
            required: ['unclear', 'spokenSummary', 'medicines'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response from vision service.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const validTimings = new Set(['morning', 'afternoon', 'night']);
      const validFood = new Set(['before_food', 'after_food', 'with_food']);

      const sanitizedMeds = Array.isArray(parsed.medicines)
        ? parsed.medicines
            .filter((m: Record<string, unknown>) => m && typeof m.name === 'string' && m.name.trim().length > 0)
            .map((m: Record<string, unknown>) => ({
              name: String(m.name).slice(0, 100),
              purpose: String(m.purpose ?? '').slice(0, 120),
              dose: String(m.dose ?? '').slice(0, 50),
              timing: Array.isArray(m.timing)
                ? m.timing.filter((t): t is string => typeof t === 'string' && validTimings.has(t))
                : ['morning'],
              foodRelation:
                typeof m.foodRelation === 'string' && validFood.has(m.foodRelation)
                  ? m.foodRelation
                  : 'after_food',
              spokenExplanation: String(m.spokenExplanation ?? '').slice(0, 400),
            }))
        : [];

      if (parsed.unclear || sanitizedMeds.length === 0) {
        res.json({
          unclear: true,
          unclearReason: String(parsed.unclearReason ?? 'Blurry or unreadable prescription'),
          spokenSummary: BLURRY_FALLBACK[language],
          medicines: [],
        });
        return;
      }

      res.json({
        unclear: false,
        unclearReason: '',
        spokenSummary: String(parsed.spokenSummary ?? ''),
        medicines: sanitizedMeds,
      });
    } catch (error) {
      console.error('Prescription analyze error:', error);
      const message = error instanceof Error ? error.message : 'Unable to read prescription right now.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/voice/understand', async (req: Request, res: Response) => {
    try {
      const { transcript, language, mode, medicines, currentReminderMed } = req.body ?? {};

      if (typeof language !== 'string' || !ALLOWED_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Invalid language.' });
        return;
      }
      if (typeof transcript !== 'string' || transcript.trim().length === 0 || transcript.length > 800) {
        res.status(400).json({ error: 'Transcript must be a non-empty string.' });
        return;
      }

      const ai = getAiClient();
      const targetLanguageDesc = LANGUAGE_DISPLAY[language] ?? LANGUAGE_DISPLAY.hi;
      const closing = DOCTOR_CLOSING[language] ?? DOCTOR_CLOSING.hi;
      const medListText = Array.isArray(medicines)
        ? medicines
            .slice(0, 12)
            .map((m: { name?: string; dose?: string; purpose?: string; foodRelation?: string }) =>
              `${m.name ?? ''} (${m.dose ?? ''}, ${m.purpose ?? ''}, ${m.foodRelation ?? ''})`
            )
            .join('; ')
        : 'Metformin 500 mg, Amlodipine 5 mg, Glimepiride 1 mg';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User transcript (may contain Bhojpuri/Awadhi/Haryanvi accent mishearings or Hinglish): "${transcript.trim()}"
Current UI mode: ${typeof mode === 'string' ? mode : 'idle'}
Current reminder medicine: ${typeof currentReminderMed === 'string' ? currentReminderMed : 'none'}
Saved patient medicines: ${medListText}
Saved reply language: ${targetLanguageDesc}`,
        config: {
          systemInstruction: `You are Dawa Saathi, a cautious, respectful voice-first medicine assistant for adults 50+ in India.
Understand regional Indian accents and Hinglish mixed speech:
- "le liya", "lee li", "le lee", "kha li", "le li" all mean intent="dose_taken". Reply warmly in 1 short sentence (e.g. "Bahut accha." in ${targetLanguageDesc}).
- "bhool gaya", "nahi li", "miss ho gaya" all mean intent="dose_missed". Reply kindly: never double the dose, take the next dose on time (2 short sentences in ${targetLanguageDesc}).
- "haan", "ha", "theek hai", "sahi hai", "yes" -> intent="confirm_yes".
- "nahi", "galat", "dobara" -> intent="confirm_no".
- Emergency symptoms (chest pain, seene mein dard, fainting, behosh, cannot breathe, saans nahi aa rahi) -> intent="emergency", isEmergency=true, replyText = urgent instruction to call 108 immediately in ${targetLanguageDesc}.
- Low sugar symptoms ("sugar kam lag raha hai", "chakkar aa raha hai") -> intent="low_sugar", replyText MUST be at most 4 short sentences in ${targetLanguageDesc}: sit down calmly, eat/drink something sweet, check sugar again in 15 minutes, call a doctor if not better, ending with "${closing}".
- Basic common symptoms for adults 50+ with BP/diabetes:
  - Fever ("bukhar", "taap", "fever") -> intent="fever"
  - Cold/cough ("sardi", "zukham", "khansi", "cold", "cough") -> intent="cold"
  - Headache ("sar dard", "sir dard", "headache") -> intent="headache"
  - Stomach ache/gas/acidity ("pet dard", "gas", "acidity") -> intent="stomach"
  For these, give safe plain-language home care in AT MOST 4 short sentences (rest, clean water/warm water/light food, warn against taking unprescribed painkillers or cough syrups alongside BP/sugar medicines, when to see a doctor), ending with "${closing}".
- If the user mentions a potentially misheard medicine name or dose (like "Metformin paanch sau", "Matphormin"), NEVER guess silently: set intent="clarify_drug", heardDrugOrDose="<heard medicine and dose>", and ask for confirmation in ${targetLanguageDesc}.
- General medicine questions about their saved medicines: reply in AT MOST 4 short, plain sentences in ${targetLanguageDesc} with ZERO medical jargon. Never diagnose, never change a dose, never advise stopping a medicine. End advice with "${closing}".
- If the question is outside medicine schedule / basic home health safety or asks for diagnosis/dose change: set intent="unknown" and reply politely that you cannot answer this and they should ask their doctor (in ${targetLanguageDesc}).
Always respond in ${targetLanguageDesc} regardless of whether the user mixed English and Hindi.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: { type: Type.STRING },
              detectedLanguage: { type: Type.STRING },
              correctedTranscript: { type: Type.STRING },
              heardDrugOrDose: { type: Type.STRING },
              replyText: { type: Type.STRING },
              isEmergency: { type: Type.BOOLEAN },
              confidenceOk: { type: Type.BOOLEAN },
            },
            required: ['intent', 'correctedTranscript', 'replyText', 'isEmergency', 'confidenceOk'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response from voice understanding service.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        intent: parsed.intent ?? 'unknown',
        detectedLanguage:
          typeof parsed.detectedLanguage === 'string' && ALLOWED_LANGUAGES.has(parsed.detectedLanguage)
            ? parsed.detectedLanguage
            : language,
        correctedTranscript: String(parsed.correctedTranscript ?? transcript),
        heardDrugOrDose: parsed.heardDrugOrDose ? String(parsed.heardDrugOrDose) : undefined,
        replyText: String(parsed.replyText ?? ''),
        isEmergency: Boolean(parsed.isEmergency),
        confidenceOk: parsed.confidenceOk !== false,
      });
    } catch (error) {
      console.error('Voice understand error:', error);
      const message = error instanceof Error ? error.message : 'Voice processing failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/voice/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType, language, medicines } = req.body ?? {};
      if (typeof language !== 'string' || !ALLOWED_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Invalid language.' });
        return;
      }

      const normalizedMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : '';
      if (!ALLOWED_AUDIO_MIME_TYPES.has(normalizedMime)) {
        res.status(400).json({ error: 'Unsupported audio format.' });
        return;
      }
      if (typeof audioBase64 !== 'string' || audioBase64.length < 100 || audioBase64.length > 8_000_000) {
        res.status(400).json({ error: 'Invalid or oversized audio recording.' });
        return;
      }

      const ai = getAiClient('v1beta');
      const targetLanguageDesc = LANGUAGE_DISPLAY[language] ?? LANGUAGE_DISPLAY.hi;
      const medHint = Array.isArray(medicines)
        ? medicines
            .slice(0, 8)
            .map((m: { name?: string }) => m.name ?? '')
            .filter(Boolean)
            .join(', ')
        : 'Metformin, Amlodipine, Glimepiride';

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime,
                data: audioBase64,
              },
            },
            {
              text: `Transcribe this spoken audio accurately.
Primary language context: ${targetLanguageDesc}.
The speaker may be an older Indian adult speaking slowly or with regional accents (Bhojpuri, Awadhi, Haryanvi, Bengali, Tamil, Marathi, Telugu, Kannada, Malayalam) or Hinglish mixing (such as "le liya", "lee li", "bhool gaya", "haan", "nahi", "sugar kam lag raha hai", "bukhar", "sar dard", or medicine names: ${medHint}).
If only silence, breathing, or unintelligible background noise is present, return an empty string.
Return ONLY the exact spoken transcript with no extra labels or commentary.`,
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      res.json({
        transcript,
        confidence: transcript ? 0.94 : 0.1,
      });
    } catch (error) {
      console.error('Voice transcribe error:', error);
      const message = error instanceof Error ? error.message : 'Unable to transcribe audio.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/voice/speak', async (req: Request, res: Response) => {
    try {
      const { text, language } = req.body ?? {};
      if (typeof language !== 'string' || !ALLOWED_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Invalid language.' });
        return;
      }
      if (typeof text !== 'string' || text.trim().length === 0 || text.length > 900) {
        res.status(400).json({ error: 'Text must be between 1 and 900 characters.' });
        return;
      }

      const ai = getAiClient('v1beta');
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Speak warmly, clearly, and at a gentle unhurried pace: ${text.trim()}`,
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        res.status(502).json({ error: 'Empty audio from speech service.' });
        return;
      }

      res.json({
        audioBase64,
        mimeType: 'audio/wav',
      });
    } catch (error) {
      console.error('Voice speak error:', error);
      const message = error instanceof Error ? error.message : 'Unable to synthesize speech.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patchedCode = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\([\s\S]*?\}\)\(\)\);/,
          'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
        );
        res.setHeader('Content-Type', 'application/javascript');
        res.send(patchedCode);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dawa Saathi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
