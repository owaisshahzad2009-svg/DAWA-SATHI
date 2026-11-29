import React from 'react';
import { Check, Moon, Sun, Sunrise, Utensils, Volume2, X } from 'lucide-react';
import { getMedicinePurposeText, getMedicineSpokenText } from '../data/demoData';
import { TRANSLATIONS } from '../i18n/translations';
import { Medicine, MedicineTiming, SupportedLanguage } from '../types';

interface MedicineCardProps {
  medicine: Medicine;
  language: SupportedLanguage;
  onSpeak: (text: string) => void;
  onMarkDose?: (medicine: Medicine, status: 'taken' | 'missed') => void;
  todayStatus?: 'taken' | 'missed' | null;
}

export function TimingIcon({ timing, className = 'h-6 w-6' }: { timing: MedicineTiming; className?: string }) {
  if (timing === 'morning') return <Sunrise className={className} aria-hidden="true" />;
  if (timing === 'afternoon') return <Sun className={className} aria-hidden="true" />;
  return <Moon className={className} aria-hidden="true" />;
}

export const MedicineCard: React.FC<MedicineCardProps> = ({
  medicine,
  language,
  onSpeak,
  onMarkDose,
  todayStatus,
}) => {
  const t = TRANSLATIONS[language];
  const spokenText = getMedicineSpokenText(medicine, language);
  const purposeText = getMedicinePurposeText(medicine, language);

  return (
    <article className="rounded-3xl border border-[#E6E8EC] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03),0_8px_24px_-8px_rgba(16,24,40,0.05)] transition-shadow duration-200 hover:shadow-[0_2px_4px_rgba(16,24,40,0.04),0_12px_28px_-8px_rgba(16,24,40,0.07)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-xl sm:text-2xl font-extrabold text-[#111827] tracking-tight">
            {medicine.name}
          </h3>
          <p className="mt-1 text-base font-semibold text-[#235D52]">{purposeText}</p>
        </div>

        <button
          type="button"
          onClick={() => onSpeak(spokenText)}
          aria-label={`${t.replayVoice} ${medicine.name}`}
          className="inline-flex min-h-[64px] min-w-[64px] items-center justify-center rounded-2xl border border-[#E2E6EA] bg-[#F5F7F8] px-4 text-[#1F2937] transition-all duration-150 hover:border-[#235D52]/40 hover:bg-[#EDF3F1] hover:text-[#235D52] active:scale-[0.97] shrink-0"
        >
          <Volume2 className="h-7 w-7" aria-hidden="true" />
        </button>
      </div>

      {/* Clean hairline metadata row */}
      <div className="mt-4 flex flex-wrap items-center gap-4 border-y border-[#EEF0F3] py-3 text-base font-bold text-[#1F2937]">
        <div className="flex items-center gap-3.5">
          {medicine.timing.map((slot) => (
            <span key={slot} className="inline-flex items-center gap-1.5 text-[#1F2937]">
              <TimingIcon timing={slot} className="h-5 w-5 text-[#4B5563]" />
              <span>{t.timingLabels[slot]}</span>
            </span>
          ))}
        </div>
        <span aria-hidden="true" className="text-[#CBD2D9]">
          ·
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#1F2937]">
          <Utensils className="h-5 w-5 text-[#235D52]" aria-hidden="true" />
          <span>{t.foodLabels[medicine.foodRelation]}</span>
        </span>
      </div>

      <p className="mt-3.5 text-lg font-medium leading-relaxed text-[#374151]">{spokenText}</p>

      {onMarkDose && (
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onMarkDose(medicine, 'taken')}
            className={`flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-lg font-extrabold transition-all duration-150 active:scale-[0.98] ${
              todayStatus === 'taken'
                ? 'border-[#1E4F46] bg-[#235D52] text-white shadow-xs'
                : 'border-[#DCE3E1] bg-[#F7FAF9] text-[#1D3B35] hover:border-[#235D52]/50 hover:bg-[#EDF3F1]'
            }`}
          >
            <Check className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{t.takenLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => onMarkDose(medicine, 'missed')}
            className={`flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-lg font-extrabold transition-all duration-150 active:scale-[0.98] ${
              todayStatus === 'missed'
                ? 'border-[#1F2937] bg-[#1F2937] text-white shadow-xs'
                : 'border-[#E6E8EC] bg-[#F8F9FA] text-[#374151] hover:border-[#CBD2D9] hover:bg-[#F1F3F5]'
            }`}
          >
            <X className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{t.missedLabel}</span>
          </button>
        </div>
      )}
    </article>
  );
};
