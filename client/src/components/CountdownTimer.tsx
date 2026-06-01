import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface CountdownTimerProps {
  totalSeconds: number;
  onExpire: () => void;
}

export default function CountdownTimer({ totalSeconds, onExpire }: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(totalSeconds);
  const onExpireRef = useRef(onExpire);
  const lastAnnouncedRef = useRef<number>(-1);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => { onExpireRef.current = onExpire; }, [onExpire]);
  useEffect(() => { setRemaining(totalSeconds); }, [totalSeconds]);

  useEffect(() => {
    const thresholds = [60, 45, 20];
    if (thresholds.includes(remaining) && lastAnnouncedRef.current !== remaining) {
      lastAnnouncedRef.current = remaining;
      setAnnouncement(`${remaining} seconds remaining`);
    }
  }, [remaining]);

  useEffect(() => {
    if (remaining <= 0) { onExpireRef.current(); return; }
    const id = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) { clearInterval(id); onExpireRef.current(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalSeconds]);

  const reducedMotion = useReducedMotion();
  const isUrgent = remaining <= 20;
  const isWarning = remaining <= 45 && !isUrgent;
  const pct = totalSeconds > 0 ? (remaining / totalSeconds) * 100 : 0;
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const strokeColor = isUrgent ? '#ef4444' : isWarning ? '#f59e0b' : '#6366f1';
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timeStr = mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;
  const bgColor = isUrgent ? 'rgba(239,68,68,0.12)' : isWarning ? 'rgba(245,158,11,0.10)' : 'rgba(99,102,241,0.10)';
  const borderColor = isUrgent ? 'rgba(239,68,68,0.30)' : isWarning ? 'rgba(245,158,11,0.25)' : 'rgba(99,102,241,0.25)';
  const textColor = isUrgent ? '#f87171' : isWarning ? '#fbbf24' : '#a5b4fc';

  return (
    <div
      role="timer"
      aria-live="polite"
      aria-label={`${remaining} seconds remaining`}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all duration-300${isUrgent && !reducedMotion ? ' animate-pulse' : ''}`}
      style={{ background: bgColor, border: `1px solid ${borderColor}` }}
    >
      <svg width="28" height="28" viewBox="0 0 56 56" className="-rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
        <circle
          cx="28" cy="28" r={r} fill="none"
          stroke={strokeColor} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s ease' }}
        />
      </svg>
      <span className="text-sm font-bold tabular-nums" style={{ color: textColor }}>
        {timeStr}
      </span>
      <span
        className="sr-only"
        aria-live="assertive"
        aria-atomic="true"
      >
        {announcement}
      </span>
    </div>
  );
}
