# Implementation Plan: UI/UX Polish

## Overview

Incrementally enhance the existing React + Tailwind client to be production-ready. Each task builds on the previous, ending with full wiring and a passing build. All tasks are TypeScript/React unless noted.

## Tasks

- [x] 1. Design tokens and global styles
  - Extend `client/tailwind.config.js` with radius tokens (sm=8px, md=12px, lg=16px, xl=24px), typography scale (display, heading, body, caption using `clamp()`), and `brand` colour palette already present
  - Add CSS custom properties to `client/src/index.css`: `--color-surface`, `--color-border`, `--color-surface-hover`, `--blur-glass`, `--radius-card`
  - Add `@media (prefers-reduced-motion: reduce)` block to `index.css` that sets `animation-duration: 0.01ms` and `transition-duration: 0.15ms` on all elements
  - Add `pulse-skeleton` keyframe animation to `tailwind.config.js` for skeleton loaders
  - _Requirements: 1.1, 1.2, 1.5, 5.1_

- [ ] 2. Shared UI primitives
  - [x] 2.1 Create `client/src/hooks/useReducedMotion.ts`
    - Implement hook using `window.matchMedia('(prefers-reduced-motion: reduce)')` with a `change` event listener for live updates
    - _Requirements: 5.1_
  - [ ]* 2.2 Write unit test for `useReducedMotion`
    - Test returns `true` when media query matches; `false` otherwise
    - _Requirements: 5.1_
  - [x] 2.3 Create `client/src/hooks/useBeforeUnload.ts`
    - Add/remove `beforeunload` and `popstate` listeners based on `enabled` boolean param; clean up on unmount
    - _Requirements: 6.2_
  - [ ]* 2.4 Write unit test for `useBeforeUnload`
    - Test that listeners are added when `enabled=true` and removed when `enabled=false` or on unmount
    - _Requirements: 6.2_
  - [x] 2.5 Create `client/src/components/ui/SkeletonBlock.tsx`
    - Renders a `div` with shimmer animation; accepts `className` and `rounded` props; disables shimmer (uses opacity pulse) when `useReducedMotion()` is true
    - _Requirements: 3.1_
  - [ ]* 2.6 Write property test for `SkeletonBlock` — Property 7
    - **Property 7: Skeleton loader shape coverage**
    - **Validates: Requirements 3.1**
    - Use `fast-check` to generate arbitrary `className` strings; assert at least one skeleton element is rendered with non-zero dimensions in loading state
    - _Requirements: 3.1_
  - [x] 2.7 Create `client/src/components/ui/ConfirmDialog.tsx`
    - Modal overlay with `role="dialog"`, `aria-modal="true"`, `aria-labelledby`; focus trap cycling Tab/Shift+Tab among focusable children; Escape triggers `onCancel`; first focusable element receives focus on open
    - _Requirements: 4.4, 6.2, 6.3, 6.4_
  - [ ]* 2.8 Write property test for `ConfirmDialog` — Property 8
    - **Property 8: ConfirmDialog focus trap**
    - **Validates: Requirements 4.4**
    - Use `fast-check` to generate arbitrary counts of Tab/Shift+Tab presses (1–20); assert focus element after each keypress is always within the dialog's focusable children
    - _Requirements: 4.4_
  - [x] 2.9 Create `client/src/components/ui/Button.tsx`
    - Wraps `btn-primary` CSS class; supports `variant` (primary/ghost/danger), `size` (sm/md/lg), `loading` (shows spinner), `icon`; always has `focus-visible:ring-2`; minimum height 44px
    - _Requirements: 1.3, 1.4, 2.7_
  - [ ]* 2.10 Write unit tests for `Button`
    - Test loading spinner renders; disabled state; variant class application
    - _Requirements: 1.3, 1.4_

- [ ] 3. Checkpoint — Ensure all tests pass, ask the user if questions arise.

- [ ] 4. Enhance `CountdownTimer`
  - [ ] 4.1 Add threshold announcements to `CountdownTimer`
    - Add a visually-hidden `aria-live="assertive"` `<span>` that updates only at 60 s, 45 s, and 20 s thresholds (tracked via `useRef` to avoid re-announcing)
    - Gate `animate-pulse` on urgent state behind `useReducedMotion()` check
    - _Requirements: 4.2, 5.1_
  - [ ]* 4.2 Write unit tests for `CountdownTimer` threshold announcements
    - Test that the aria-live region updates at 60 s, 45 s, 20 s; test that `onExpire` is called at 0; test interval is cleared on unmount
    - _Requirements: 4.2, 5.4_

- [ ] 5. Enhance `SetupForm`
  - [~] 5.1 Add drag-and-drop and keyboard upload to `SetupForm`
    - Add `onDragOver`, `onDragLeave`, `onDrop` handlers; `isDragOver` state for visual highlight; `onKeyDown` (Enter/Space) on upload zone div to trigger `fileInputRef.current?.click()`; `aria-describedby` on file input pointing to error element; minimum upload zone height 80 px
    - _Requirements: 1.7, 2.7, 4.7_
  - [~] 5.2 Add whitespace validation and skip-to-main link to `SetupForm`
    - Validate `jobDescription.trim() === ''` before submit and show inline error; add `<a href="#main-content" className="sr-only focus:not-sr-only ...">Skip to main content</a>` as first focusable element; add `id="main-content"` to the main form container
    - _Requirements: 4.6, 7.7_
  - [ ]* 5.3 Write property test for whitespace job description — Property 6
    - **Property 6: Whitespace job description rejected**
    - **Validates: Requirements 7.7**
    - Use `fast-check` `fc.stringOf(fc.constantFrom(' ', '\t', '\n', '\r'))` generator; assert form shows validation error and `fetch` is not called
    - _Requirements: 7.7_
  - [ ]* 5.4 Write unit tests for `SetupForm` validation
    - Test rejects non-PDF file; rejects file over 10 MB; rejects empty job description; shows inline errors; loading screen renders with step indicators
    - _Requirements: 3.2, 3.7_

- [ ] 6. Enhance `QuestionCard`
  - [~] 6.1 Add focus management and responsive layout to `QuestionCard`
    - Add `textareaRef` and `useEffect` to focus the answer textarea when a new question mounts; add `flex-wrap` to the header badges row; set minimum textarea height to 120 px on mobile (`min-h-[120px]`); ensure all badge touch targets are at least 44 px
    - _Requirements: 2.3, 2.7, 4.3_
  - [ ]* 6.2 Write property test for focus management — Property (from 4.3)
    - Use `fast-check` to generate arbitrary question objects; assert that after rendering a new question, the textarea element has focus
    - _Requirements: 4.3_

- [ ] 7. Enhance `InterviewPage`
  - [~] 7.1 Add exit guard and retry to `InterviewPage`
    - Import `useBeforeUnload` hook; add `showExitConfirm` state; render `ConfirmDialog` when true; add "Exit Interview" ghost button in top nav that sets `showExitConfirm=true`; on confirm call `onSessionEnd` reset path; on cancel restore focus to the interview content; add retry button to the `apiError` banner that re-calls `handleAnswerSubmit` with the last submitted answer (store in `lastAnswer` ref)
    - _Requirements: 6.2, 6.3, 6.4, 3.5_
  - [ ]* 7.2 Write unit tests for `InterviewPage` exit guard
    - Test that clicking "Exit Interview" shows ConfirmDialog; confirming calls session end; canceling closes dialog
    - _Requirements: 6.2, 6.3, 6.4_

- [ ] 8. Enhance `ReportPage`
  - [~] 8.1 Add skeleton loading state to `ReportPage`
    - Replace the current spinner loading state with `SkeletonBlock` components that match the layout: one circular skeleton for the score ring (w-[136px] h-[136px] rounded-full), three rectangular skeletons for skill bars, two text-line skeletons for the verdict section
    - _Requirements: 3.1_
  - [~] 8.2 Add empty-state guards to `ReportPage`
    - When `strengths.length === 0` render placeholder: "No specific strengths identified — keep practising!"; when `weaknesses.length === 0` render placeholder: "No significant weaknesses identified — great performance!"; when `skillBreakdown.length === 0` render placeholder: "Skill breakdown unavailable for this session."
    - When a weakness has no matching `improvementSuggestions` entry, omit the "How to Improve" section entirely
    - _Requirements: 7.1, 7.2, 7.3, 7.6_
  - [ ]* 8.3 Write property tests for empty states — Properties 2, 3, 4
    - **Property 2: Empty strengths placeholder** — **Validates: Requirements 7.1**
    - **Property 3: Empty weaknesses placeholder** — **Validates: Requirements 7.2**
    - **Property 4: Empty skill breakdown placeholder** — **Validates: Requirements 7.3**
    - Use `fast-check` to generate `FinalReport` objects with empty arrays for each field; assert placeholder text present and no empty list elements
    - _Requirements: 7.1, 7.2, 7.3_
  - [~] 8.4 Fix score ring aria-label and boundary correctness in `ReportPage`
    - Update `ScoreRing` to accept `categoryLabel` prop and set `aria-label={`Readiness score: ${Math.round(score)} out of 100 — ${categoryLabel}`}` on the SVG; ensure `pct = Math.min(Math.max(score, 0), 100)` clamps correctly for 0 and 100
    - _Requirements: 4.8, 7.4, 7.5_
  - [ ]* 8.5 Write property test for score ring — Property 5
    - **Property 5: Score ring boundary correctness**
    - **Validates: Requirements 7.4, 7.5**
    - Use `fast-check` `fc.float({ min: 0, max: 100 })` generator; assert `strokeDashoffset` is finite, ≥ 0, ≤ circumference
    - _Requirements: 7.4, 7.5_
  - [ ]* 8.6 Write property test for score ring aria-label — Property (from 4.8)
    - **Validates: Requirements 4.8**
    - Use `fast-check` to generate arbitrary scores (0–100) and category labels; assert the SVG `aria-label` contains both the numeric score and the category label
    - _Requirements: 4.8_
  - [~] 8.7 Add "Start New Interview" button and retry to `ReportPage`
    - Add `onRestart: () => void` prop to `ReportPageProps`; render a "Start New Interview" button in the report footer that calls `onRestart`; change the error state retry button to call `fetchReport()` directly instead of `window.location.reload()`
    - _Requirements: 3.4, 6.1_
  - [ ]* 8.8 Write unit tests for `ReportPage` restart and retry
    - Test that "Start New Interview" button calls `onRestart`; test that retry button calls fetch (not window.location.reload)
    - _Requirements: 3.4, 6.1_

- [ ] 9. Checkpoint — Ensure all tests pass, ask the user if questions arise.

- [~] 10. Update `App.tsx` — lazy loading and restart wiring
  - Wrap `InterviewPage` and `ReportPage` imports with `React.lazy(() => import(...))` and wrap the rendered views in `<React.Suspense fallback={<PageSkeleton />}>` where `PageSkeleton` renders a centred `SkeletonBlock` spinner
  - Add `handleRestart` function that resets `view`, `interviewState`, and `reportSessionId` to initial values
  - Pass `onRestart={handleRestart}` to `ReportPage`
  - _Requirements: 5.2, 6.1, 6.5_

- [~] 11. Vite and build configuration
  - Update `client/vite.config.ts` to add `build.rollupOptions.output.manualChunks` splitting React/ReactDOM into a `vendor` chunk and app code into a separate chunk; set `build.sourcemap: false` for production
  - Verify `server/src/index.ts` logs a `console.warn` for missing `HUGGINGFACE_API_KEY` env var at startup rather than crashing; add the catch-all `app.get('*', ...)` route for production static serving (already present — verify it is correct)
  - _Requirements: 5.3, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

- [ ] 12. Final checkpoint — Ensure all tests pass and `npm run build` succeeds, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use `fast-check` (already in `client/devDependencies`)
- Unit tests use `vitest` + `@testing-library/react` (vitest already present; add `@testing-library/react` if not installed)
- Checkpoints ensure incremental validation before proceeding
