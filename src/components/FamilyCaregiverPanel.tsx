import React from 'react';
import { Bell, Check, Play, Users, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { DoseLog, FamilyAlert, SupportedLanguage } from '../types';

interface FamilyCaregiverPanelProps {
  language: SupportedLanguage;
  doseLogs: DoseLog[];
  familyAlerts: FamilyAlert[];
  onPlaySummary: (script: string) => void;
}

export const FamilyCaregiverPanel: React.FC<FamilyCaregiverPanelProps> = ({
  language,
  doseLogs,
  familyAlerts,
  onPlaySummary,
}) => {
  const t = TRANSLATIONS[language];
  const recentLogs = doseLogs.slice(-21);
  const totalCount = recentLogs.length || 21;
  const takenCount = recentLogs.filter((l) => l.status === 'taken').length;

  // Find most frequently missed medicine for the 20-second voice summary
  const missedCounts: Record<string, number> = {};
  for (const log of recentLogs) {
    if (log.status === 'missed') {
      missedCounts[log.medicineName] = (missedCounts[log.medicineName] ?? 0) + 1;
    }
  }
  const mostMissedMed =
    Object.entries(missedCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Metformin 500 mg';

  const summaryHeadline = t.familyWeeklySummaryText(takenCount, totalCount);
  const voiceScript = t.familyVoiceSummaryScript(takenCount, totalCount, mostMissedMed);

  // Group by dayLabel (up to 7 days)
  const dayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dayBuckets = dayOrder.map((day) => {
    const items = doseLogs.filter((l) => l.dayLabel === day);
    const taken = items.filter((l) => l.status === 'taken').length;
    return { day, taken, total: items.length };
  });

  return (
    <section
      aria-label={t.familyCardTitle}
      className="rounded-3xl border border-[#E6E8EC] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03),0_8px_24px_-8px_rgba(16,24,40,0.05)]"
    >
      <div className="flex items-center gap-2 text-sm font-bold text-[#6B7280]">
        <Users className="h-4 w-4 text-[#235D52]" aria-hidden="true" />
        <span>{t.familyCardTitle}</span>
      </div>

      <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight font-num">
        {summaryHeadline}
      </h2>

      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#ECEEF2]">
        <div
          className="h-full rounded-full bg-[#235D52] transition-all duration-300"
          style={{ width: `${Math.round((takenCount / Math.max(totalCount, 1)) * 100)}%` }}
        />
      </div>

      <button
        type="button"
        onClick={() => onPlaySummary(voiceScript)}
        className="mt-5 flex min-h-[64px] w-full items-center justify-center gap-3 rounded-2xl bg-[#235D52] px-5 py-3 text-lg font-extrabold text-white shadow-xs transition-all duration-150 hover:bg-[#1C4B42] active:scale-[0.98]"
      >
        <Play className="h-5 w-5 fill-current" aria-hidden="true" />
        <span>{t.familyPlaySummary}</span>
      </button>

      {/* 7-day adherence grid */}
      <div className="mt-5 grid grid-cols-7 gap-1.5 border-t border-[#EEF0F3] pt-4 text-center">
        {dayBuckets.map((b) => {
          const allTaken = b.total > 0 && b.taken === b.total;
          return (
            <div
              key={b.day}
              className={`rounded-xl border py-2 px-1 ${
                allTaken
                  ? 'border-[#D1DFDC] bg-[#EDF3F1] text-[#173D36]'
                  : 'border-[#E6E8EC] bg-[#F8F9FA] text-[#374151]'
              }`}
            >
              <div className="text-xs font-bold text-[#4B5563]">{b.day}</div>
              <div className="mt-1 flex justify-center">
                {allTaken ? (
                  <Check className="h-4 w-4 text-[#235D52]" aria-hidden="true" />
                ) : (
                  <X className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                )}
              </div>
              <div className="font-num mt-0.5 text-xs font-extrabold">
                {b.taken}/{b.total || 0}
              </div>
            </div>
          );
        })}
      </div>

      {familyAlerts.length > 0 && (
        <div className="mt-5 space-y-2 border-t border-[#EEF0F3] pt-4">
          {familyAlerts.slice(0, 3).map((alert) => (
            <div
              key={alert.id}
              className="flex items-start gap-2.5 rounded-2xl border border-[#D8DDE3] bg-[#F8F9FA] p-3 text-sm font-bold text-[#1F2937]"
            >
              <Bell className="mt-0.5 h-5 w-5 shrink-0 text-[#4B5563]" aria-hidden="true" />
              <div>
                <p>{alert.message}</p>
                <p className="mt-0.5 text-xs font-semibold text-[#6B7280]">
                  {new Date(alert.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
