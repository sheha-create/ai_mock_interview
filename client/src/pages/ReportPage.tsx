import { useEffect, useState } from 'react';

interface FinalReport {
  readinessScore: number;
  categoryLabel: 'Strong' | 'Average' | 'Needs Improvement';
  skillBreakdown: Array<{ domain: string; averageScore: number }>;
  strengths: Array<{ area: string; example: string }>;
  weaknesses: Array<{ area: string; example: string }>;
  improvementSuggestions: Array<{ area: string; suggestion: string }>;
  hiringVerdict: 'Ready' | 'Borderline' | 'Not Ready';
  earlyTermination: boolean;
}

interface ReportPageProps {
  sessionId: string;
}

const CATEGORY_CONFIG = {
  Strong:              { color: '#4ade80', bg: 'rgba(34,197,94,0.12)',  border: 'rgba(34,197,94,0.25)'  },
  Average:             { color: '#fbbf24', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.25)' },
  'Needs Improvement': { color: '#f87171', bg: 'rgba(239,68,68,0.12)',  border: 'rgba(239,68,68,0.25)'  },
};

const VERDICT_CONFIG = {
  Ready:       { color: '#4ade80', bg: 'rgba(34,197,94,0.10)',  border: 'rgba(34,197,94,0.2)',  icon: '✓' },
  Borderline:  { color: '#fbbf24', bg: 'rgba(245,158,11,0.10)', border: 'rgba(245,158,11,0.2)', icon: '~' },
  'Not Ready': { color: '#f87171', bg: 'rgba(239,68,68,0.10)',  border: 'rgba(239,68,68,0.2)',  icon: '✗' },
};

function ScoreRing({ score, color }: { score: number; color: string }) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(Math.max(score, 0), 100);
  const offset = circ - (pct / 100) * circ;
  return (
    <svg width="136" height="136" viewBox="0 0 136 136" aria-hidden="true">
      <circle cx="68" cy="68" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
      <circle
        cx="68" cy="68" r={r} fill="none"
        stroke={color} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={offset}
        transform="rotate(-90 68 68)"
        style={{ transition: 'stroke-dashoffset 1s ease' }}
      />
    </svg>
  );
}

function SkillBar({ score }: { score: number }) {
  const pct = Math.min(Math.max((score / 10) * 100, 0), 100);
  const color = pct >= 70 ? '#4ade80' : pct >= 50 ? '#fbbf24' : '#f87171';
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-1.5 rounded-full" style={{ background: 'rgba(255,255,255,0.06)' }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span className="w-8 text-right text-xs font-semibold tabular-nums" style={{ color: 'rgba(255,255,255,0.5)' }}>
        {score.toFixed(1)}
      </span>
    </div>
  );
}

export default function ReportPage({ sessionId }: ReportPageProps) {
  const [report, setReport] = useState<FinalReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function fetchReport() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/session/${sessionId}/report`);
        if (!res.ok) {
          let msg = `Failed to load report (HTTP ${res.status}).`;
          try { const b = (await res.json()) as { error?: string }; if (b.error) msg = b.error; } catch { /* ignore */ }
          if (!cancelled) setError(msg);
          return;
        }
        const data = (await res.json()) as FinalReport;
        if (!cancelled) setReport(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unexpected error loading report.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void fetchReport();
    return () => { cancelled = true; };
  }, [sessionId]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#0f0f1a' }}>
        <div className="text-center animate-fade-in">
          <div className="relative w-16 h-16 mx-auto mb-5">
            <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20 animate-ping" />
            <div className="absolute inset-0 flex items-center justify-center">
              <svg className="animate-spin w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
            </div>
          </div>
          <p className="text-sm font-medium text-white">Generating your report…</p>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.3)' }}>This may take a moment</p>
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#0f0f1a' }}>
        <div
          className="w-full max-w-md rounded-3xl p-8 text-center animate-fade-in"
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.12)' }}>
            <svg className="w-7 h-7 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-white mb-2">Could Not Load Report</h2>
          <p className="text-sm mb-6" style={{ color: 'rgba(255,255,255,0.4)' }}>{error ?? 'Please try again.'}</p>
          <button onClick={() => window.location.reload()} className="btn-primary w-full py-3">Retry</button>
        </div>
      </div>
    );
  }

  const cat = CATEGORY_CONFIG[report.categoryLabel];
  const verd = VERDICT_CONFIG[report.hiringVerdict];
  const suggestionMap = new Map(report.improvementSuggestions.map((s) => [s.area, s.suggestion]));

  return (
    <div className="min-h-screen" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.08) 0%, #0f0f1a 60%)' }}>
      {/* Nav */}
      <div className="flex items-center justify-between px-6 py-4 max-w-3xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="font-bold text-white text-sm">InterviewAI</span>
        </div>
        <span className="text-xs" style={{ color: 'rgba(255,255,255,0.25)' }}>Interview Report</span>
      </div>

      <div className="max-w-3xl mx-auto px-4 pb-16 space-y-4">

        {/* Early termination banner */}
        {report.earlyTermination && (
          <div
            className="rounded-2xl px-5 py-4 flex items-start gap-3 animate-fade-in"
            style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}
            role="alert"
          >
            <svg className="w-5 h-5 mt-0.5 shrink-0" style={{ color: '#fbbf24' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
            <div>
              <p className="text-sm font-semibold" style={{ color: '#fbbf24' }}>Session ended early</p>
              <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>
                This report is based on questions answered before early termination.
              </p>
            </div>
          </div>
        )}

        {/* Score hero card */}
        <div
          className="rounded-3xl p-8 animate-fade-in"
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          <h1 className="text-center text-sm font-semibold mb-6" style={{ color: 'rgba(255,255,255,0.35)', letterSpacing: '0.1em' }}>
            INTERVIEW READINESS REPORT
          </h1>

          <div className="flex flex-col items-center mb-6">
            <div className="relative">
              <ScoreRing score={report.readinessScore} color={cat.color} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  className="text-4xl font-extrabold leading-none"
                  style={{ color: cat.color }}
                  aria-label={`Readiness score: ${Math.round(report.readinessScore)} out of 100`}
                >
                  {Math.round(report.readinessScore)}
                </span>
                <span className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.3)' }}>/ 100</span>
              </div>
            </div>
            <span
              className="mt-3 px-4 py-1.5 rounded-full text-sm font-semibold"
              style={{ background: cat.bg, color: cat.color, border: `1px solid ${cat.border}` }}
            >
              {report.categoryLabel}
            </span>
          </div>

          {/* Hiring verdict */}
          <div
            className="rounded-2xl px-5 py-4 flex items-center gap-4"
            style={{ background: verd.bg, border: `1px solid ${verd.border}` }}
            role="status"
          >
            <span className="text-2xl font-bold" style={{ color: verd.color }} aria-hidden="true">
              {verd.icon}
            </span>
            <div>
              <p className="text-xs font-semibold" style={{ color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em' }}>
                HIRING VERDICT
              </p>
              <p className="text-base font-bold mt-0.5" style={{ color: verd.color }}>
                {report.hiringVerdict}
              </p>
            </div>
          </div>
        </div>

        {/* Skill breakdown */}
        {report.skillBreakdown.length > 0 && (
          <div
            className="rounded-3xl p-6 animate-fade-in"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <h2 className="text-sm font-semibold mb-5" style={{ color: 'rgba(255,255,255,0.5)', letterSpacing: '0.08em' }}>
              SKILL BREAKDOWN
            </h2>
            <div className="space-y-4">
              {report.skillBreakdown.map((item) => (
                <div key={item.domain}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-medium text-white">{item.domain}</span>
                  </div>
                  <SkillBar score={item.averageScore} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Strengths */}
        {report.strengths.length > 0 && (
          <div
            className="rounded-3xl p-6 animate-fade-in"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: 'rgba(255,255,255,0.5)', letterSpacing: '0.08em' }}>
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs" style={{ background: 'rgba(34,197,94,0.15)', color: '#4ade80' }}>✓</span>
              STRENGTHS
            </h2>
            <ul className="space-y-3">
              {report.strengths.map((s, i) => (
                <li
                  key={i}
                  className="rounded-2xl px-4 py-3"
                  style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.12)' }}
                >
                  <p className="text-sm font-semibold mb-1" style={{ color: '#4ade80' }}>{s.area}</p>
                  <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.55)' }}>{s.example}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Weaknesses + suggestions */}
        {report.weaknesses.length > 0 && (
          <div
            className="rounded-3xl p-6 animate-fade-in"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: 'rgba(255,255,255,0.5)', letterSpacing: '0.08em' }}>
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs" style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>✗</span>
              AREAS FOR IMPROVEMENT
            </h2>
            <ul className="space-y-4">
              {report.weaknesses.map((w, i) => {
                const suggestion = suggestionMap.get(w.area);
                return (
                  <li key={i} className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(239,68,68,0.15)' }}>
                    <div className="px-4 py-3" style={{ background: 'rgba(239,68,68,0.06)' }}>
                      <p className="text-sm font-semibold mb-1" style={{ color: '#f87171' }}>{w.area}</p>
                      <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.5)' }}>{w.example}</p>
                    </div>
                    {suggestion && (
                      <div className="px-4 py-3" style={{ background: 'rgba(99,102,241,0.06)', borderTop: '1px solid rgba(99,102,241,0.12)' }}>
                        <p className="text-xs font-semibold mb-1" style={{ color: '#818cf8', letterSpacing: '0.06em' }}>HOW TO IMPROVE</p>
                        <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.55)' }}>{suggestion}</p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-xs pb-4" style={{ color: 'rgba(255,255,255,0.15)' }}>
          Session {sessionId.slice(0, 8)}…
        </p>
      </div>
    </div>
  );
}
