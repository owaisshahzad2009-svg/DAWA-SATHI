import React, { useState } from 'react';
import { PhoneCall, ShieldAlert, Volume2 } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { SupportedLanguage } from '../types';

interface Emergency108OverlayProps {
  language: SupportedLanguage;
  onSpeak: (text: string) => void;
  onClose: () => void;
}

export const Emergency108Overlay: React.FC<Emergency108OverlayProps> = ({
  language,
  onSpeak,
  onClose,
}) => {
  const t = TRANSLATIONS[language];
  const [dialed, setDialed] = useState(false);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={t.emergencySpoken}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#991B1B] p-6 text-white sm:p-10"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-red-100">
          <ShieldAlert className="h-8 w-8" aria-hidden="true" />
          <span className="text-lg font-extrabold">{t.emergencyTitle}</span>
        </div>

        <button
          type="button"
          onClick={() => onSpeak(t.emergencySpoken)}
          className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl border-2 border-white/50 bg-red-950/40 px-4 py-2 text-base font-bold text-white hover:bg-red-950/70"
        >
          <Volume2 className="h-6 w-6" aria-hidden="true" />
          <span>{t.replayVoice}</span>
        </button>
      </div>

      <div className="mx-auto my-auto flex w-full max-w-lg flex-col items-center text-center">
        <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-red-700">
          <PhoneCall className="h-14 w-14 text-white" aria-hidden="true" />
        </div>

        <h1 className="mt-6 text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
          {t.emergencySpoken}
        </h1>
        <p className="mt-4 text-xl font-bold leading-relaxed text-red-100">
          {t.emergencySubtitle}
        </p>

        {dialed && (
          <p role="status" className="mt-4 rounded-2xl bg-red-950 px-5 py-3 text-lg font-bold text-white">
            108 Ambulance · Emergency Call Initiated
          </p>
        )}
      </div>

      <div className="mx-auto w-full max-w-lg space-y-4">
        <a
          href="tel:108"
          onClick={() => setDialed(true)}
          className="flex min-h-[80px] w-full items-center justify-center gap-4 rounded-2xl bg-white px-6 py-4 text-3xl font-extrabold text-red-900 shadow-xl transition-transform hover:bg-red-50 active:scale-[0.98]"
        >
          <PhoneCall className="h-9 w-9" aria-hidden="true" />
          <span>{t.call108Label}</span>
        </a>

        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[64px] w-full items-center justify-center rounded-2xl border-2 border-white/60 bg-transparent px-6 py-3 text-lg font-bold text-white hover:bg-red-800"
        >
          {t.backSafeLabel}
        </button>
      </div>
    </div>
  );
};
