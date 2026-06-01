import { useState } from 'react';
import SetupForm, { type Question } from './components/SetupForm';
import InterviewPage from './pages/InterviewPage';
import ReportPage from './pages/ReportPage';

// ─── View state ───────────────────────────────────────────────────────────────

type View = 'setup' | 'interview' | 'report';

interface InterviewState {
  sessionId: string;
  firstQuestion: Question;
  totalQuestions: number;
}

// ─── App ──────────────────────────────────────────────────────────────────────

/**
 * Top-level view router using React state (no external router needed).
 *
 * Flow: SetupForm → InterviewPage → ReportPage
 *
 * - SetupForm calls onSetupComplete with sessionId + firstQuestion
 * - InterviewPage calls onSessionEnd when the session finishes (normally or early)
 * - ReportPage is the terminal view; user can restart by refreshing
 */
function App() {
  const [view, setView] = useState<View>('setup');
  const [interviewState, setInterviewState] = useState<InterviewState | null>(null);
  const [reportSessionId, setReportSessionId] = useState<string | null>(null);

  // ── Handlers ────────────────────────────────────────────────────────────────

  function handleSetupComplete(sessionId: string, firstQuestion: Question) {
    // The server pre-generates 8–12 questions; we don't know the exact count from
    // the setup response, so we pass a reasonable default. InterviewPage tracks
    // progress via its own answer history length.
    setInterviewState({ sessionId, firstQuestion, totalQuestions: 10 });
    setView('interview');
  }

  function handleSessionEnd(sessionId: string) {
    setReportSessionId(sessionId);
    setView('report');
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  if (view === 'interview' && interviewState) {
    return (
      <InterviewPage
        sessionId={interviewState.sessionId}
        firstQuestion={interviewState.firstQuestion}
        totalQuestions={interviewState.totalQuestions}
        onSessionEnd={handleSessionEnd}
      />
    );
  }

  if (view === 'report' && reportSessionId) {
    return <ReportPage sessionId={reportSessionId} />;
  }

  // Default: setup view
  return <SetupForm onSetupComplete={handleSetupComplete} />;
}

export default App;
