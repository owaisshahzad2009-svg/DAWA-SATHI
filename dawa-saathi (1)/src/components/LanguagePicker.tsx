import React from 'react';
import { Volume2 } from 'lucide-react';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../i18n/translations';
import { SupportedLanguage } from '../types';

interface LanguagePickerProps {
  currentLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  onPlayGreeting: () => void;
  compact?: boolean;
}

const LANG_TILE_ACCENTS = [
  'border-teal-200 bg-teal-50/75 text-teal-950 hover:border-teal-400 hover:bg-teal-100/80',
  'border-amber-200 bg-amber-50/75 text-amber-950 hover:border-amber-400 hover:bg-amber-100/80',
  'border-indigo-200 bg-indigo-50/75 text-indigo-950 hover:border-indigo-400 hover:bg-indigo-100/80',
  'border-rose-200 bg-rose-50/75 text-rose-950 hover:border-rose-400 hover:bg-rose-100/80',
  'border-sky-200 bg-sky-50/75 text-sky-950 hover:border-sky-400 hover:bg-sky-100/80',
  'border-emerald-200 bg-emerald-50/75 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-100/80',
  'border-violet-200 bg-violet-50/75 text-violet-950 hover:border-violet-400 hover:bg-violet-100/80',
  'border-orange-200 bg-orange-50/75 text-orange-950 hover:border-orange-400 hover:bg-orange-100/80',
];

export const LanguagePicker: React.FC<LanguagePickerProps> = ({
  currentLanguage,
  onSelectLanguage,
  onPlayGreeting,
  compact = false,
}) => {
  const t = TRANSLATIONS[currentLanguage];

  return (
    <section
      aria-label="Language selection"
      className="card-surface rounded-3xl bg-gradient-to-br from-white via-[#F5FCFA] to-[#FFF9F2] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#111827] tracking-tight">
            {SUPPORTED_LANGUAGES.find((l) => l.code === currentLanguage)?.nativeName}
          </h2>
          {!compact && (
            <p className="mt-1 text-base sm:text-lg font-medium text-[#475569] leading-relaxed">
              {t.onboardingPrompt}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onPlayGreeting}
          className="inline-flex min-h-[60px] items-center gap-2.5 rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] px-5 py-3 text-base font-extrabold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <Volume2 className="h-6 w-6 shrink-0 text-[#0D9488]" aria-hidden="true" />
          <span>{t.replayVoice}</span>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SUPPORTED_LANGUAGES.map((lang, idx) => {
          const isSelected = lang.code === currentLanguage;
          const tintClass = LANG_TILE_ACCENTS[idx % LANG_TILE_ACCENTS.length];
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => onSelectLanguage(lang.code)}
              aria-pressed={isSelected}
              className={`flex min-h-[64px] flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center transition-all duration-150 active:scale-[0.98] ${
                isSelected
                  ? 'border-[#0F766E] bg-gradient-to-br from-[#0F766E] to-[#0D9488] text-white shadow-md shadow-teal-700/20'
                  : tintClass
              }`}
            >
              <span className="text-xl sm:text-2xl font-extrabold leading-tight">
                {lang.nativeName}
              </span>
              <span
                className={`mt-0.5 text-xs font-bold ${
                  isSelected ? 'text-teal-100' : 'opacity-75'
                }`}
              >
                {lang.englishName}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
