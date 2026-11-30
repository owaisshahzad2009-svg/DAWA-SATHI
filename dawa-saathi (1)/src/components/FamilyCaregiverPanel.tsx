import React, { useMemo, useState } from 'react';
import { Bell, Check, History, Play, RefreshCw, Users, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { DoseLog, FamilyAlert, SupportedLanguage } from '../types';
import { TimingIcon } from './MedicineCard';

interface FamilyCaregiverPanelProps {
  language: SupportedLanguage;
  doseLogs: DoseLog[];
  familyAlerts: FamilyAlert[];
  onPlaySummary: (script: string) => void;
  onRefreshHistory?: () => Promise<void> | void;
}

export const FamilyCaregiverPanel: React.FC<FamilyCaregiverPanelProps> = ({
  language,
  doseLogs,
  familyAlerts,
  onPlaySummary,
  onRefreshHistory,
}) => {
  const t = TRANSLATIONS[language];
  const [historyFilter, setHistoryFilter] = useState<'all' | 'taken' | 'missed'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<number>(() => Date.now());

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

  const filteredHistory = useMemo(() => {
    const sorted = [...doseLogs].sort((a, b) => b.timestamp - a.timestamp);
    if (historyFilter === 'all') return sorted.slice(0, 12);
    return sorted.filter((item) => item.status === historyFilter).slice(0, 12);
  }, [doseLogs, historyFilter]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await onRefreshHistory?.();
      setLastRefreshedAt(Date.now());
    } finally {
      window.setTimeout(() => setIsRefreshing(false), 350);
    }
  };

  return (
    <section
      aria-label={t.familyCardTitle}
      className="card-surface rounded-3xl bg-gradient-to-br from-white via-[#F5F7FF] to-[#F0FDFA] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#4338CA]">
          <Users className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
          <span>{t.familyCardTitle}</span>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          aria-label="Refresh history"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-extrabold text-indigo-800 shadow-2xs transition-colors hover:bg-indigo-50 active:scale-[0.98]"
        >
          <RefreshCw
            className={`h-4 w-4 text-indigo-600 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="font-num">
            {new Date(lastRefreshedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </button>
      </div>

      <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight font-num">
        {summaryHeadline}
      </h2>

      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-indigo-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] via-[#0EA5E9] to-[#10B981] transition-all duration-300"
          style={{ width: `${Math.round((takenCount / Math.max(totalCount, 1)) * 100)}%` }}
        />
      </div>

      <button
        type="button"
        onClick={() => onPlaySummary(voiceScript)}
        className="mt-5 flex min-h-[64px] w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#4338CA] to-[#2563EB] px-5 py-3 text-lg font-extrabold text-white shadow-md shadow-indigo-600/20 transition-all duration-150 hover:from-[#3730A3] hover:to-[#1D4ED8] active:scale-[0.98]"
      >
        <Play className="h-5 w-5 fill-current" aria-hidden="true" />
        <span>{t.familyPlaySummary}</span>
      </button>

      {/* 7-day adherence grid */}
      <div className="mt-5 grid grid-cols-7 gap-1.5 border-t border-indigo-100/80 pt-4 text-center">
        {dayBuckets.map((b) => {
          const allTaken = b.total > 0 && b.taken === b.total;
          return (
            <div
              key={b.day}
              className={`rounded-xl border py-2 px-1 ${
                allTaken
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-amber-200 bg-amber-50/75 text-amber-950'
              }`}
            >
              <div className="text-xs font-bold opacity-80">{b.day}</div>
              <div className="mt-1 flex justify-center">
                {allTaken ? (
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <X className="h-4 w-4 text-amber-700" aria-hidden="true" />
                )}
              </div>
              <div className="font-num mt-0.5 text-xs font-extrabold">
                {b.taken}/{b.total || 0}
              </div>
            </div>
          );
        })}
      </div>

      {/* Refreshed Dose History Timeline */}
      <div className="mt-5 border-t border-indigo-100/80 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#111827]">
            <History className="h-4 w-4 text-[#0D9488]" aria-hidden="true" />
            <span>{t.navFamily}</span>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-indigo-100 bg-indigo-50/70 p-1">
            <button
              type="button"
              onClick={() => setHistoryFilter('all')}
              className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                historyFilter === 'all'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-indigo-900 hover:bg-white/70'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('taken')}
              className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                historyFilter === 'taken'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-emerald-900 hover:bg-white/70'
              }`}
            >
              {t.takenLabel}
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('missed')}
              className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                historyFilter === 'missed'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-rose-900 hover:bg-white/70'
              }`}
            >
              {t.missedLabel}
            </button>
          </div>
        </div>

        <div className="chat-scroll mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
          {filteredHistory.map((log) => {
            const isTaken = log.status === 'taken';
            return (
              <div
                key={log.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                  isTaken
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : 'border-rose-200 bg-rose-50/75 text-rose-950'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <TimingIcon timing={log.timing} className="h-5 w-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[#111827]">{log.medicineName}</p>
                    <p className="font-num text-xs font-semibold text-[#475569]">
                      {log.dayLabel} · {t.timingLabels[log.timing]} ·{' '}
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 text-xs font-extrabold ${
                    isTaken ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {isTaken ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <X className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isTaken ? t.takenLabel : t.missedLabel}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {familyAlerts.length > 0 && (
        <div className="mt-5 space-y-2 border-t border-indigo-100/80 pt-4">
          {familyAlerts.slice(0, 3).map((alert) => (
            <div
              key={alert.id}
              className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-950"
            >
              <Bell className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p>{alert.message}</p>
                <p className="mt-0.5 text-xs font-semibold text-amber-800/80">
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
