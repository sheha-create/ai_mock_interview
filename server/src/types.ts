// Shared TypeScript interfaces for the AI-Powered Mock Interview Platform

// ─── Candidate & Job Description ────────────────────────────────────────────

export interface CandidateProfile {
  skills: string[];
  experienceYears: number;
  roles: string[];
  projects: string[];
  education: string[];
}

export interface DomainWeights {
  domains: Array<{ name: string; weight: number }>; // weights sum to 1.0
  questionTypeProportions: {
    technical: number;
    conceptual: number;
    behavioral: number;
    scenarioBased: number;
  };
  roleTitle: string;
  seniorityLevel: string;
}

// ─── Question ────────────────────────────────────────────────────────────────

export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'technical' | 'conceptual' | 'behavioral' | 'scenario-based';

export interface Question {
  id: string;
  text: string;
  domain: string;
  difficulty: Difficulty;
  type: QuestionType;
  timeLimitSeconds: number; // 90 | 120 | 150
}

// ─── Scoring ─────────────────────────────────────────────────────────────────

export interface ScoreBreakdown {
  accuracy: number;       // 0–3
  clarity: number;        // 0–2
  depth: number;          // 0–2
  relevance: number;      // 0–2
  timeEfficiency: number; // 0–1
  rawTotal: number;       // sum, 0–10
  penaltyApplied: boolean;
  finalScore: number;     // rawTotal * 0.8 if late, else rawTotal
}

// ─── Session ─────────────────────────────────────────────────────────────────

export interface AnswerRecord {
  questionId: string;
  answerText: string;
  submittedLate: boolean;
  scoreBreakdown: ScoreBreakdown;
}

export interface SessionEntry {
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

// ─── Report ──────────────────────────────────────────────────────────────────

export interface FinalReport {
  readinessScore: number; // 0–100
  categoryLabel: 'Strong' | 'Average' | 'Needs Improvement';
  skillBreakdown: Array<{ domain: string; averageScore: number }>;
  strengths: Array<{ area: string; example: string }>;       // top 3
  weaknesses: Array<{ area: string; example: string }>;      // top 3
  improvementSuggestions: Array<{ area: string; suggestion: string }>;
  hiringVerdict: 'Ready' | 'Borderline' | 'Not Ready';
  earlyTermination: boolean;
}
