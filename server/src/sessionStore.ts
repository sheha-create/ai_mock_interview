import { v4 as uuidv4 } from 'uuid';
import type { SessionEntry, CandidateProfile, DomainWeights, Question } from './types';

// In-memory store — no database required
const store = new Map<string, SessionEntry>();

/**
 * Create a new session and persist it in the store.
 * Returns the newly created SessionEntry (including its generated id).
 */
export function create(
  candidateProfile: CandidateProfile,
  domainWeights: DomainWeights,
  questions: Question[]
): SessionEntry {
  const session: SessionEntry = {
    id: uuidv4(),
    candidateProfile,
    domainWeights,
    questions,
    answers: [],
    currentQuestionIndex: 0,
    currentDifficulty: 'easy',
    status: 'active',
    createdAt: new Date(),
  };

  store.set(session.id, session);
  return session;
}

/**
 * Retrieve a session by its id.
 * Returns undefined if the session does not exist.
 */
export function get(id: string): SessionEntry | undefined {
  return store.get(id);
}

/**
 * Apply a partial update to an existing session.
 * Throws if the session is not found.
 */
export function update(id: string, patch: Partial<SessionEntry>): SessionEntry {
  const session = store.get(id);
  if (!session) {
    throw new Error(`Session not found: ${id}`);
  }

  const updated: SessionEntry = { ...session, ...patch };
  store.set(id, updated);
  return updated;
}

/**
 * Exposed for testing — clears all sessions from the store.
 */
export function _clearAll(): void {
  store.clear();
}
