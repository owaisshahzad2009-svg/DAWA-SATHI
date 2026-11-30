import React from 'react';
import { Droplet, HeartPulse, Stethoscope, Thermometer, UserRound, Volume2, Wind } from 'lucide-react';
import { BASIC_HEALTH_TOPICS, BasicHealthTopicId } from '../data/basicHealthTopics';
import { TRANSLATIONS } from '../i18n/translations';
import { SupportedLanguage } from '../types';

interface BasicHealthPanelProps {
  language: SupportedLanguage;
  onSelectTopic: (topicId: BasicHealthTopicId, spokenText: string, label: string) => void;
}

const TOPIC_STYLES: Record<
  BasicHealthTopicId,
  { card: string; iconBox: string; speaker: string }
> = {
  fever: {
    card: 'border-rose-200 bg-rose-50/85 hover:border-rose-400 hover:bg-rose-100/80',
    iconBox: 'border-rose-200 bg-rose-100 text-rose-700',
    speaker: 'text-rose-600 group-hover:text-rose-800',
  },
  cold: {
    card: 'border-sky-200 bg-sky-50/85 hover:border-sky-400 hover:bg-sky-100/80',
    iconBox: 'border-sky-200 bg-sky-100 text-sky-700',
    speaker: 'text-sky-600 group-hover:text-sky-800',
  },
  headache: {
    card: 'border-violet-200 bg-violet-50/85 hover:border-violet-400 hover:bg-violet-100/80',
    iconBox: 'border-violet-200 bg-violet-100 text-violet-700',
    speaker: 'text-violet-600 group-hover:text-violet-800',
  },
  stomach: {
    card: 'border-teal-200 bg-teal-50/85 hover:border-teal-400 hover:bg-teal-100/80',
    iconBox: 'border-teal-200 bg-teal-100 text-teal-700',
    speaker: 'text-teal-600 group-hover:text-teal-800',
  },
  low_sugar: {
    card: 'border-amber-200 bg-amber-50/85 hover:border-amber-400 hover:bg-amber-100/80',
    iconBox: 'border-amber-200 bg-amber-100 text-amber-700',
    speaker: 'text-amber-700 group-hover:text-amber-900',
  },
};

function TopicIcon({ id }: { id: BasicHealthTopicId }) {
  const boxClass = `flex h-10 w-10 items-center justify-center rounded-xl border transition-colors shrink-0 ${TOPIC_STYLES[id].iconBox}`;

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
        <span className={boxClass}>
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
      className="card-surface rounded-3xl bg-gradient-to-br from-white via-[#F9FAFF] to-[#FFFDF8] p-5 sm:p-6"
    >
      <div className="flex items-center gap-2 text-sm font-extrabold text-[#4F46E5]">
        <Stethoscope className="h-4 w-4 text-[#0D9488]" aria-hidden="true" />
        <span>{t.basicHealthTitle}</span>
      </div>

      <p className="mt-1.5 text-base font-bold text-[#111827]">
        {t.basicHealthHint}
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {BASIC_HEALTH_TOPICS.map((topic) => {
          const label = topic.labels[language] ?? topic.labels.en;
          const advice = topic.advice[language] ?? topic.advice.en;
          const styles = TOPIC_STYLES[topic.id];
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectTopic(topic.id, advice, label)}
              className={`group flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-150 active:scale-[0.98] ${styles.card}`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <TopicIcon id={topic.id} />
                <span className="text-lg font-extrabold text-[#111827] truncate">{label}</span>
              </span>
              <Volume2 className={`h-5 w-5 transition-colors shrink-0 ${styles.speaker}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </section>
  );
};
