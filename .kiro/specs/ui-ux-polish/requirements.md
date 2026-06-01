# Requirements Document

## Introduction

This document specifies the UI/UX polish requirements for the AI-powered mock interview platform. The platform is a full-stack TypeScript application (React + Vite + Tailwind CSS client, Express server) that is currently functional but needs production-ready polish before deployment. The improvements cover visual consistency, responsive design, loading and error states, accessibility, performance, navigation flow, edge-case handling, and production build correctness.

## Glossary

- **App**: The full-stack AI mock interview platform (client + server).
- **Client**: The React + Vite + Tailwind CSS front-end application.
- **SetupForm**: The landing page component where users upload a resume and paste a job description.
- **InterviewPage**: The page that orchestrates the question-and-answer session.
- **QuestionCard**: The component that displays a single interview question and collects the user's answer.
- **CountdownTimer**: The SVG ring timer component shown during each question.
- **ReportPage**: The final performance report page shown after the session ends.
- **Skeleton_Loader**: A placeholder UI element that mimics the shape of content while it is loading.
- **Reduced_Motion**: The `prefers-reduced-motion` CSS media query / user preference that disables non-essential animations.
- **Focus_Trap**: A mechanism that constrains keyboard focus within a modal or dialog while it is open.
- **ARIA**: Accessible Rich Internet Applications — a set of HTML attributes that improve screen-reader accessibility.
- **Confirmation_Dialog**: A modal overlay that asks the user to confirm a destructive or navigation action.
- **Toast**: A brief, non-blocking notification message that appears and auto-dismisses.
- **Production_Build**: The output of `npm run build` at the workspace root, producing optimised client assets and compiled server code.

---

## Requirements

### Requirement 1: Visual Polish and Consistency

**User Story:** As a user, I want a visually consistent and polished interface, so that the app feels professional and trustworthy.

#### Acceptance Criteria

1. THE Client SHALL apply uniform spacing using an 8 px base grid across all components (SetupForm, QuestionCard, InterviewPage, ReportPage).
2. THE Client SHALL define and apply a consistent typographic scale: display (48–64 px), heading (24–32 px), subheading (18–20 px), body (14–16 px), caption (12 px).
3. WHEN a user hovers over any interactive element (button, link, upload zone, skill bar), THE Client SHALL apply a visible hover state within 150 ms.
4. WHEN a user focuses any interactive element via keyboard, THE Client SHALL display a visible focus ring that meets WCAG 2.1 AA contrast requirements.
5. THE Client SHALL use consistent border-radius tokens: small (8 px), medium (12 px), large (16 px), extra-large (24 px), pill (9999 px).
6. THE Client SHALL apply consistent glassmorphism card styles (backdrop-blur, semi-transparent background, subtle border) across all card surfaces.
7. WHEN the SetupForm file upload zone is hovered or drag-targeted, THE Client SHALL apply a highlighted border and background state to indicate interactivity.

---

### Requirement 2: Responsive Design

**User Story:** As a user on any device, I want the layout to adapt to my screen size, so that I can use the app comfortably on mobile, tablet, and desktop.

#### Acceptance Criteria

1. THE Client SHALL render all pages without horizontal overflow on viewports from 320 px to 1440 px wide.
2. THE SetupForm SHALL stack its hero text, feature pills, and form card in a single column on viewports narrower than 640 px.
3. THE QuestionCard SHALL display the question header badges and CountdownTimer in a wrapping flex row that does not overflow on viewports narrower than 400 px.
4. THE ReportPage SHALL display the score ring, category label, and hiring verdict in a single centred column on viewports narrower than 640 px.
5. THE Client SHALL use fluid typography (clamp or responsive Tailwind variants) so that heading sizes scale gracefully between 320 px and 1440 px.
6. WHEN the viewport is narrower than 640 px, THE Client SHALL reduce horizontal padding to a minimum of 16 px on all page containers.
7. THE Client SHALL ensure touch targets for all interactive elements are at least 44 × 44 px on mobile viewports.

---

### Requirement 3: Loading and Error States

**User Story:** As a user, I want clear feedback during loading and meaningful error messages when something goes wrong, so that I always know what the app is doing.

#### Acceptance Criteria

1. WHEN the ReportPage is fetching the report, THE Client SHALL display Skeleton_Loaders that match the shape of the score ring, skill bars, and text sections.
2. WHEN the SetupForm is submitting, THE Client SHALL display the existing animated loading screen with step indicators.
3. WHEN an API call fails, THE Client SHALL display an error message that includes the failure reason and a retry action.
4. WHEN the ReportPage fails to load the report, THE Client SHALL display a retry button that re-fetches the report without a full page reload.
5. WHEN the InterviewPage fails to submit an answer, THE Client SHALL display an inline error with a retry button that re-submits the same answer.
6. WHEN a network request is in-flight, THE Client SHALL disable the relevant submit button and show a loading spinner to prevent duplicate submissions.
7. IF the SetupForm file upload fails validation, THEN THE Client SHALL display an inline error message adjacent to the upload zone within 100 ms of the invalid action.

---

### Requirement 4: Accessibility

**User Story:** As a user who relies on assistive technology or keyboard navigation, I want the app to be fully navigable and understandable, so that I can complete an interview session without a mouse.

#### Acceptance Criteria

1. THE Client SHALL provide descriptive `aria-label` or `aria-labelledby` attributes on all interactive elements that lack visible text labels.
2. THE CountdownTimer SHALL announce remaining time to screen readers via `aria-live="polite"` at 60-second, 45-second, and 20-second thresholds.
3. WHEN a new question is displayed, THE Client SHALL move keyboard focus to the QuestionCard heading or the answer textarea.
4. WHEN the Confirmation_Dialog is open, THE Client SHALL trap keyboard focus within the dialog until it is dismissed.
5. THE Client SHALL ensure all text and interactive elements meet WCAG 2.1 AA colour contrast ratio (4.5:1 for normal text, 3:1 for large text and UI components).
6. THE Client SHALL provide a visible skip-to-main-content link as the first focusable element on each page.
7. WHEN the SetupForm file upload zone receives keyboard focus, THE Client SHALL allow the user to open the file picker by pressing Enter or Space.
8. THE ReportPage score ring SVG SHALL include an `aria-label` that states the numeric score and category label for screen readers.

---

### Requirement 5: Performance and Animation

**User Story:** As a user, I want the app to load quickly and animate smoothly, so that the experience feels fast and responsive.

#### Acceptance Criteria

1. WHERE Reduced_Motion is enabled, THE Client SHALL disable or replace all CSS transitions and keyframe animations with instant state changes or simple opacity fades of 150 ms or less.
2. THE Client SHALL lazy-load the InterviewPage and ReportPage route components so that the initial JS bundle does not include their code.
3. THE Client SHALL configure Vite to split vendor dependencies (React, ReactDOM) into a separate chunk from application code.
4. WHEN the CountdownTimer is not visible (question submitted or session ended), THE Client SHALL cancel its `setInterval` to prevent memory leaks.
5. THE Client SHALL use `will-change: transform` only on elements that are actively animating, and remove it after the animation completes.
6. THE Client SHALL ensure the Lighthouse performance score for the initial page load is 80 or above in production mode.

---

### Requirement 6: Navigation and UX Flow

**User Story:** As a user, I want smooth navigation between interview stages and protection against accidental data loss, so that I stay in control of my session.

#### Acceptance Criteria

1. WHEN the user is on the ReportPage, THE Client SHALL display a "Start New Interview" button that resets application state and navigates to the SetupForm without a full page reload.
2. WHEN the user attempts to navigate away from the InterviewPage (browser back, close tab, or a provided exit button), THE Client SHALL display a Confirmation_Dialog warning that progress will be lost.
3. WHEN the user confirms exit from the Confirmation_Dialog, THE Client SHALL navigate to the SetupForm and reset all session state.
4. WHEN the user cancels the Confirmation_Dialog, THE Client SHALL return focus to the InterviewPage and resume the session.
5. THE App SHALL pass the `onRestart` callback from ReportPage through App state so that restarting does not require `window.location.reload()`.
6. WHEN the session ends normally, THE Client SHALL transition from InterviewPage to ReportPage with a fade animation.

---

### Requirement 7: Empty and Edge-Case States

**User Story:** As a user who receives a report with partial data, I want the app to handle missing sections gracefully, so that I never see broken or empty UI.

#### Acceptance Criteria

1. WHEN the report contains zero strengths, THE ReportPage SHALL display a placeholder message: "No specific strengths identified — keep practising!" instead of an empty list.
2. WHEN the report contains zero weaknesses, THE ReportPage SHALL display a placeholder message: "No significant weaknesses identified — great performance!" instead of an empty list.
3. WHEN the report contains zero skill breakdown entries, THE ReportPage SHALL display a placeholder message: "Skill breakdown unavailable for this session." instead of an empty section.
4. WHEN the report `readinessScore` is 0, THE ReportPage SHALL render the score ring at 0% fill without visual glitches.
5. WHEN the report `readinessScore` is 100, THE ReportPage SHALL render the score ring at 100% fill without visual glitches.
6. IF the `improvementSuggestions` array does not contain an entry matching a weakness area, THEN THE ReportPage SHALL render the weakness card without the "How to Improve" section rather than showing an empty block.
7. WHEN the SetupForm job description field contains only whitespace, THE Client SHALL treat it as empty and display a validation error.

---

### Requirement 8: Production Build

**User Story:** As a developer, I want `npm run build` to succeed and the app to run correctly in production mode, so that I can deploy with confidence.

#### Acceptance Criteria

1. WHEN `npm run build` is executed at the workspace root, THE App SHALL compile both the client (Vite) and server (TypeScript) without errors or warnings that block the build.
2. WHEN the server is started with `NODE_ENV=production`, THE App SHALL serve the Vite-built client assets from `client/dist` and respond to all API routes correctly.
3. THE Client build SHALL produce a `dist/index.html` that references hashed asset filenames for cache-busting.
4. THE Server build SHALL produce a `dist/index.js` that can be executed with `node dist/index.js` without additional compilation steps.
5. WHEN the production server receives a request for a non-API route, THE Server SHALL serve `client/dist/index.html` to support client-side routing.
6. THE Client build SHALL not include source maps in the production output unless explicitly configured.
7. WHEN environment variables are missing at server startup, THE Server SHALL log a descriptive warning and fall back to safe defaults rather than crashing.
