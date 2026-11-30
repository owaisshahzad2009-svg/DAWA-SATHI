import { DEMO_MEDICINES, getMedicinePurposeText, getMedicineSpokenText } from '../data/demoData';
import { AnalyzePrescriptionResponse, SupportedLanguage } from '../types';

export function getDemoPrescriptionSampleFallback(
  language: SupportedLanguage
): AnalyzePrescriptionResponse {
  return {
    unclear: false,
    unclearReason: '',
    spokenSummary: DEMO_MEDICINES.map((m) => getMedicineSpokenText(m, language)).join(' '),
    medicines: DEMO_MEDICINES.map((m) => ({
      name: m.name,
      purpose: getMedicinePurposeText(m, language),
      dose: m.dose,
      timing: m.timing,
      foodRelation: m.foodRelation,
      spokenExplanation: getMedicineSpokenText(m, language),
    })),
  };
}
