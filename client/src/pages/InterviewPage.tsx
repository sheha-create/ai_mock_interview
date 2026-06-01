import { useCallback, useState } from 'react';
import QuestionCard from '../components/QuestionCard';
import type { Question } from '../components/SetupForm';

interface AnswerRecord {
  questionId: string;
  answerText: string;
  submittedLate: boolean;
}

interface AnswerResponse {
  score: {
    accuracy: number;
    clarity: number;
    depth: number;
    relevance: number;
    timeEfficiency: number;
    rawTotal: number;
    penaltyApplied: boolean;
    finalScore: number;
  };
  nextQuestion?: Question;
  sessionEnded?: boolean;
  earlyTermination?: boolean;
}

interface InterviewPageProps {
  sessionId: string;
  firstQuestion: Question;
  totalQuestions: number;
  onSessionEnd: (sessionId: string) => void;
}

export default function InterviewPage({
  sessionId,
  firstQuestion,
  totalQuestions,
  onSessionEnd,
}: InterviewPageProps) {
  const [currentQuestion, setCurrentQuestion] = useState<Question>(firstQuestion);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [answerHistory, setAnswerHistory] = useState<AnswerRecord[]>([]);
  const [earlyTermination, setEarlyTermination] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const handleAnswerSubmit = useCallback(
    async (answerText: string, submittedLate: boolean) => {
      setIsLoading(true);
      setApiError(null);

      setAnswerHistory((prev) => [
        ...prev,
        { questionId: currentQuestion.id, answerText, submittedLate },
      ]);

      try {
        const response = await fetch(`/api/session/${sessionId}/answer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answerText, submittedLate }),
        });

        if (!response.ok) {
          let message = `Failed to submit answer (HTTP ${response.status}).`;
          try {
            const body = (await response.json()) as { error?: string };
            if (body.error) message = body.error;
          } catch { /* ignore */ }
          setApiError(message);
          return;
        }

        const data = (await response.json()) as AnswerResponse;

        if (data.sessionEnded) {
          if (data.earlyTermination) {
            setEarlyTermination(true);
          } else {
            onSessionEnd(sessionId);
          }
        } else if (data.nextQuestion) {
          setCurrentQuestion(data.nextQuestion);
          setQuestionNumber((prev) => prev + 1);
        }
      } catch (err) {
        setApiError(err instanceof Error ? err.message : 'An unexpected error occurred.');
      } finally {
        setIsLoading(false);
      }
    },
    [currentQuestion.id, sessionId, onSessionEnd],
  );

  // Early termination screen
  if (earlyTermination) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(239,68,68,0.1) 0%, #0f0f1a 60%)' }}
      >
        <div
          className="w-full max-w-md rounded-3xl p-8 text-center animate-fade-in"
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          <div
            className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center"
            style={{ background: 'rgba(245,158,11,0.15)' }}
          >
            <svg className="w-8 h-8" style={{ color: '#fbbf24' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Session Ended Early</h2>
          <p className="text-sm mb-6" style={{ color: 'rgba(255,255,255,0.45)', lineHeight: '1.6' }}>
            Your session ended due to consistently low scores on recent questions.
            A detailed report with improvement suggestions has been generated for you.
          </p>
          <button onClick={() => onSessionEnd(sessionId)} className="btn-primary w-full py-3">
            View My Report
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.1) 0%, #0f0f1a 60%)' }}
    >
      {/* Top nav */}
      <div
        className="flex items-center justify-between px-6 py-4"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="font-bold text-white text-sm">InterviewAI</span>
        </div>
        <div className="flex items-center gap-2 text-xs" style={{ color: 'rgba(255,255,255,0.35)' }}>
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ background: '#4ade80' }}
          />
          Session in progress
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 gap-4">
        {apiError && (
          <div
            className="w-full max-w-2xl rounded-xl px-4 py-3 text-sm flex items-center gap-2 animate-fade-in"
            role="alert"
            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: '#fca5a5' }}
          >
            <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            {apiError}
          </div>
        )}

        <QuestionCard
          key={currentQuestion.id}
          question={currentQuestion}
          questionNumber={questionNumber}
          totalQuestions={totalQuestions}
          onSubmit={handleAnswerSubmit}
          isLoading={isLoading}
        />

        <p className="text-xs" style={{ color: 'rgba(255,255,255,0.2)' }}>
          {answerHistory.length} of {totalQuestions} answered
        </p>
      </div>
    </div>
  );
}
