# Requirements Document

## Introduction

An AI-Powered Mock Interview Platform that enables job seekers to practice realistic, adaptive interviews tailored to their resume and a target job description. The system parses the candidate's resume, aligns it with the job description to determine relevant question domains, conducts a timed adaptive interview session, evaluates answers using a structured AI rubric, and produces a detailed final report with a hiring readiness verdict.

## Glossary

- **System**: The full-stack AI-Powered Mock Interview Platform (frontend + backend)
- **Resume_Parser**: The backend component responsible for extracting skills, experience, and projects from an uploaded PDF resume using the Claude API
- **JD_Analyzer**: The backend component that aligns the parsed resume profile with the job description to determine relevant question domains and proportions
- **Interview_Engine**: The server-side component that manages the interview session state, question sequencing, difficulty adjustment, and early termination logic
- **Question_Generator**: The backend component that uses the Claude API to generate interview questions based on domain, difficulty, and question type
- **Answer_Evaluator**: The backend component that scores candidate answers using a structured rubric via the Claude API, returning JSON scores
- **Report_Generator**: The backend component that compiles session data into a final report using the Claude API
- **Timer**: The frontend countdown component that enforces per-question time limits and displays visual urgency cues
- **Session**: An in-memory server-side object tracking all state for a single interview run, including questions, answers, scores, and difficulty level
- **Difficulty_State_Machine**: The server-side logic that transitions question difficulty based on answer scores
- **Readiness_Score**: The final 0–100 score calculated as the weighted average of all per-question scores normalized to 100
- **Question_Score**: A per-question score out of 10 composed of Accuracy (3 pts), Clarity (2 pts), Depth (2 pts), Relevance (2 pts), and Time Efficiency (1 pt)

---

## Requirements

### Requirement 1: Resume and Job Description Ingestion

**User Story:** As a job seeker, I want to upload my resume and paste a job description, so that the system can tailor the interview to my background and the target role.

#### Acceptance Criteria

1. WHEN a user uploads a PDF file, THE Resume_Parser SHALL extract skills, experience, and projects from the document using the Claude API
2. WHEN a user submits a job description as text, THE JD_Analyzer SHALL parse the job description to identify required skills, role type, and seniority level
3. WHEN both resume and job description are provided, THE JD_Analyzer SHALL align the extracted resume profile with the job description to produce a set of relevant question domains and their proportions
4. IF a user uploads a file that is not a PDF or exceeds 10 MB, THEN THE System SHALL reject the upload and display a descriptive error message
5. IF the Claude API fails to extract meaningful content from the resume, THEN THE System SHALL return a descriptive error message and halt the setup flow
6. THE Resume_Parser SHALL complete resume parsing within 30 seconds of upload

---

### Requirement 2: Interview Session Initialization

**User Story:** As a job seeker, I want the system to set up a personalized interview session, so that I receive questions relevant to my profile and the job.

#### Acceptance Criteria

1. WHEN setup is complete, THE Interview_Engine SHALL initialize a Session with 8–12 questions, starting at Easy difficulty
2. THE Interview_Engine SHALL proportion question types (technical, conceptual, behavioral, scenario-based) according to the domain weights derived from the JD_Analyzer output
3. THE Session SHALL be stored entirely in server-side memory with a unique session identifier returned to the client
4. THE Question_Generator SHALL generate each question using a structured system prompt that includes the domain, difficulty level, question type, and candidate profile context

---

### Requirement 3: Timed Question Delivery

**User Story:** As a job seeker, I want each question to have a time limit, so that I practice answering under realistic interview pressure.

#### Acceptance Criteria

1. WHEN a question of Easy difficulty is presented, THE Timer SHALL enforce a 90-second time limit
2. WHEN a question of Medium difficulty is presented, THE Timer SHALL enforce a 120-second time limit
3. WHEN a question of Hard difficulty is presented, THE Timer SHALL enforce a 150-second time limit
4. WHILE the remaining time is 20 seconds or less, THE Timer SHALL display visual urgency cues (e.g., color change to red, pulsing animation)
5. WHEN the time limit expires before the user submits an answer, THE System SHALL automatically submit the current answer state (including empty or partial answers) and apply the late-submission penalty
6. THE Timer SHALL display the remaining time in seconds, updated every second

---

### Requirement 4: Adaptive Difficulty Adjustment

**User Story:** As a job seeker, I want the interview difficulty to adapt to my performance, so that I am appropriately challenged throughout the session.

#### Acceptance Criteria

1. WHEN a question receives a final score of 7 or above out of 10 (after any penalties), THE Difficulty_State_Machine SHALL increase the difficulty of the next question by one level (Easy → Medium → Hard)
2. WHEN a question receives a final score below 5 out of 10 (after any penalties), THE Difficulty_State_Machine SHALL decrease the difficulty of the next question by one level (Hard → Medium → Medium → Easy) or hold at Easy
3. WHEN a question receives a final score of 5 or 6 out of 10 (after any penalties), THE Difficulty_State_Machine SHALL hold the current difficulty level for the next question
4. THE Difficulty_State_Machine SHALL be maintained exclusively on the server side within the Session object
5. THE Difficulty_State_Machine SHALL NOT allow difficulty to exceed Hard or fall below Easy

---

### Requirement 5: Answer Scoring

**User Story:** As a job seeker, I want my answers to be evaluated against a consistent rubric, so that I receive fair and reproducible scores.

#### Acceptance Criteria

1. WHEN an answer is submitted, THE Answer_Evaluator SHALL score it using the Claude API with a structured system prompt that injects the full scoring rubric
2. THE Answer_Evaluator SHALL return a JSON object containing individual scores for Accuracy (0–3), Clarity (0–2), Depth (0–2), Relevance (0–2), and Time_Efficiency (0–1), plus a total out of 10
3. WHEN an answer is submitted after the time limit has expired or is left incomplete, THE Answer_Evaluator SHALL apply a 20% penalty to the total score after rubric scoring
4. THE Answer_Evaluator SHALL use deterministic, rubric-injected prompts so that the same answer and question produce consistent scores
5. THE System SHALL store each question, answer, raw score, penalty applied, and final score in the Session object

---

### Requirement 6: Early Termination

**User Story:** As a job seeker, I want the interview to end early if my performance is consistently poor, so that I receive timely feedback rather than continuing a failing session.

#### Acceptance Criteria

1. WHEN the rolling average score of any 3 consecutive questions drops below 3 out of 10, THE Interview_Engine SHALL terminate the session immediately after scoring the third question
2. WHEN early termination is triggered, THE System SHALL display a notification to the user explaining that the session has ended due to low performance
3. WHEN early termination is triggered, THE System SHALL proceed to generate and display the Final Report using all scores collected up to that point

---

### Requirement 7: Final Report Generation

**User Story:** As a job seeker, I want a detailed final report after my interview, so that I understand my performance and know how to improve.

#### Acceptance Criteria

1. WHEN the interview session ends (normally or via early termination), THE Report_Generator SHALL calculate the Overall Interview Readiness Score as the weighted average of all final question scores, normalized to a 0–100 scale
2. THE Report_Generator SHALL assign a category label: "Strong" for scores 75 and above, "Average" for scores 50–74, and "Needs Improvement" for scores below 50
3. THE Report_Generator SHALL produce a performance breakdown by skill area (e.g., DSA, System Design, Behavioral, Domain Knowledge) based on the question domains used in the session
4. THE Report_Generator SHALL identify the top 3 strengths and top 3 weaknesses with specific examples drawn from the session answers
5. THE Report_Generator SHALL produce actionable improvement suggestions for each identified weak area
6. THE Report_Generator SHALL produce a Hiring Readiness verdict for the specific job description: "Ready", "Borderline", or "Not Ready"
7. THE Report_Generator SHALL use the Claude API with a structured system prompt that includes the full session log to ensure the report is reproducible from session data
8. THE System SHALL display the Final Report to the user in a readable, structured format on the frontend

---

### Requirement 8: Session Reproducibility

**User Story:** As a job seeker, I want my final score to be reproducible from the session log, so that I can trust the evaluation is consistent and auditable.

#### Acceptance Criteria

1. THE System SHALL store the complete session log including all questions, submitted answers, raw rubric scores, penalties, final per-question scores, and difficulty transitions
2. WHEN the final Readiness_Score is computed, THE System SHALL derive it solely from the stored per-question final scores in the session log, with no external state
3. THE System SHALL make the session log available for inspection via a server-side endpoint

---

### Requirement 9: Frontend Interview UI

**User Story:** As a job seeker, I want a clean and responsive interview interface, so that I can focus on answering questions without UI friction.

#### Acceptance Criteria

1. THE System SHALL be built with React and Tailwind CSS for the frontend
2. THE System SHALL display one question at a time with the countdown Timer visible at all times during the question
3. WHEN the user submits an answer, THE System SHALL display a brief loading state while the Answer_Evaluator processes the response
4. THE System SHALL display the current question number and total question count during the session
5. WHEN the session ends, THE System SHALL transition to the Final Report view without requiring a page reload

---

### Requirement 10: Backend API and AI Integration

**User Story:** As a developer, I want a clean Node.js/Express backend with structured Claude API calls, so that the system is maintainable and deployable.

#### Acceptance Criteria

1. THE System SHALL use Node.js with Express for the backend API
2. THE System SHALL use the Anthropic Claude API (model: claude-sonnet-4-20250514) for all AI operations: resume parsing, question generation, answer evaluation, and report generation
3. EVERY Claude API call SHALL use a structured system prompt that explicitly defines the expected output format
4. EVERY Claude API call for scoring SHALL return a valid JSON response conforming to the defined scoring schema
5. THE System SHALL be structured as a single repository containing both frontend and backend code
6. THE System SHALL include a README with setup instructions and a placeholder for a demo video link
