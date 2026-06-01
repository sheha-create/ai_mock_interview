# Design Document: AI-Powered Mock Interview Platform

## Overview

The AI-Powered Mock Interview Platform is a full-stack single-repo web application. A candidate uploads a PDF resume and pastes a job description; the backend parses both with Claude, initializes an adaptive interview session, conducts a timed Q&A loop with server-side difficulty tracking, evaluates each answer against an explicit rubric, and produces a structured final report with a hiring readiness verdict.

All AI intelligence is delegated to the Anthropic Claude API (`claude-sonnet-4-20250514`). Session state lives entirely in server memory. There is no database. The frontend is React + Tailwind CSS; the backend is Node.js + Express.

---

## Architecture

```mermaid
graph TD
    subgraph Browser
        A[React + Tailwind UI]
    end

    subgraph Express Server
        B[Setup Router /api/setup]
        C[Session Router /api/session]
        D[SessionStore in-memory Map]
        E[ResumeParser]
        F[JDAnalyzer]
        G[QuestionGenerator]
        H[AnswerEvaluator]
        I[DifficultyStateMachine]
        J[ReportGenerator]
    end

    subgraph Anthropic
        K[Claude API claude-sonnet-4-20250514]
    end

    A -->|POST /api/setup| B
    A -->|POST /api/session/:id/answer| C
    A -->|GET /api/session/:id/report| C
    B --> E --> K
    B --> F --> K
    B --> G --> K
    B --> D
    C --> H --> K
    C --> I
    C --> J --> K
    C --> D
```

### Request Flow

1. **Setup**: Client POSTs resume PDF + JD text → `ResumeParser` extracts profile → `JDAnalyzer` produces domain weights → `QuestionGenerator` pre-generates all questions → `SessionStore` saves session → returns `sessionId`
2. **Answer submission**: Client POSTs answer + elapsed time → `AnswerEvaluator` scores via Claude → `DifficultyStateMachine` updates next difficulty → session updated → returns score + next question (or signals end)
3. **Report**: Client GETs report → `ReportGenerator` compiles session log via Claude → returns structured report JSON

---

## Components and Interfaces

### ResumeParser

Accepts a PDF buffer. Converts PDF to text (using `pdf-parse`), then calls Claude with a structured prompt to extract a `CandidateProfile`.

```typescript
interface CandidateProfile {
  skills: string[];
  experienceYears: number;
  roles: string[];
  projects: string[];
  education: string[];
}

async function parseResume(pdfBuffer: Buffer): Promise<CandidateProfile>
```

### JDAnalyzer

Accepts raw JD text and a `CandidateProfile`. Calls Claude to produce domain weights and question type proportions.

```typescript
interface DomainWeights {
  domains: Array<{ name: string; weight: number }>;  // weights sum to 1.0
  questionTypeProportions: {
    technical: number;
    conceptual: number;
    behavioral: number;
    scenarioBased: number;
  };
  roleTitle: string;
  seniorityLevel: string;
}

async function analyzeJD(jdText: string, profile: CandidateProfile): Promise<DomainWeights>
```

### QuestionGenerator

Generates all questions for the session upfront. Each question is generated with a structured prompt specifying domain, difficulty, type, and candidate context.

```typescript
type Difficulty = 'easy' | 'medium' | 'hard';
type QuestionType = 'technical' | 'conceptual' | 'behavioral' | 'scenario-based';

interface Question {
  id: string;
  text: string;
  domain: string;
  difficulty: Difficulty;
  type: QuestionType;
  timeLimitSeconds: number;  // 90 | 120 | 150
}

async function generateQuestions(
  profile: CandidateProfile,
  domainWeights: DomainWeights,
  count: number  // 8–12
): Promise<Question[]>
```

### DifficultyStateMachine

Pure server-side logic. No Claude calls. Transitions difficulty based on the final score of the last answered question.

```typescript
function nextDifficulty(current: Difficulty, finalScore: number): Difficulty
// finalScore >= 7  → increase (easy→medium, medium→hard, hard→hard)
// finalScore < 5   → decrease (hard→medium, medium→easy, easy→easy)
// finalScore 5–6   → hold
```

### AnswerEvaluator

Calls Claude with a rubric-injected prompt. Returns a structured `ScoreBreakdown`.

```typescript
interface ScoreBreakdown {
  accuracy: number;      // 0–3
  clarity: number;       // 0–2
  depth: number;         // 0–2
  relevance: number;     // 0–2
  timeEfficiency: number; // 0–1
  rawTotal: number;      // sum, 0–10
  penaltyApplied: boolean;
  finalScore: number;    // rawTotal * 0.8 if late, else rawTotal
}

async function evaluateAnswer(
  question: Question,
  answerText: string,
  submittedLate: boolean
): Promise<ScoreBreakdown>
```

### SessionStore

In-memory `Map<string, Session>`. Session ID is a UUID v4.

```typescript
interface SessionEntry {
  id: string;
  candidateProfile: CandidateProfile;
  domainWeights: DomainWeights;
  questions: Question[];
  answers: AnswerRecord[];
  currentQuestionIndex: number;
  currentDifficulty: Difficulty;
  status: 'active' | 'completed' | 'terminated_early';
  createdAt: Date;
}

interface AnswerRecord {
  questionId: string;
  answerText: string;
  submittedLate: boolean;
  scoreBreakdown: ScoreBreakdown;
}
```

### ReportGenerator

Calls Claude with the full session log. Returns a structured `FinalReport`.

```typescript
interface FinalReport {
  readinessScore: number;          // 0–100
  categoryLabel: 'Strong' | 'Average' | 'Needs Improvement';
  skillBreakdown: Array<{ domain: string; averageScore: number }>;
  strengths: Array<{ area: string; example: string }>;  // top 3
  weaknesses: Array<{ area: string; example: string }>; // top 3
  improvementSuggestions: Array<{ area: string; suggestion: string }>;
  hiringVerdict: 'Ready' | 'Borderline' | 'Not Ready';
  earlyTermination: boolean;
}

async function generateReport(session: SessionEntry): Promise<FinalReport>
```

---

## Data Models

### Time Limit Map

```typescript
const TIME_LIMITS: Record<Difficulty, number> = {
  easy: 90,
  medium: 120,
  hard: 150,
};
```

### Readiness Score Calculation

The `readinessScore` is computed deterministically from the session log:

```
readinessScore = (sum of all finalScores / (count * 10)) * 100
```

This is a simple normalized weighted average — each question contributes equally. The result is clamped to [0, 100].

### Category Label Thresholds

| Score Range | Label |
|---|---|
| ≥ 75 | Strong |
| 50–74 | Average |
| < 50 | Needs Improvement |

### Hiring Verdict Thresholds

| Score Range | Verdict |
|---|---|
| ≥ 75 | Ready |
| 50–74 | Borderline |
| < 50 | Not Ready |

### Early Termination Condition

After each answer is scored, the server checks:

```
if (answers.length >= 3) {
  const last3 = answers.slice(-3).map(a => a.scoreBreakdown.finalScore);
  const rollingAvg = last3.reduce((s, v) => s + v, 0) / 3;
  if (rollingAvg < 3) → terminate
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Score penalty is monotonically non-increasing

*For any* answer and question, the final score with a late-submission penalty applied must be less than or equal to the final score without the penalty.

**Validates: Requirements 5.3**

---

### Property 2: Readiness score is derivable from session log alone

*For any* completed session, computing the readiness score from the stored per-question final scores must produce the same value as the score stored in the final report.

**Validates: Requirements 8.2**

---

### Property 3: Difficulty never exceeds bounds

*For any* sequence of question scores, the difficulty produced by the Difficulty_State_Machine must always be one of `easy`, `medium`, or `hard` — never outside this set.

**Validates: Requirements 4.5**

---

### Property 4: Difficulty transitions are correct

*For any* current difficulty and final score, the next difficulty must satisfy: score ≥ 7 → next is one level higher (or same if already Hard); score < 5 → next is one level lower (or same if already Easy); score 5–6 → next equals current.

**Validates: Requirements 4.1, 4.2, 4.3**

---

### Property 5: Time limit matches difficulty

*For any* question generated by the system, the `timeLimitSeconds` field must equal 90 for Easy, 120 for Medium, and 150 for Hard.

**Validates: Requirements 3.1, 3.2, 3.3**

---

### Property 6: Score components sum to raw total

*For any* `ScoreBreakdown` returned by the Answer_Evaluator, the sum of `accuracy + clarity + depth + relevance + timeEfficiency` must equal `rawTotal`.

**Validates: Requirements 5.2**

---

### Property 7: Score components are within bounds

*For any* `ScoreBreakdown`, each component must be within its defined range: accuracy ∈ [0,3], clarity ∈ [0,2], depth ∈ [0,2], relevance ∈ [0,2], timeEfficiency ∈ [0,1], and finalScore ∈ [0,10].

**Validates: Requirements 5.2**

---

### Property 8: Early termination triggers correctly

*For any* session where the rolling average of any 3 consecutive final scores is below 3, the session status must be `terminated_early` after the third such question is scored.

**Validates: Requirements 6.1**

---

### Property 9: Readiness score is within [0, 100]

*For any* completed session with at least one answered question, the computed `readinessScore` must be in the range [0, 100].

**Validates: Requirements 7.1**

---

### Property 10: Category label matches score

*For any* readiness score, the assigned category label must be "Strong" iff score ≥ 75, "Average" iff 50 ≤ score < 75, and "Needs Improvement" iff score < 50.

**Validates: Requirements 7.2**

---

### Property 11: Session log is append-only

*For any* session, the number of answer records in the session log must be monotonically non-decreasing over time (answers are never removed).

**Validates: Requirements 8.1**

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Non-PDF upload or file > 10 MB | Return HTTP 400 with descriptive message; halt setup |
| Claude API timeout or error during resume parse | Return HTTP 502 with message; halt setup |
| Claude API error during answer evaluation | Return HTTP 502; do not advance session |
| Claude API error during report generation | Return HTTP 502; client can retry GET /report |
| Session ID not found | Return HTTP 404 |
| Answer submitted to completed/terminated session | Return HTTP 409 |
| PDF text extraction yields empty content | Return HTTP 422 with message "Could not extract text from resume" |

All errors are returned as `{ error: string }` JSON with the appropriate HTTP status code.

---

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are required and complementary:

- **Unit tests** cover specific examples, integration points, and error conditions
- **Property-based tests** verify universal correctness properties across randomized inputs

### Property-Based Testing

Library: **fast-check** (TypeScript/JavaScript)

Each property test runs a minimum of **100 iterations**.

Each test is tagged with a comment in the format:
`// Feature: ai-mock-interview-platform, Property N: <property text>`

| Property | Test Description |
|---|---|
| Property 1 | Generate random scores; assert penalized ≤ unpenalized |
| Property 2 | Generate random answer records; assert recomputed score equals stored score |
| Property 3 | Generate random score sequences; assert all outputs ∈ {easy, medium, hard} |
| Property 4 | Generate (difficulty, score) pairs; assert transition rules hold |
| Property 5 | Generate questions; assert timeLimitSeconds matches difficulty |
| Property 6 | Generate ScoreBreakdown objects; assert component sum equals rawTotal |
| Property 7 | Generate ScoreBreakdown objects; assert all components within bounds |
| Property 8 | Generate score sequences with rolling avg < 3; assert session terminates |
| Property 9 | Generate answer records; assert readinessScore ∈ [0, 100] |
| Property 10 | Generate readiness scores; assert label assignment is correct |
| Property 11 | Simulate answer submissions; assert log length is non-decreasing |

### Unit Tests

Framework: **Jest**

Focus areas:
- `ResumeParser`: mock Claude response, assert `CandidateProfile` shape
- `JDAnalyzer`: mock Claude response, assert `DomainWeights` shape and weights sum to 1.0
- `AnswerEvaluator`: mock Claude response, assert penalty logic and JSON schema
- `ReportGenerator`: mock session log, assert report fields and verdict thresholds
- API routes: use `supertest` to test HTTP status codes and error responses
- Timer component: assert urgency cue triggers at ≤ 20 seconds remaining
