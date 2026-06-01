import { Router, Request, Response } from 'express';
import { get, update } from '../sessionStore';
import { evaluateAnswer } from '../answerEvaluator';
import { checkEarlyTermination } from '../interviewEngine';
import { nextDifficulty } from '../difficultyStateMachine';
import { generateReport } from '../reportGenerator';
import { ClaudeError } from '../claudeClient';
import type { AnswerRecord } from '../types';

export const sessionRouter = Router();

// ─── POST /api/session/:id/answer ─────────────────────────────────────────────

/**
 * Submit an answer for the current question in the session.
 *
 * Body: { answerText: string, submittedLate: boolean }
 *
 * Responses:
 *   200 — { score, nextQuestion }                          (session continues)
 *   200 — { score, sessionEnded: true }                   (last question answered normally)
 *   200 — { score, sessionEnded: true, earlyTermination: true } (early termination)
 *   404 — session not found
 *   409 — session is not active (completed or terminated_early)
 *   400 — missing or invalid body fields
 *   502 — Claude API error
 *
 * Requirements: 4.1, 4.2, 4.3, 5.1, 5.5, 6.1, 6.2, 8.1
 */
sessionRouter.post('/:id/answer', async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  // ── 1. Validate session exists ───────────────────────────────────────────
  const session = get(id);
  if (!session) {
    res.status(404).json({ error: `Session not found: ${id}` });
    return;
  }

  // ── 2. Validate session is active ────────────────────────────────────────
  if (session.status !== 'active') {
    res.status(409).json({
      error: `Session is already ${session.status}. No further answers can be submitted.`,
    });
    return;
  }

  // ── 3. Validate request body ─────────────────────────────────────────────
  const { answerText, submittedLate } = req.body ?? {};

  if (typeof answerText !== 'string') {
    res.status(400).json({ error: '"answerText" must be a string' });
    return;
  }

  if (typeof submittedLate !== 'boolean') {
    res.status(400).json({ error: '"submittedLate" must be a boolean' });
    return;
  }

  // ── 4. Identify the current question ─────────────────────────────────────
  const currentQuestion = session.questions[session.currentQuestionIndex];
  if (!currentQuestion) {
    // Defensive: should not happen if session is active
    res.status(409).json({ error: 'No current question available in session' });
    return;
  }

  try {
    // ── 5. Evaluate the answer via Claude ──────────────────────────────────
    const scoreBreakdown = await evaluateAnswer(currentQuestion, answerText, submittedLate);

    // ── 6. Build the answer record and append to session ──────────────────
    const answerRecord: AnswerRecord = {
      questionId: currentQuestion.id,
      answerText,
      submittedLate,
      scoreBreakdown,
    };

    const updatedAnswers = [...session.answers, answerRecord];

    // ── 7. Check for early termination ────────────────────────────────────
    const shouldTerminate = checkEarlyTermination(updatedAnswers);

    if (shouldTerminate) {
      // Terminate early — persist and respond
      update(id, {
        answers: updatedAnswers,
        currentQuestionIndex: session.currentQuestionIndex + 1,
        status: 'terminated_early',
      });

      res.status(200).json({
        score: scoreBreakdown,
        sessionEnded: true,
        earlyTermination: true,
      });
      return;
    }

    // ── 8. Determine next difficulty ──────────────────────────────────────
    const newDifficulty = nextDifficulty(session.currentDifficulty, scoreBreakdown.finalScore);

    // ── 9. Advance question index ─────────────────────────────────────────
    const nextIndex = session.currentQuestionIndex + 1;
    const isLastQuestion = nextIndex >= session.questions.length;

    if (isLastQuestion) {
      // Session completed normally
      update(id, {
        answers: updatedAnswers,
        currentQuestionIndex: nextIndex,
        currentDifficulty: newDifficulty,
        status: 'completed',
      });

      res.status(200).json({
        score: scoreBreakdown,
        sessionEnded: true,
      });
      return;
    }

    // ── 10. Session continues — return next question ──────────────────────
    const nextQuestion = session.questions[nextIndex];

    update(id, {
      answers: updatedAnswers,
      currentQuestionIndex: nextIndex,
      currentDifficulty: newDifficulty,
    });

    res.status(200).json({
      score: scoreBreakdown,
      nextQuestion,
    });
  } catch (err) {
    if (err instanceof ClaudeError) {
      res.status(502).json({ error: `AI service error: ${err.message}` });
      return;
    }

    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: `Internal server error: ${message}` });
  }
});

// ─── GET /api/session/:id/report ──────────────────────────────────────────────

/**
 * Generate and return the final report for a completed or terminated session.
 *
 * Responses:
 *   200 — FinalReport JSON
 *   404 — session not found
 *   409 — session is still active
 *   502 — Claude API error
 *
 * Requirements: 7.1, 7.7, 8.3
 */
sessionRouter.get('/:id/report', async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  // ── 1. Validate session exists ───────────────────────────────────────────
  const session = get(id);
  if (!session) {
    res.status(404).json({ error: `Session not found: ${id}` });
    return;
  }

  // ── 2. Validate session is not still active ───────────────────────────────
  if (session.status === 'active') {
    res.status(409).json({
      error: 'Session is still active. Complete the interview before requesting the report.',
    });
    return;
  }

  try {
    // ── 3. Generate the report ────────────────────────────────────────────
    const report = await generateReport(session);

    res.status(200).json(report);
  } catch (err) {
    if (err instanceof ClaudeError) {
      res.status(502).json({ error: `AI service error: ${err.message}` });
      return;
    }

    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: `Internal server error: ${message}` });
  }
});

// ─── GET /api/session/:id/log ─────────────────────────────────────────────────

/**
 * Return the full SessionEntry for inspection.
 *
 * Responses:
 *   200 — SessionEntry JSON
 *   404 — session not found
 *
 * Requirements: 8.3
 */
sessionRouter.get('/:id/log', (req: Request, res: Response): void => {
  const { id } = req.params;

  const session = get(id);
  if (!session) {
    res.status(404).json({ error: `Session not found: ${id}` });
    return;
  }

  res.status(200).json(session);
});
