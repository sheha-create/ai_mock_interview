import { ChangeEvent, FormEvent, useState } from 'react';
import CountdownTimer from './CountdownTimer';
import type { Question } from './SetupForm';

interface QuestionCardProps {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  onSubmit: (answerText: string, submittedLate: boolean) => Promise<void>;
  isLoading: boolean;
}

const DIFFICULTY_CONFIG: Record<Question['difficulty'], { label: string; bg: string; color: string }> = {
  easy:   { label: 'Easy',   bg: 'rgba(34,197,94,0.12)',  color: '#4ade80' },
  medium: { label: 'Medium', bg: 'rgba(245,158,11,0.12)', color: '#fbbf24' },
  hard:   { label: 'Hard',   bg: 'rgba(239,68,68,0.12)',  color: '#f87171' },
};

const TYPE_LABELS: Record<Question['type'], string> = {
  technical:        'Technical',
  conceptual:       'Conceptual',
  behavioral:       'Behavioral',
  'scenario-based': 'Scenario',
};

export default function QuestionCard({
  question,
  questionNumber,
  totalQuestions,
  onSubmit,
  isLoading,
}: QuestionCardProps) {
  const [answerText, setAnswerText] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const diff = DIFFICULTY_CONFIG[question.difficulty];
  const isDisabled = submitted || isLoading;

  async function submitAnswer(text: string, late: boolean) {
    if (submitted) return;
    setSubmitted(true);
    await onSubmit(text, late);
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await submitAnswer(answerText, false);
  }

  async function handleTimerExpire() {
    await submitAnswer(answerText, true);
  }

  const progress = ((questionNumber - 1) / totalQuestions) * 100;

  return (
    <div
      className="w-full max-w-2xl rounded-3xl overflow-hidden animate-fade-in"
      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
    >
      {/* Progress bar */}
      <div className="h-0.5 w-full" style={{ background: 'rgba(255,255,255,0.06)' }}>
        <div
          className="h-full transition-all duration-700"
          style={{
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
          }}
        />
      </div>

      <div className="p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-lg"
              style={{ background: 'rgba(99,102,241,0.15)', color: '#a5b4fc' }}
            >
              {questionNumber} / {totalQuestions}
            </span>
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-lg"
              style={{ background: diff.bg, color: diff.color }}
            >
              {diff.label}
            </span>
            <span
              className="text-xs font-medium px-2.5 py-1 rounded-lg"
              style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.45)' }}
            >
              {TYPE_LABELS[question.type]}
            </span>
          </div>
          <CountdownTimer
            totalSeconds={question.timeLimitSeconds}
            onExpire={handleTimerExpire}
          />
        </div>

        {/* Domain tag */}
        <p className="text-xs font-medium mb-3" style={{ color: '#818cf8' }}>
          {question.domain}
        </p>

        {/* Question text */}
        <p className="text-base font-medium leading-relaxed mb-6" style={{ color: '#e2e8f0' }}>
          {question.text}
        </p>

        {/* Answer form */}
        <form onSubmit={handleFormSubmit}>
          <label
            htmlFor="answer-input"
            className="block text-xs font-semibold mb-2"
            style={{ color: 'rgba(255,255,255,0.4)' }}
          >
            YOUR ANSWER
          </label>
          <textarea
            id="answer-input"
            value={answerText}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setAnswerText(e.target.value)}
            disabled={isDisabled}
            rows={6}
            placeholder="Type your answer here…"
            className="input-field resize-none"
            style={{
              opacity: isDisabled ? 0.5 : 1,
              cursor: isDisabled ? 'not-allowed' : 'text',
            }}
          />

          <div className="mt-4 flex items-center gap-3">
            <button
              type="submit"
              disabled={isDisabled}
              className="btn-primary px-6 py-2.5"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                  </svg>
                  Evaluating…
                </>
              ) : submitted ? (
                <>
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  Submitted
                </>
              ) : (
                <>
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 9l3 3m0 0l-3 3m3-3H8m13 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Submit Answer
                </>
              )}
            </button>

            {submitted && isLoading && (
              <span className="text-xs" style={{ color: 'rgba(255,255,255,0.35)' }} aria-live="polite">
                AI is scoring your answer…
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
