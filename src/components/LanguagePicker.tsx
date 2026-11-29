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
      className="rounded-3xl border border-[#E6E8EC] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03),0_8px_24px_-8px_rgba(16,24,40,0.05)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#111827] tracking-tight">
            {SUPPORTED_LANGUAGES.find((l) => l.code === currentLanguage)?.nativeName}
          </h2>
          {!compact && (
            <p className="mt-1 text-base sm:text-lg font-medium text-[#4B5563] leading-relaxed">
              {t.onboardingPrompt}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onPlayGreeting}
          className="inline-flex min-h-[60px] items-center gap-2.5 rounded-2xl border border-[#E2E6EA] bg-[#F5F7F8] px-5 py-3 text-base font-bold text-[#1F2937] transition-colors hover:border-[#235D52]/40 hover:bg-[#EDF3F1] hover:text-[#235D52] active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <Volume2 className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{t.replayVoice}</span>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isSelected = lang.code === currentLanguage;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => onSelectLanguage(lang.code)}
              aria-pressed={isSelected}
              className={`flex min-h-[64px] flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center transition-all duration-150 active:scale-[0.98] ${
                isSelected
                  ? 'border-[#1E4F46] bg-[#235D52] text-white shadow-xs'
                  : 'border-[#E6E8EC] bg-[#F8F9FA] text-[#111827] hover:border-[#235D52]/40 hover:bg-[#EDF3F1]/70'
              }`}
            >
              <span className="text-xl sm:text-2xl font-extrabold leading-tight">
                {lang.nativeName}
              </span>
              <span
                className={`mt-0.5 text-xs font-semibold ${
                  isSelected ? 'text-[#D1DFDC]' : 'text-[#6B7280]'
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
