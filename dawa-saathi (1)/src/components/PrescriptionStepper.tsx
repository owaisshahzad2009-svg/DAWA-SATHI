import React, { useState } from 'react';
import { ArrowRight, Camera, Check, Maximize2, Minimize2, RotateCcw, Utensils, Volume2, X } from 'lucide-react';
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
  const [expandedPhoto, setExpandedPhoto] = useState(false);

  if (isBlurry) {
    return (
      <section className="card-surface rounded-3xl border-amber-300 bg-gradient-to-br from-amber-50 via-white to-orange-50/70 p-6">
        {imagePreview && (
          <img
            src={imagePreview}
            alt="Unclear prescription preview"
            referrerPolicy="no-referrer"
            className="mb-4 max-h-48 w-full rounded-2xl border border-amber-200 object-cover"
          />
        )}
        <p className="text-xl sm:text-2xl font-extrabold text-amber-950 leading-snug">
          {t.blurryPrescription}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onSpeak(t.blurryPrescription)}
            className="inline-flex min-h-[64px] items-center gap-2 rounded-2xl border border-amber-300 bg-white px-5 py-3 text-base font-extrabold text-amber-950 hover:bg-amber-100/70"
          >
            <Volume2 className="h-6 w-6 text-amber-700" aria-hidden="true" />
            <span>{t.replayVoice}</span>
          </button>
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex min-h-[64px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 px-6 py-3 text-lg font-extrabold text-white shadow-md shadow-orange-600/20 hover:from-orange-700 hover:to-amber-700"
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
      className="card-surface rounded-3xl border-teal-200 bg-gradient-to-br from-[#F0FDFA] via-white to-[#FFFBEB]/70 p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3 border-b border-teal-100 pb-3.5">
        <span className="font-num text-base font-extrabold text-[#0F766E]">
          {currentIndex + 1} / {medicines.length}
        </span>
        <button
          type="button"
          onClick={() => onSpeak(spoken)}
          className="inline-flex min-h-[52px] items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-base font-extrabold text-sky-800 transition-colors hover:bg-sky-600 hover:text-white"
        >
          <Volume2 className="h-5 w-5" aria-hidden="true" />
          <span>{t.replayVoice}</span>
        </button>
      </div>

      {imagePreview && (
        <div className="relative mt-4 overflow-hidden rounded-2xl border border-teal-200 bg-[#F0FDFA]">
          <img
            src={imagePreview}
            alt="Prescription photo"
            referrerPolicy="no-referrer"
            className={`w-full transition-all duration-200 ${
              expandedPhoto ? 'max-h-[420px] object-contain bg-[#F8FAFC]' : 'max-h-44 object-cover'
            }`}
          />
          <button
            type="button"
            onClick={() => setExpandedPhoto((prev) => !prev)}
            aria-label={expandedPhoto ? 'Minimize prescription photo' : 'Expand prescription photo'}
            className="absolute right-2.5 bottom-2.5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-teal-200 bg-white/95 text-[#0F766E] shadow-sm hover:bg-teal-50"
          >
            {expandedPhoto ? (
              <Minimize2 className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      <div className="mt-4">
        <h3 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight">
          {currentMed.name}
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-lg font-bold text-[#0F766E]">
          <span>{purpose}</span>
          {currentMed.dose && !currentMed.name.toLowerCase().includes(currentMed.dose.toLowerCase()) && (
            <>
              <span aria-hidden="true" className="text-teal-200">
                ·
              </span>
              <span className="font-num text-[#4F46E5]">{currentMed.dose}</span>
            </>
          )}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-y border-teal-100 py-3.5 text-lg font-bold text-[#1E293B]">
          {currentMed.timing.map((slot) => (
            <span key={slot} className="inline-flex items-center gap-2">
              <TimingIcon timing={slot} className="h-6 w-6" />
              <span>{t.timingLabels[slot]}</span>
            </span>
          ))}
          <span aria-hidden="true" className="text-teal-200">
            ·
          </span>
          <span className="inline-flex items-center gap-2">
            <Utensils className="h-6 w-6 text-emerald-600" aria-hidden="true" />
            <span>{t.foodLabels[currentMed.foodRelation]}</span>
          </span>
        </div>

        <p className="mt-4 text-xl font-bold leading-relaxed text-[#1E293B]">{spoken}</p>
      </div>

      {!isConfirming ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onNext}
            className="flex min-h-[64px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] px-6 py-3 text-xl font-extrabold text-white shadow-md shadow-teal-700/20 transition-all hover:from-[#115E59] hover:to-[#0F766E] active:scale-[0.98]"
          >
            <span>{currentIndex < medicines.length - 1 ? t.nextMedicine : t.askConfirmPrescription}</span>
            <ArrowRight className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-6 border-t border-teal-100 pt-5">
          <p className="text-xl font-extrabold text-[#111827]">{t.askConfirmPrescription}</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onConfirmYes}
              className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-3 text-xl font-extrabold text-white shadow-md shadow-emerald-600/20 transition-colors hover:from-emerald-700 hover:to-teal-700 active:scale-[0.98]"
            >
              <Check className="h-7 w-7" aria-hidden="true" />
              <span>{t.yesLabel}</span>
            </button>
            <button
              type="button"
              onClick={onConfirmNo}
              className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-xl font-extrabold text-rose-900 transition-colors hover:bg-rose-100 active:scale-[0.98]"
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
          className="mt-3 inline-flex min-h-[48px] items-center gap-2 text-base font-bold text-[#475569] hover:text-rose-700"
        >
          <X className="h-5 w-5" aria-hidden="true" />
          <span>{t.noLabel}</span>
        </button>
      )}
    </section>
  );
};
