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
  if (timing === 'morning') return <Sunrise className={`${className} text-amber-600`} aria-hidden="true" />;
  if (timing === 'afternoon') return <Sun className={`${className} text-orange-500`} aria-hidden="true" />;
  return <Moon className={`${className} text-indigo-600`} aria-hidden="true" />;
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
    <article
      className={`card-surface rounded-3xl p-5 sm:p-6 transition-all duration-200 hover:shadow-[0_6px_18px_-6px_rgba(15,118,110,0.16)] ${
        todayStatus === 'taken'
          ? 'bg-gradient-to-br from-[#F0FDF4] via-white to-[#F0FDFA] border-emerald-200'
          : todayStatus === 'missed'
          ? 'bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFFBEB] border-rose-200'
          : 'bg-gradient-to-br from-white via-[#F9FEFD] to-[#FFFDF8]'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-xl sm:text-2xl font-extrabold text-[#111827] tracking-tight">
            {medicine.name}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-base font-bold text-[#0F766E]">
            <span>{purposeText}</span>
            {medicine.dose && !medicine.name.toLowerCase().includes(medicine.dose.toLowerCase()) && (
              <>
                <span aria-hidden="true" className="text-[#CBD5E1]">
                  ·
                </span>
                <span className="font-num text-[#4F46E5]">{medicine.dose}</span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSpeak(spokenText)}
          aria-label={`${t.replayVoice} ${medicine.name}`}
          className="inline-flex min-h-[64px] min-w-[64px] items-center justify-center rounded-2xl border border-sky-200 bg-sky-50 px-4 text-sky-700 transition-all duration-150 hover:border-sky-400 hover:bg-sky-600 hover:text-white active:scale-[0.97] shrink-0"
        >
          <Volume2 className="h-7 w-7" aria-hidden="true" />
        </button>
      </div>

      {/* Clean hairline metadata row with colorful semantic icons */}
      <div className="mt-4 flex flex-wrap items-center gap-4 border-y border-teal-100/80 py-3 text-base font-bold text-[#1E293B]">
        <div className="flex items-center gap-3.5">
          {medicine.timing.map((slot) => (
            <span key={slot} className="inline-flex items-center gap-1.5">
              <TimingIcon timing={slot} className="h-5 w-5" />
              <span>{t.timingLabels[slot]}</span>
            </span>
          ))}
        </div>
        <span aria-hidden="true" className="text-teal-200">
          ·
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Utensils className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          <span>{t.foodLabels[medicine.foodRelation]}</span>
        </span>
      </div>

      <p className="mt-3.5 text-lg font-semibold leading-relaxed text-[#334155]">{spokenText}</p>

      {onMarkDose && (
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onMarkDose(medicine, 'taken')}
            className={`flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-lg font-extrabold transition-all duration-150 active:scale-[0.98] ${
              todayStatus === 'taken'
                ? 'border-emerald-700 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/20'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400 hover:bg-emerald-100'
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
                ? 'border-rose-700 bg-gradient-to-r from-rose-600 to-orange-600 text-white shadow-md shadow-rose-600/20'
                : 'border-rose-200 bg-rose-50 text-rose-900 hover:border-rose-400 hover:bg-rose-100'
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
