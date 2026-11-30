import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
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
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'dawa-saathi', hasAiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/prescription/analyze', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, originalImageBase64, originalMimeType, language } = req.body ?? {};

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

      const hasDualOriginal =
        typeof originalImageBase64 === 'string' &&
        originalImageBase64.length >= 100 &&
        originalImageBase64.length <= 10_000_000 &&
        typeof originalMimeType === 'string' &&
        ALLOWED_MIME_TYPES.has(originalMimeType) &&
        originalImageBase64 !== imageBase64;

      const ai = getAiClient();
      const targetLanguageDesc = LANGUAGE_DISPLAY[language] ?? LANGUAGE_DISPLAY.hi;

      const imageParts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
      if (hasDualOriginal) {
        imageParts.push({
          text: 'View 1 (Natural lighting photo — preserve ink color & crossed-out markings):',
        });
        imageParts.push({
          inlineData: {
            mimeType: originalMimeType,
            data: originalImageBase64,
          },
        });
        imageParts.push({
          text: 'View 2 (Shadow-removed high-contrast ink view — use to trace faint scribbled strokes & dose dots):',
        });
      }
      imageParts.push({
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      });
      imageParts.push({
        text: `Carefully transcribe and interpret this Indian medical prescription, even if the doctor's handwriting is heavily scribbled, rushed, slanted, looped, or cursive.
Target output language: ${targetLanguageDesc}.
Step-by-step protocol for decoding scribbled Indian doctor handwriting:
1. Scan line by line from top to bottom. Ignore clinic letterhead, doctor degrees, and lines that are clearly crossed out/scribbled over.
2. When handwriting is messy or cursive, analyze:
   - First 2–3 letters + word length + ascenders (b, d, f, h, k, l, t) and descenders (g, j, p, q, y) + trailing suffixes (-formin, -pril, -sartan, -dipine, -statin, -prazole, -mycin, -clav, -zolam).
   - Cross-reference against common Indian prescriptions:
     * Diabetes: Glycomet / Glycomet-GP / Metformin (250/500/850/1000 mg), Amaryl / Glimepiride / Glimestar (1/2/3/4 mg), Janumet, Galvus Met, Teneligliptin / Tenepla, Dapagliflozin / Forxiga.
     * BP / Heart: Telma / Telma-H / Telma-AM / Telmisartan (20/40/80 mg), Amlokind / Amlong / Stamlo / Amlodipine (2.5/5/10 mg), Losar / Losartan, Metoprolol / Metolar, Atenolol, Atorva / Atorvastatin (10/20/40 mg), Rosuvas, Ecosprin 75/150, Clopitab.
     * Gastric / Thyroid / Vitamins / Acute: Pan / Pan-40 / Pan-D / Pantoprazole, Razo-D, Omez, Dolo 650 / Calpol / Paracetamol, Augmentin 625 / Amoxyclav, Azithral 500 / Azithromycin, Montair LC, Allegra, Thyronorm (25/50/75/100 mcg), Shelcal 500, Neurobion Forte, Becosules.
3. Decode Indian Rx dosage & timing shorthand accurately:
   - Prefix: Rx, Adv, Tab / T. / Tb (Tablet), Cap / C. (Capsule), Syp / Syr (Syrup), Inj, Drops
   - Frequency marks: 1-0-1 / BD / BID / •-0-• (morning & night), 1-0-0 / OD / M (morning), 0-0-1 / HS / N / Bedtime (night), 1-1-1 / TDS / TID (morning, afternoon, night), 0-1-0 (afternoon), ½ (half tablet), SOS / PRN (when needed)
   - Food relation: AC / BBF / B/F / Before breakfast/food ("before_food"); PC / AF / A/F / After food ("after_food"); With meals ("with_food")
   - Duration: x 5d, x 10d, x 1m, x 1/12 (do NOT confuse duration numbers with mg/mcg strength)
4. Only set unclear=true if the image is genuinely out-of-focus blurry, completely dark/washed-out, cropped off, or the handwriting consists of unreadable blobs where no medicine can be safely verified. NEVER invent or fabricate a medicine or dose if illegible.`,
      });

      const systemPrompt = `You are Dawa Saathi, a warm voice-first medicine assistant for older adults (50+) in small towns and villages in India.
Rules for reading scribbled doctor handwriting:
1. Carefully trace letter shapes, dosage numbers (mg/mcg/ml), and frequency dashes (1-0-1, OD, BD, HS, AC, PC) across both image views before deciding if a line is legible.
2. Never guess or invent any medicine name or dose if handwriting is truly unreadable or blurry. Set unclear=true instead.
3. Output all human-facing fields (purpose, spokenExplanation, spokenSummary) in ${targetLanguageDesc}.
4. Keep medicine names clean and recognizable (e.g., "Metformin 500 mg", "Amlodipine 5 mg", "Dolo 650 mg"). Put clear dose amount in "dose" (e.g., "1 tablet (500 mg)").
5. Keep "purpose" super simple in plain words (e.g., sugar, blood pressure, fever, heart, acidity, thyroid, pain) — zero medical jargon.
6. Each medicine's "spokenExplanation" MUST be EXACTLY 3 short sentences:
   Sentence 1: What medicine it is ("Yeh Metformin 500 mg hai.")
   Sentence 2: What it is for ("Yeh sugar ke liye hai.")
   Sentence 3: When to take it and before/after food ("Subah aur raat khaane ke baad lijiye.")
   Write these 3 sentences in natural native script of ${targetLanguageDesc}.
7. Timing array must only contain values from: "morning", "afternoon", "night".
8. foodRelation must be one of: "before_food", "after_food", "with_food".`;

      const rxSchema = {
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
      };

      const callVisionModel = async (model: string, useHighThinking: boolean) =>
        ai.models.generateContent({
          model,
          contents: {
            parts: imageParts,
          },
          config: {
            ...(useHighThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } } : {}),
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            responseSchema: rxSchema,
          },
        });

      let response;
      try {
        response = await callVisionModel('gemini-4-hydrogen', true);
      } catch (primaryErr) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const isTransientLoad = /503|429|UNAVAILABLE|high demand|RESOURCE_EXHAUSTED/i.test(msg);
        if (!isTransientLoad) {
          throw primaryErr;
        }
        response = await callVisionModel('gemini-3.1-flash-lite', false);
      }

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

      const understandSchema = {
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
      };

      const understandSystem = `You are Dawa Saathi, a cautious, respectful voice-first medicine assistant for adults 50+ in India.
Understand regional Indian accents and Hinglish mixed speech:
- "le liya", "lee li", "le lee", "kha li", "le li" all mean intent="dose_taken". Reply warmly in 1 short sentence (e.g. "Bahut accha." in ${targetLanguageDesc}).
- "bhool gaya", "nahi li", "miss ho gaya" all mean intent="dose_missed". Reply kindly: never double the dose, take the next dose on time (2 short sentences in ${targetLanguageDesc}).
- "haan", "ha", "theek hai", "sahi hai", "yes" -> intent="confirm_yes".
- "nahi", "galat", "dobara" -> intent="confirm_no".
- Asking to repeat the previous answer ("repeat", "phir se bolo", "dobara bolo", "ek baar aur", "sunai nahi diya") -> intent="repeat_last".
- Asking to speak slower ("dheere bolo", "slow down", "aaram se bolo", "speak slowly") -> intent="slow_down".
- Asking to speak at normal speed ("tez bolo", "normal speed", "speak faster") -> intent="normal_speed".
- Saying "next", "agla", "aage batao", "next medicine" during prescription review -> intent="next_step".
- Asking what the assistant can do ("madad", "help", "kya kar sakte ho") -> intent="help_overview", replyText = warmly explain in 3 short sentences in ${targetLanguageDesc} that you can read prescriptions from photos, remind daily medicines, and help with basic health or calling 108.
- Asking about weekly summary, family report, or missed doses ("kitni dawai li", "family summary", "history") -> intent="family_summary".
- Asking to read today's medicines or schedule ("aaj kaunsi dawa leni hai", "read my medicines", "subah ki dawai") -> intent="medicine_question", replyText = read their saved medicines warmly with timing and before/after food in AT MOST 4 short plain sentences in ${targetLanguageDesc}.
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
Always respond in ${targetLanguageDesc} regardless of whether the user mixed English and Hindi. Write plain spoken sentences with zero markdown or asterisks.`;

      const understandContents = `User transcript (may contain regional Indian accent mishearings or Hinglish): "${transcript.trim()}"
Current UI mode: ${typeof mode === 'string' ? mode : 'idle'}
Current reminder medicine: ${typeof currentReminderMed === 'string' ? currentReminderMed : 'none'}
Saved patient medicines: ${medListText}
Saved reply language: ${targetLanguageDesc}`;

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: understandContents,
          config: {
            systemInstruction: understandSystem,
            responseMimeType: 'application/json',
            responseSchema: understandSchema,
          },
        });
      } catch (primaryErr) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        if (!/503|429|UNAVAILABLE|high demand|RESOURCE_EXHAUSTED/i.test(msg)) {
          throw primaryErr;
        }
        response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: understandContents,
          config: {
            systemInstruction: understandSystem,
            responseMimeType: 'application/json',
            responseSchema: understandSchema,
          },
        });
      }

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

      const transcribeParts = [
        {
          inlineData: {
            mimeType: normalizedMime,
            data: audioBase64,
          },
        },
        {
          text: `Transcribe this spoken audio accurately.
Primary language context: ${targetLanguageDesc}.
The speaker may be an older Indian adult speaking slowly or with regional accents (Bhojpuri, Awadhi, Haryanvi, Bengali, Tamil, Marathi, Telugu, Kannada, Malayalam) or Hinglish mixing (such as "le liya", "lee li", "bhool gaya", "haan", "nahi", "sugar kam lag raha hai", "bukhar", "sar dard", "dheere bolo", "phir se bolo", or medicine names: ${medHint}).
If only silence, fan noise, breathing, or unintelligible background noise is present, return an empty string.
Return ONLY the exact spoken words with no quotes, brackets, or extra commentary.`,
        },
      ];

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: { parts: transcribeParts },
        });
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (!/503|429|UNAVAILABLE|high demand|RESOURCE_EXHAUSTED/i.test(msg)) {
          throw firstErr;
        }
        await new Promise((r) => setTimeout(r, 350));
        response = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: { parts: transcribeParts },
        });
      }

      let transcript = (response.text ?? '').trim();
      transcript = transcript.replace(/^["'“”]+|["'“”]+$/g, '').trim();
      if (/^(\[.*\]|\(.*\)|silence|inaudible|no speech|background noise)$/i.test(transcript)) {
        transcript = '';
      }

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
      const { text, language, slowPace, voiceName } = req.body ?? {};
      if (typeof language !== 'string' || !ALLOWED_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Invalid language.' });
        return;
      }
      if (typeof text !== 'string' || text.trim().length === 0 || text.length > 900) {
        res.status(400).json({ error: 'Text must be between 1 and 900 characters.' });
        return;
      }

      const allowedVoices = new Set(['Kore', 'Charon', 'Zephyr', 'Aoede', 'Puck', 'Fenrir']);
      const selectedVoice = typeof voiceName === 'string' && allowedVoices.has(voiceName) ? voiceName : 'Kore';
      const isSlow = slowPace !== false;

      const ai = getAiClient('v1beta');
      const speechLangName = LANGUAGE_DISPLAY[language]?.split('(')[0]?.trim() || 'Hindi';
      const cleanSpeechInput = text.replace(/[*_`#]+/g, ' ').replace(/\s+/g, ' ').trim();
      const speechStyle = isSlow
        ? `Warm, calm, crystal-clear, gentle unhurried pace in ${speechLangName} for an older adult listener`
        : `Warm, clear, natural conversational pace in ${speechLangName}`;

      const buildTtsRequest = (model: string) =>
        ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanSpeechInput,
                  speechMetadata: {
                    style: speechStyle,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
          },
        });

      let response;
      try {
        response = await buildTtsRequest('gemini-3.8-flash-lite-tts');
      } catch (ttsErr) {
        const msg = ttsErr instanceof Error ? ttsErr.message : String(ttsErr);
        if (!/503|429|UNAVAILABLE|high demand/i.test(msg)) {
          throw ttsErr;
        }
        response = await buildTtsRequest('gemini-3.8-flash-tts');
      }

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
    const { createServer: createViteServer } = await import('vite');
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
    app.use(
      express.static(distDir, {
        maxAge: '1y',
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.use('/api', (_req: Request, res: Response) => {
      res.status(404).json({ error: 'API endpoint not found.' });
    });
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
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
