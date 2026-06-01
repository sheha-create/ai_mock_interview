# Implementation Plan: AI-Powered Mock Interview Platform

## Overview

Build the platform incrementally: repo scaffold → shared types → backend services (parser, analyzer, question gen, evaluator, state machine, report) → Express API routes → React frontend (setup, interview, report views) → integration wiring. Property-based tests are placed close to the logic they validate.

---

## Tasks

- [x] 1. Initialize monorepo structure and shared types
  - Create root `package.json` with workspaces for `server/` and `client/`
  - Create `server/` with `tsconfig.json`, `package.json` (express, anthropic, pdf-parse, uuid, cors, multer)
  - Create `client/` with Vite + React + TypeScript + Tailwind CSS scaffold
  - Define all shared TypeScript interfaces in `server/src/types.ts`: `CandidateProfile`, `DomainWeights`, `Question`, `Difficulty`, `QuestionType`, `ScoreBreakdown`, `AnswerRecord`, `SessionEntry`, `FinalReport`
  - Create `server/src/sessionStore.ts` implementing the in-memory `Map<string, SessionEntry>` with `create`, `get`, and `update` helpers
  - Create root `README.md` with setup instructions and a placeholder for a demo video link
  - _Requirements: 2.3, 8.1, 10.5, 10.6_

- [ ] 2. Implement DifficultyStateMachine and scoring utilities
  - [x] 2.1 Implement `server/src/difficultyStateMachine.ts` with `nextDifficulty(current, finalScore)` and `TIME_LIMITS` map
    - Transitions: score ≥ 7 → increase; score < 5 → decrease; score 5–6 → hold; clamp to easy/hard bounds
    - Export `TIME_LIMITS: Record<Difficulty, number>` = { easy: 90, medium: 120, hard: 150 }
    - _Requirements: 4.1, 4.2, 4.3, 4.5, 3.1, 3.2, 3.3_

  - [ ]* 2.2 Write property tests for DifficultyStateMachine
    - Set up Jest + fast-check in `server/`
    - **Property 3: Difficulty never exceeds bounds** — for any score sequence, output ∈ {easy, medium, hard}
    - **Property 4: Difficulty transitions are correct** — for any (difficulty, score) pair, assert transition rules
    - **Property 5: Time limit matches difficulty** — for any difficulty, TIME_LIMITS[d] ∈ {90, 120, 150} and matches the correct value
    - `// Feature: ai-mock-interview-platform, Property 3, 4, 5`
    - _Requirements: 4.1, 4.2, 4.3, 4.5, 3.1, 3.2, 3.3_

  - [x] 2.3 Implement `computeReadinessScore(answers: AnswerRecord[])` and `assignCategoryLabel(score)` in `server/src/scoring.ts`
    - Formula: `(sum of finalScores / (count * 10)) * 100`, clamped to [0, 100]
    - Labels: ≥75 → Strong, 50–74 → Average, <50 → Needs Improvement
    - Hiring verdict: same thresholds → Ready / Borderline / Not Ready
    - _Requirements: 7.1, 7.2, 7.6_

  - [ ]* 2.4 Write property tests for scoring utilities
    - **Property 9: Readiness score is within [0, 100]** — for any non-empty answer records, score ∈ [0, 100]
    - **Property 10: Category label matches score** — for any score, label assignment matches threshold rules
    - **Property 2: Readiness score is derivable from session log alone** — recompute from log, assert equals stored value
    - `// Feature: ai-mock-interview-platform, Property 2, 9, 10`
    - _Requirements: 7.1, 7.2, 8.2_

- [x] 3. Checkpoint — ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 4. Implement Claude API service layer
  - [x] 4.1 Create `server/src/claudeClient.ts` wrapping the Anthropic SDK
    - Export a single `callClaude(systemPrompt: string, userMessage: string): Promise<string>` helper
    - Configure model as `claude-sonnet-4-20250514`
    - Throw a typed `ClaudeError` on API failure
    - _Requirements: 10.2, 10.3_

  - [x] 4.2 Implement `server/src/resumeParser.ts`
    - Use `pdf-parse` to extract text from the PDF buffer
    - Call `callClaude` with a structured system prompt instructing Claude to return a JSON `CandidateProfile`
    - Parse and validate the JSON response; throw if content is empty or unparseable
    - _Requirements: 1.1, 1.5_

  - [x] 4.3 Implement `server/src/jdAnalyzer.ts`
    - Call `callClaude` with a structured system prompt instructing Claude to return a JSON `DomainWeights`
    - Validate that domain weights are non-negative and sum to approximately 1.0 (±0.01 tolerance)
    - _Requirements: 1.2, 1.3_

  - [ ]* 4.4 Write unit tests for ResumeParser and JDAnalyzer
    - Mock `callClaude`; assert `CandidateProfile` shape is correct
    - Assert `DomainWeights` domain weights sum to 1.0
    - Assert HTTP 422 is thrown when Claude returns empty content
    - _Requirements: 1.1, 1.2, 1.5_

- [ ] 5. Implement QuestionGenerator and AnswerEvaluator
  - [x] 5.1 Implement `server/src/questionGenerator.ts`
    - Accept `CandidateProfile`, `DomainWeights`, and `count` (8–12)
    - Distribute questions across domains proportionally to weights and question type proportions
    - For each question, call `callClaude` with a structured prompt specifying domain, difficulty (starting Easy), type, and candidate context
    - Assign `timeLimitSeconds` from `TIME_LIMITS[difficulty]`
    - Return `Question[]` with UUIDs
    - _Requirements: 2.1, 2.2, 2.4, 3.1, 3.2, 3.3_

  - [x] 5.2 Implement `server/src/answerEvaluator.ts`
    - Call `callClaude` with a system prompt that injects the full scoring rubric (Accuracy 0–3, Clarity 0–2, Depth 0–2, Relevance 0–2, Time Efficiency 0–1)
    - Parse the JSON response into a `ScoreBreakdown`
    - Apply 20% penalty: `finalScore = submittedLate ? rawTotal * 0.8 : rawTotal`
    - Round `finalScore` to two decimal places
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [ ]* 5.3 Write property tests for AnswerEvaluator scoring logic
    - **Property 1: Score penalty is monotonically non-increasing** — for any rawTotal, penalized ≤ unpenalized
    - **Property 6: Score components sum to raw total** — for any ScoreBreakdown, sum of components = rawTotal
    - **Property 7: Score components are within bounds** — for any ScoreBreakdown, all components within defined ranges
    - `// Feature: ai-mock-interview-platform, Property 1, 6, 7`
    - _Requirements: 5.2, 5.3_

  - [ ]* 5.4 Write unit tests for AnswerEvaluator
    - Mock `callClaude`; assert penalty is applied when `submittedLate = true`
    - Assert penalty is NOT applied when `submittedLate = false`
    - Assert invalid JSON from Claude throws a typed error
    - _Requirements: 5.3, 5.4_

- [ ] 6. Implement early termination logic and ReportGenerator
  - [x] 6.1 Implement `checkEarlyTermination(answers: AnswerRecord[]): boolean` in `server/src/interviewEngine.ts`
    - Return true if `answers.length >= 3` and the rolling average of the last 3 `finalScore` values is < 3
    - _Requirements: 6.1_

  - [ ]* 6.2 Write property test for early termination
    - **Property 8: Early termination triggers correctly** — for any score sequence where last 3 avg < 3, function returns true
    - `// Feature: ai-mock-interview-platform, Property 8`
    - _Requirements: 6.1_

  - [x] 6.3 Implement `server/src/reportGenerator.ts`
    - Build a structured system prompt containing the full session log (questions, answers, scores, domains)
    - Call `callClaude` and parse the JSON `FinalReport` response
    - Compute `readinessScore` and `categoryLabel` locally using `computeReadinessScore` and `assignCategoryLabel` (do not rely on Claude for these values)
    - Compute `hiringVerdict` locally using the same thresholds
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [ ]* 6.4 Write unit tests for ReportGenerator
    - Mock `callClaude`; assert report contains strengths (≤3), weaknesses (≤3), and improvement suggestions
    - Assert each weakness has a corresponding improvement suggestion
    - Assert `earlyTermination` flag is set correctly
    - _Requirements: 7.4, 7.5_

- [x] 7. Checkpoint — ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implement Express API routes
  - [x] 8.1 Create `server/src/routes/setup.ts` — `POST /api/setup`
    - Use `multer` to accept PDF upload (reject non-PDF or >10 MB with HTTP 400)
    - Call `parseResume` → `analyzeJD` → `generateQuestions` → store session → return `{ sessionId, firstQuestion }`
    - Return HTTP 422 if PDF text extraction yields empty content
    - Return HTTP 502 on Claude API errors
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.3_

  - [x] 8.2 Create `server/src/routes/session.ts` — `POST /api/session/:id/answer`
    - Validate session exists (HTTP 404) and is active (HTTP 409 if completed/terminated)
    - Accept `{ answerText: string, submittedLate: boolean }`
    - Call `evaluateAnswer` → `checkEarlyTermination` → `nextDifficulty` → update session
    - If terminated early: set status to `terminated_early`, return `{ score, sessionEnded: true, earlyTermination: true }`
    - If last question answered normally: set status to `completed`, return `{ score, sessionEnded: true }`
    - Otherwise: return `{ score, nextQuestion }`
    - _Requirements: 4.1, 4.2, 4.3, 5.1, 5.5, 6.1, 6.2, 8.1_

  - [x] 8.3 Create `GET /api/session/:id/report` route
    - Validate session exists and is not active (HTTP 409 if still active)
    - Call `generateReport` → return `FinalReport` JSON
    - _Requirements: 7.1, 7.7, 8.3_

  - [x] 8.4 Create `GET /api/session/:id/log` route
    - Return the full `SessionEntry` for inspection
    - _Requirements: 8.3_

  - [ ]* 8.5 Write API route unit tests using supertest
    - Test HTTP 400 for non-PDF upload and file > 10 MB
    - Test HTTP 404 for unknown session ID
    - Test HTTP 409 for answer submitted to completed session
    - Test HTTP 502 on mocked Claude failure
    - _Requirements: 1.4, 1.5_

- [ ] 9. Implement React frontend — Setup view
  - [x] 9.1 Create `client/src/components/SetupForm.tsx`
    - File input restricted to PDF, with client-side size validation (>10 MB shows error)
    - Textarea for job description
    - Submit button that POSTs to `POST /api/setup` using `FormData`
    - Show loading spinner during upload/parsing
    - Show error message on API failure
    - _Requirements: 1.4, 9.1_

  - [ ]* 9.2 Write unit test for SetupForm validation
    - Assert that submitting without a file shows an error
    - Assert that a file > 10 MB shows a size error before submission
    - _Requirements: 1.4_

- [ ] 10. Implement React frontend — Interview view
  - [x] 10.1 Create `client/src/components/CountdownTimer.tsx`
    - Accept `totalSeconds` and `onExpire` callback props
    - Decrement every second using `setInterval`
    - Apply red color and pulsing Tailwind animation when `remaining <= 20`
    - Call `onExpire` when timer reaches 0
    - _Requirements: 3.4, 3.5, 3.6_

  - [ ]* 10.2 Write property test for CountdownTimer urgency logic
    - **Property: Timer urgency cue triggers at ≤ 20 seconds** — for any totalSeconds, urgency class is applied iff remaining ≤ 20
    - `// Feature: ai-mock-interview-platform, Property: Timer urgency`
    - _Requirements: 3.4_

  - [x] 10.3 Create `client/src/components/QuestionCard.tsx`
    - Display question text, question number / total, difficulty badge, and `CountdownTimer`
    - Textarea for answer input
    - Submit button; disable after submission
    - Show loading state while awaiting score from API
    - _Requirements: 9.2, 9.3, 9.4_

  - [x] 10.4 Create `client/src/pages/InterviewPage.tsx`
    - Manage session state: current question, answer history, session status
    - On timer expiry: auto-submit with `submittedLate: true`
    - On answer submit: POST to `/api/session/:id/answer`, handle `sessionEnded` flag
    - On `sessionEnded`: transition to Report view (no page reload)
    - Show early termination notification when `earlyTermination: true`
    - _Requirements: 3.5, 6.2, 9.5_

- [ ] 11. Implement React frontend — Report view
  - [x] 11.1 Create `client/src/pages/ReportPage.tsx`
    - Fetch `GET /api/session/:id/report` on mount
    - Display: readiness score (large, prominent), category label, hiring verdict
    - Skill breakdown as a bar chart or table
    - Strengths and weaknesses sections with examples
    - Improvement suggestions per weak area
    - Early termination notice if applicable
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 9.5_

- [ ] 12. Wire everything together and configure for deployment
  - [x] 12.1 Configure Express to serve the Vite-built React app from `client/dist` in production
    - Add `build` script to root `package.json`: build client then start server
    - Configure CORS for development (allow `localhost:5173`)
    - Add `.env.example` with `ANTHROPIC_API_KEY` placeholder
    - _Requirements: 10.1, 10.5_

  - [ ]* 12.2 Write property test for session log append-only invariant
    - **Property 11: Session log is append-only** — simulate sequential answer submissions; assert `answers.length` is non-decreasing
    - `// Feature: ai-mock-interview-platform, Property 11`
    - _Requirements: 8.1_

- [x] 13. Final checkpoint — ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use **fast-check** with minimum 100 iterations each
- Unit tests use **Jest** + **supertest** for API routes
- The `DifficultyStateMachine` and all scoring logic are pure functions — easy to test without mocking
- Claude API calls are isolated in `claudeClient.ts` and `callClaude` — mock this single function in all unit tests
