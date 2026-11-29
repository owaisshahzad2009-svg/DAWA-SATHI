import React from 'react';
import { ArrowRight, Camera, Check, RotateCcw, Utensils, Volume2, X } from 'lucide-react';
import { getMedicinePurposeText, getMedicineSpokenText } from '../data/demoData';
import { TRANSLATIONS } from '../i18n/translations';
import { Medicine, SupportedLanguage } from '../types';
import { TimingIcon } from './MedicineCard';

interface PrescriptionStepperProps {
  language: SupportedLanguage;
  medicines: Medicine[];
  currentIndex: number;
  isBlurry: boolean;
  isConfirming: boolean;
  imagePreview?: string;
  onSpeak: (text: string) => void;
  onNext: () => void;
  onConfirmYes: () => void;
  onConfirmNo: () => void;
  onRetake: () => void;
}

export const PrescriptionStepper: React.FC<PrescriptionStepperProps> = ({
  language,
  medicines,
  currentIndex,
  isBlurry,
  isConfirming,
  imagePreview,
  onSpeak,
  onNext,
  onConfirmYes,
  onConfirmNo,
  onRetake,
}) => {
  const t = TRANSLATIONS[language];

  if (isBlurry) {
    return (
      <section className="rounded-3xl border border-[#D4D8DF] bg-[#F5F6F8] p-6">
        {imagePreview && (
          <img
            src={imagePreview}
            alt="Unclear prescription preview"
            referrerPolicy="no-referrer"
            className="mb-4 max-h-48 w-full rounded-2xl border border-[#E2E5EB] object-cover"
          />
        )}
        <p className="text-xl sm:text-2xl font-extrabold text-[#111827] leading-snug">
          {t.blurryPrescription}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onSpeak(t.blurryPrescription)}
            className="inline-flex min-h-[64px] items-center gap-2 rounded-2xl border border-[#D5D9E0] bg-white px-5 py-3 text-base font-bold text-[#111827] hover:bg-[#F8F9FA]"
          >
            <Volume2 className="h-6 w-6" aria-hidden="true" />
            <span>{t.replayVoice}</span>
          </button>
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex min-h-[64px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#18202C] px-6 py-3 text-lg font-extrabold text-white hover:bg-[#111827]"
          >
            <Camera className="h-6 w-6" aria-hidden="true" />
            <span>{t.cameraLabel}</span>
          </button>
        </div>
      </section>
    );
  }

  const currentMed = medicines[currentIndex];
  if (!currentMed) return null;

  const spoken = getMedicineSpokenText(currentMed, language);
  const purpose = getMedicinePurposeText(currentMed, language);

  return (
    <section
      aria-label="Prescription medicine explanation"
      className="rounded-3xl border border-[#CFDAD7] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(16,24,40,0.04),0_10px_28px_-8px_rgba(35,93,82,0.1)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#EEF0F3] pb-3.5">
        <span className="font-num text-base font-extrabold text-[#235D52]">
          {currentIndex + 1} / {medicines.length}
        </span>
        <button
          type="button"
          onClick={() => onSpeak(spoken)}
          className="inline-flex min-h-[52px] items-center gap-2 rounded-xl border border-[#E2E6EA] bg-[#F5F7F8] px-4 py-2 text-base font-bold text-[#1F2937] transition-colors hover:bg-[#EDF3F1] hover:text-[#235D52]"
        >
          <Volume2 className="h-5 w-5" aria-hidden="true" />
          <span>{t.replayVoice}</span>
        </button>
      </div>

      {imagePreview && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-[#E6E8EC] bg-[#F8F9FA]">
          <img
            src={imagePreview}
            alt="Prescription photo"
            referrerPolicy="no-referrer"
            className="max-h-44 w-full object-cover"
          />
        </div>
      )}

      <div className="mt-4">
        <h3 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight">
          {currentMed.name}
        </h3>
        <p className="mt-1 text-lg font-semibold text-[#235D52]">{purpose}</p>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-y border-[#EEF0F3] py-3.5 text-lg font-bold text-[#1F2937]">
          {currentMed.timing.map((slot) => (
            <span key={slot} className="inline-flex items-center gap-2">
              <TimingIcon timing={slot} className="h-6 w-6 text-[#4B5563]" />
              <span>{t.timingLabels[slot]}</span>
            </span>
          ))}
          <span aria-hidden="true" className="text-[#CBD2D9]">
            ·
          </span>
          <span className="inline-flex items-center gap-2">
            <Utensils className="h-6 w-6 text-[#235D52]" aria-hidden="true" />
            <span>{t.foodLabels[currentMed.foodRelation]}</span>
          </span>
        </div>

        <p className="mt-4 text-xl font-bold leading-relaxed text-[#1F2937]">{spoken}</p>
      </div>

      {!isConfirming ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onNext}
            className="flex min-h-[64px] w-full items-center justify-center gap-2 rounded-2xl bg-[#235D52] px-6 py-3 text-xl font-extrabold text-white shadow-xs transition-all hover:bg-[#1C4B42] active:scale-[0.98]"
          >
            <span>{currentIndex < medicines.length - 1 ? t.nextMedicine : t.askConfirmPrescription}</span>
            <ArrowRight className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-6 border-t border-[#EEF0F3] pt-5">
          <p className="text-xl font-extrabold text-[#111827]">{t.askConfirmPrescription}</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onConfirmYes}
              className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-[#235D52] px-5 py-3 text-xl font-extrabold text-white shadow-xs transition-colors hover:bg-[#1C4B42] active:scale-[0.98]"
            >
              <Check className="h-7 w-7" aria-hidden="true" />
              <span>{t.yesLabel}</span>
            </button>
            <button
              type="button"
              onClick={onConfirmNo}
              className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border border-[#D5D9E0] bg-white px-5 py-3 text-xl font-extrabold text-[#111827] transition-colors hover:bg-[#F8F9FA] active:scale-[0.98]"
            >
              <RotateCcw className="h-6 w-6" aria-hidden="true" />
              <span>{t.noLabel}</span>
            </button>
          </div>
        </div>
      )}

      {!isConfirming && (
        <button
          type="button"
          onClick={onRetake}
          className="mt-3 inline-flex min-h-[48px] items-center gap-2 text-base font-bold text-[#6B7280] hover:text-[#111827]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
          <span>{t.noLabel}</span>
        </button>
      )}
    </section>
  );
};
