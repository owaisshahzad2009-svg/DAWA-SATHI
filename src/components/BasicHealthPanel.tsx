import React from 'react';
import { Droplet, HeartPulse, Stethoscope, Thermometer, UserRound, Volume2, Wind } from 'lucide-react';
import { BASIC_HEALTH_TOPICS, BasicHealthTopicId } from '../data/basicHealthTopics';
import { TRANSLATIONS } from '../i18n/translations';
import { SupportedLanguage } from '../types';

interface BasicHealthPanelProps {
  language: SupportedLanguage;
  onSelectTopic: (topicId: BasicHealthTopicId, spokenText: string, label: string) => void;
}

function TopicIcon({ id }: { id: BasicHealthTopicId }) {
  const boxClass =
    'flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E8EC] bg-white text-[#1F2937] transition-colors group-hover:border-[#CBD2D9] group-hover:text-[#235D52] shrink-0';

  switch (id) {
    case 'fever':
      return (
        <span className={boxClass}>
          <Thermometer className="h-5 w-5" aria-hidden="true" />
        </span>
      );
    case 'cold':
      return (
        <span className={boxClass}>
          <Wind className="h-5 w-5" aria-hidden="true" />
        </span>
      );
    case 'headache':
      return (
        <span className={boxClass}>
          <UserRound className="h-5 w-5" aria-hidden="true" />
        </span>
      );
    case 'stomach':
      return (
        <span className={boxClass}>
          <HeartPulse className="h-5 w-5" aria-hidden="true" />
        </span>
      );
    case 'low_sugar':
      return (
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE3E1] bg-[#EDF3F1] text-[#235D52] shrink-0">
          <Droplet className="h-5 w-5" aria-hidden="true" />
        </span>
      );
  }
}

export const BasicHealthPanel: React.FC<BasicHealthPanelProps> = ({
  language,
  onSelectTopic,
}) => {
  const t = TRANSLATIONS[language];

  return (
    <section
      aria-label={t.basicHealthTitle}
      className="rounded-3xl border border-[#E6E8EC] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03),0_8px_24px_-8px_rgba(16,24,40,0.05)]"
    >
      <div className="flex items-center gap-2 text-sm font-bold text-[#6B7280]">
        <Stethoscope className="h-4 w-4 text-[#235D52]" aria-hidden="true" />
        <span>{t.basicHealthTitle}</span>
      </div>

      <p className="mt-1.5 text-base font-bold text-[#111827]">
        {t.basicHealthHint}
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {BASIC_HEALTH_TOPICS.map((topic) => {
          const label = topic.labels[language] ?? topic.labels.en;
          const advice = topic.advice[language] ?? topic.advice.en;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectTopic(topic.id, advice, label)}
              className="group flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border border-[#E6E8EC] bg-[#F8F9FA] px-4 py-3 text-left transition-all duration-150 hover:border-[#235D52]/40 hover:bg-[#EDF3F1]/70 active:scale-[0.98]"
            >
              <span className="flex items-center gap-3 min-w-0">
                <TopicIcon id={topic.id} />
                <span className="text-lg font-extrabold text-[#111827] truncate">{label}</span>
              </span>
              <Volume2 className="h-5 w-5 text-[#6B7280] transition-colors group-hover:text-[#235D52] shrink-0" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </section>
  );
};
