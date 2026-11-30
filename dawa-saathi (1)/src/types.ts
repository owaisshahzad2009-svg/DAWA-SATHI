export type SupportedLanguage = 'hi' | 'bn' | 'ta' | 'mr' | 'te' | 'kn' | 'ml' | 'en';

export type MedicineTiming = 'morning' | 'afternoon' | 'night';

export type FoodRelation = 'before_food' | 'after_food' | 'with_food';

export interface Medicine {
  id: string;
  name: string;
  purpose: string;
  purposeMap?: Partial<Record<SupportedLanguage, string>>;
  dose: string;
  timing: MedicineTiming[];
  foodRelation: FoodRelation;
  spokenExplanation?: Partial<Record<SupportedLanguage, string>>;
  customSpokenExplanation?: string;
  scheduledHour?: string;
}

export interface DoseLog {
  id: string;
  medicineId: string;
  medicineName: string;
  timing: MedicineTiming;
  status: 'taken' | 'missed';
  timestamp: number;
  dayLabel: string;
}

export interface FamilyAlert {
  id: string;
  medicineName: string;
  timestamp: number;
  reason: 'no_answer_60s' | 'missed_dose' | 'emergency_108';
  message: string;
}

export interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  timestamp: number;
  language: SupportedLanguage;
  intent?: string;
  isEmergency?: boolean;
  isWarning?: boolean;
  imagePreview?: string;
}

export type AppView = 'chat' | 'medicines' | 'family';

export type ConversationMode =
  | 'onboarding_language'
  | 'idle'
  | 'reviewing_prescription'
  | 'confirming_prescription'
  | 'confirming_misheard_drug'
  | 'reminder_call';

export interface AnalyzePrescriptionResponse {
  unclear: boolean;
  unclearReason?: string;
  medicines: Array<{
    name: string;
    purpose: string;
    dose: string;
    timing: MedicineTiming[];
    foodRelation: FoodRelation;
    spokenExplanation: string;
  }>;
  spokenSummary: string;
}

export type VoiceIntent =
  | 'select_language'
  | 'scan_prescription'
  | 'confirm_yes'
  | 'confirm_no'
  | 'dose_taken'
  | 'dose_missed'
  | 'low_sugar'
  | 'fever'
  | 'cold'
  | 'headache'
  | 'stomach'
  | 'emergency'
  | 'clarify_drug'
  | 'medicine_question'
  | 'family_summary'
  | 'repeat_last'
  | 'slow_down'
  | 'normal_speed'
  | 'next_step'
  | 'help_overview'
  | 'unknown';

export interface VoiceUnderstandResponse {
  intent: VoiceIntent;
  detectedLanguage?: SupportedLanguage;
  correctedTranscript: string;
  heardDrugOrDose?: string;
  replyText: string;
  isEmergency: boolean;
  confidenceOk: boolean;
}
