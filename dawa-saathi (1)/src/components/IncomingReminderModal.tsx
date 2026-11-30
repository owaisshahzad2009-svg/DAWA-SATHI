import React, { useEffect, useRef, useState } from 'react';
import { BellRing, Check, FastForward, Mic, PhoneMissed, Volume2, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { ReminderRingtone } from '../services/voiceEngine';
import { Medicine, SupportedLanguage } from '../types';

interface IncomingReminderModalProps {
  medicine: Medicine;
  language: SupportedLanguage;
  isListening: boolean;
  onSpeak: (text: string) => void;
  onStartVoiceAnswer: () => void;
  onAnswerTaken: () => void;
  onAnswerMissed: () => void;
  onEscalateFamily: (medicine: Medicine) => void;
  onDismiss: () => void;
}

export const IncomingReminderModal: React.FC<IncomingReminderModalProps> = ({
  medicine,
  language,
  isListening,
  onSpeak,
  onStartVoiceAnswer,
  onAnswerTaken,
  onAnswerMissed,
  onEscalateFamily,
  onDismiss,
}) => {
  const t = TRANSLATIONS[language];
  const [ringCount, setRingCount] = useState<1 | 2>(1);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [familyNotified, setFamilyNotified] = useState(false);
  const ringtoneRef = useRef<ReminderRingtone | null>(null);
  const escalatedRef = useRef(false);

  const greeting = t.reminderCallGreeting(medicine.name);

  useEffect(() => {
    const ringtone = new ReminderRingtone();
    ringtoneRef.current = ringtone;
    ringtone.start();
    onSpeak(greeting);

    return () => {
      ringtone.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medicine.id]);

  useEffect(() => {
    if (familyNotified) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        if (ringCount === 1) {
          setRingCount(2);
          onSpeak(greeting);
          return 60;
        }

        if (!escalatedRef.current) {
          escalatedRef.current = true;
          ringtoneRef.current?.stop();
          setFamilyNotified(true);
          onEscalateFamily(medicine);
        }
        return 0;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [ringCount, familyNotified, greeting, medicine, onEscalateFamily, onSpeak]);

  const handleFastForward = () => {
    if (ringCount === 1) {
      setRingCount(2);
      setSecondsLeft(60);
      onSpeak(greeting);
    } else if (!escalatedRef.current) {
      escalatedRef.current = true;
      ringtoneRef.current?.stop();
      setSecondsLeft(0);
      setFamilyNotified(true);
      onEscalateFamily(medicine);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={greeting}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-b from-[#0F172A] via-[#122D38] to-[#0E3F3A] p-6 text-white sm:p-10"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-amber-300">
          <BellRing className="h-6 w-6 animate-bounce" aria-hidden="true" />
          <span className="text-base font-extrabold">{t.reminderRingLabel(ringCount)}</span>
        </div>

        <span className="font-num text-2xl font-extrabold text-teal-200">
          {familyNotified ? '0s' : `${secondsLeft}s`}
        </span>
      </div>

      <div className="mx-auto my-auto flex w-full max-w-lg flex-col items-center text-center">
        <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-teal-300 bg-gradient-to-br from-teal-500/30 to-indigo-500/30">
          {!familyNotified && (
            <span className="animate-mic-ripple absolute inset-0 rounded-full border-2 border-amber-300" />
          )}
          <BellRing className="h-14 w-14 text-amber-200" aria-hidden="true" />
        </div>

        <h2 className="mt-6 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
          {medicine.name}
        </h2>
        <p className="mt-3 text-xl sm:text-2xl font-bold leading-relaxed text-teal-100">
          {greeting}
        </p>

        {familyNotified && (
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-amber-300/40 bg-amber-500/20 p-4 text-left text-lg font-bold text-amber-100">
            <PhoneMissed className="h-7 w-7 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{t.familyNotifiedNotice(medicine.name)}</span>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onSpeak(greeting)}
            className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl border border-sky-300/40 bg-sky-500/20 px-5 py-2.5 text-base font-extrabold text-sky-100 hover:bg-sky-500/30"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            <span>{t.replayVoice}</span>
          </button>

          <button
            type="button"
            onClick={onStartVoiceAnswer}
            className={`inline-flex min-h-[56px] items-center gap-2 rounded-2xl border px-5 py-2.5 text-base font-extrabold transition-colors ${
              isListening
                ? 'border-orange-300 bg-orange-500 text-white'
                : 'border-teal-300/40 bg-teal-500/20 text-teal-100 hover:bg-teal-500/30'
            }`}
          >
            <Mic className="h-5 w-5" aria-hidden="true" />
            <span>{isListening ? t.listeningText : t.speakLabel}</span>
          </button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-lg space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              ringtoneRef.current?.stop();
              onAnswerTaken();
            }}
            className="flex min-h-[72px] items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-4 text-2xl font-extrabold text-white shadow-lg shadow-emerald-600/25 transition-all hover:from-emerald-600 hover:to-teal-600 active:scale-[0.98]"
          >
            <Check className="h-8 w-8" aria-hidden="true" />
            <span>{t.takenLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              ringtoneRef.current?.stop();
              onAnswerMissed();
            }}
            className="flex min-h-[72px] items-center justify-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-4 text-2xl font-extrabold text-rose-900 transition-colors hover:bg-rose-100 active:scale-[0.98]"
          >
            <X className="h-8 w-8" aria-hidden="true" />
            <span>{t.missedLabel}</span>
          </button>
        </div>

        <div className="flex items-center justify-between pt-1 text-sm font-bold text-[#94A3B8]">
          {!familyNotified ? (
            <button
              type="button"
              onClick={handleFastForward}
              className="inline-flex min-h-[44px] items-center gap-1.5 underline underline-offset-4 hover:text-white"
            >
              <FastForward className="h-4 w-4" aria-hidden="true" />
              <span>{ringCount === 1 ? 'Fast-forward to 2nd ring (60s)' : 'Fast-forward to Family Alert (60s)'}</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => {
              ringtoneRef.current?.stop();
              onDismiss();
            }}
            className="inline-flex min-h-[44px] items-center px-3 text-[#CBD5E1] hover:text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
