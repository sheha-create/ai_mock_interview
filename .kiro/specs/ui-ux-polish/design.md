# Design Document: UI/UX Polish

## Overview

This document describes the technical design for making the AI mock interview platform production-ready. The work is purely front-end and build-tooling — no new API endpoints are needed. The changes touch every client component and page, plus Tailwind config, Vite config, and minor server hardening for production serving.

The guiding principle is **incremental enhancement**: every change builds on the existing dark-theme glassmorphism design system rather than replacing it. We introduce a small set of design tokens, a shared component library, and systematic accessibility/responsiveness passes across all pages.

---

## Architecture

The client remains a single-page React application with state-based routing in `App.tsx`. The key architectural additions are:

1. **Design token layer** — CSS custom properties and Tailwind config extensions that encode spacing, typography, radius, and colour tokens.
2. **Shared UI primitives** — `Button`, `Card`, `SkeletonBlock`, `ConfirmDialog`, `Toast` components extracted into `client/src/components/ui/`.
3. **Lazy-loaded routes** — `InterviewPage` and `ReportPage` wrapped in `React.lazy` + `Suspense` with skeleton fallbacks.
4. **Reduced-motion utility** — a `useReducedMotion` hook that reads `prefers-reduced-motion` and gates all animations.
5. **App-level restart flow** — `onRestart` callback threaded from `ReportPage` → `App` to reset state without `window.location.reload()`.
6. **`useBeforeUnload` hook** — intercepts browser navigation away from `InterviewPage` and shows a `ConfirmDialog`.

```
client/src/
├── components/
│   ├── ui/
│   │   ├── Button.tsx          # Replaces inline btn-primary usage
│   │   ├── Card.tsx            # Glassmorphism card wrapper
│   │   ├── SkeletonBlock.tsx   # Animated skeleton placeholder
│   │   ├── ConfirmDialog.tsx   # Focus-trapped confirmation modal
│   │   └── Toast.tsx           # Auto-dismissing notification
│   ├── SetupForm.tsx           # Enhanced with drag-and-drop, a11y
│   ├── QuestionCard.tsx        # Enhanced with focus management
│   └── CountdownTimer.tsx      # Enhanced with aria-live announcements
├── hooks/
│   ├── useReducedMotion.ts     # prefers-reduced-motion hook
│   └── useBeforeUnload.ts      # beforeunload / back-navigation guard
├── pages/
│   ├── InterviewPage.tsx       # Enhanced with exit guard
│   └── ReportPage.tsx          # Enhanced with skeletons, empty states, restart
└── App.tsx                     # Lazy loading, onRestart wiring
```

---

## Components and Interfaces

### Design Tokens (tailwind.config.js + index.css)

```ts
// Spacing: 8px base grid — 1=8px, 2=16px, 3=24px, 4=32px, 6=48px, 8=64px
// Radius tokens added to Tailwind theme:
//   rounded-sm  → 8px
//   rounded-md  → 12px
//   rounded-lg  → 16px
//   rounded-xl  → 24px
//   rounded-2xl → 32px (existing)
//   rounded-full → 9999px

// Typography scale (Tailwind fontSize extensions):
//   text-display → clamp(2.5rem, 5vw, 4rem)   // hero headings
//   text-heading → clamp(1.5rem, 3vw, 2rem)    // section headings
//   text-body    → 0.9375rem (15px)             // default body
//   text-caption → 0.75rem  (12px)              // labels, metadata
```

CSS custom properties in `index.css`:
```css
:root {
  --color-surface:   rgba(255,255,255,0.04);
  --color-border:    rgba(255,255,255,0.08);
  --color-surface-hover: rgba(255,255,255,0.07);
  --blur-glass:      20px;
  --radius-card:     24px;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.15s !important;
  }
}
```

### `useReducedMotion` hook

```ts
// client/src/hooks/useReducedMotion.ts
export function useReducedMotion(): boolean {
  // Returns true when prefers-reduced-motion: reduce is active
  // Uses matchMedia + event listener for live updates
}
```

### `useBeforeUnload` hook

```ts
// client/src/hooks/useBeforeUnload.ts
export function useBeforeUnload(enabled: boolean): void {
  // When enabled=true:
  //   - Adds window 'beforeunload' listener (browser tab close / refresh)
  //   - Adds popstate listener (browser back button)
  // Cleans up listeners on unmount or when enabled changes to false
}
```

### `SkeletonBlock` component

```tsx
interface SkeletonBlockProps {
  className?: string;   // width/height via Tailwind
  rounded?: string;     // border-radius variant
}
// Renders a div with shimmer animation
// Animation is disabled when useReducedMotion() === true (simple opacity pulse instead)
```

### `ConfirmDialog` component

```tsx
interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;   // default: "Leave"
  cancelLabel?: string;    // default: "Stay"
  onConfirm: () => void;
  onCancel: () => void;
}
// Renders a modal overlay with focus trap
// First focusable element receives focus on open
// Escape key triggers onCancel
// aria-modal="true", role="dialog", aria-labelledby pointing to title
```

### `Button` component

```tsx
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}
// Wraps existing btn-primary CSS class
// Adds loading spinner state, disabled handling, size variants
// Always has visible focus ring (focus-visible:ring-2)
```

### `SetupForm` enhancements

- Drag-and-drop: `onDragOver`, `onDragLeave`, `onDrop` handlers on the upload zone div; visual highlight state via `isDragOver` boolean.
- Keyboard upload: `onKeyDown` on the upload zone div — Enter/Space triggers `fileInputRef.current?.click()`.
- `aria-describedby` on the file input pointing to the error message element.
- Whitespace-only job description validation before submit.
- Touch target: upload zone minimum height 80 px; submit button minimum height 48 px.

### `QuestionCard` enhancements

- `useEffect` to focus the answer `<textarea>` when a new question mounts (via `textareaRef.current?.focus()`).
- Header badges wrap with `flex-wrap` to prevent overflow on narrow viewports.
- Answer textarea minimum height 120 px on mobile.

### `CountdownTimer` enhancements

- `useRef` to track last announced threshold (60 s, 45 s, 20 s).
- Separate `aria-live="assertive"` visually-hidden `<span>` that updates only at thresholds (not every second).
- `useReducedMotion` gates the `animate-pulse` class on the urgent state.

### `InterviewPage` enhancements

- Imports `useBeforeUnload` hook; passes `enabled={!sessionEnded}`.
- Renders `ConfirmDialog` when `showExitConfirm` state is true.
- Adds an "Exit Interview" ghost button in the top nav.
- Inline error on answer failure includes a "Retry" button that re-calls `handleAnswerSubmit` with the last answer.

### `ReportPage` enhancements

- Skeleton loading state: renders `SkeletonBlock` components matching the layout of score ring, skill bars, and text sections.
- Empty state guards for strengths, weaknesses, skill breakdown (per Requirement 7).
- "Start New Interview" button calls `onRestart` prop.
- Retry button on error calls `fetchReport()` directly (no page reload).

### `App.tsx` enhancements

```tsx
// Lazy-loaded pages
const InterviewPage = React.lazy(() => import('./pages/InterviewPage'));
const ReportPage    = React.lazy(() => import('./pages/ReportPage'));

// onRestart handler resets all state to initial values
function handleRestart() {
  setView('setup');
  setInterviewState(null);
  setReportSessionId(null);
}

// ReportPage receives onRestart prop
<ReportPage sessionId={reportSessionId} onRestart={handleRestart} />
```

---

## Data Models

No new data models are introduced. The existing types (`Question`, `FinalReport`, `AnswerResponse`) are unchanged. The following additions are purely UI state:

```ts
// App.tsx additions
type View = 'setup' | 'interview' | 'report'; // unchanged

// InterviewPage additions
interface InterviewPageProps {
  // ... existing props
  // no new props needed; exit guard is internal state
}

// ReportPage additions
interface ReportPageProps {
  sessionId: string;
  onRestart: () => void;   // NEW — replaces window.location.reload()
}

// ConfirmDialog state (InterviewPage internal)
const [showExitConfirm, setShowExitConfirm] = useState(false);
const [pendingExit, setPendingExit] = useState(false);
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Reduced-motion disables long animations

*For any* component rendered when `prefers-reduced-motion: reduce` is active, no CSS animation or transition with a duration greater than 150 ms should be applied.

**Validates: Requirements 5.1**

---

### Property 2: Empty-state rendering for strengths

*For any* `FinalReport` object where `strengths` is an empty array, the rendered ReportPage output should contain the placeholder text "No specific strengths identified" and should not contain an empty `<ul>` element.

**Validates: Requirements 7.1**

---

### Property 3: Empty-state rendering for weaknesses

*For any* `FinalReport` object where `weaknesses` is an empty array, the rendered ReportPage output should contain the placeholder text "No significant weaknesses identified" and should not contain an empty `<ul>` element.

**Validates: Requirements 7.2**

---

### Property 4: Empty-state rendering for skill breakdown

*For any* `FinalReport` object where `skillBreakdown` is an empty array, the rendered ReportPage output should contain the placeholder text "Skill breakdown unavailable" and should not render any skill bar elements.

**Validates: Requirements 7.3**

---

### Property 5: Score ring boundary correctness

*For any* `readinessScore` value in the range [0, 100], the computed `strokeDashoffset` of the score ring SVG circle should be a finite number in the range [0, circumference] with no visual glitch (NaN, negative, or overflow).

**Validates: Requirements 7.4, 7.5**

---

### Property 6: Whitespace job description rejected

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), submitting the SetupForm should be rejected with a validation error and the form should not call `fetch`.

**Validates: Requirements 7.7**

---

### Property 7: Skeleton loader shape coverage

*For any* loading state of ReportPage, the number of `SkeletonBlock` elements rendered should be greater than zero and each should have non-zero width and height dimensions.

**Validates: Requirements 3.1**

---

### Property 8: ConfirmDialog focus trap

*For any* open `ConfirmDialog`, all Tab and Shift+Tab key events should cycle focus only among the dialog's focusable children and should not move focus outside the dialog.

**Validates: Requirements 4.4**

---

## Error Handling

| Scenario | Component | Behaviour |
|---|---|---|
| Setup API failure | SetupForm | Inline error banner with message; loading screen dismissed; form re-enabled |
| Answer submit failure | InterviewPage | Inline error with Retry button; question remains active; timer continues |
| Report fetch failure | ReportPage | Error card with Retry button; no page reload |
| File type/size invalid | SetupForm | Inline error adjacent to upload zone; file input cleared |
| Missing env vars at startup | Server | `console.warn` with variable name; server continues with defaults |
| Non-API route in production | Server | Serves `client/dist/index.html` |

---

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are used. Unit tests cover specific examples, integration points, and edge cases. Property tests verify universal correctness across randomly generated inputs.

### Unit Tests (Vitest + React Testing Library)

- `SkeletonBlock`: renders with correct class names; animation class absent when reduced-motion.
- `ConfirmDialog`: renders title/message; calls `onConfirm`/`onCancel`; Escape triggers cancel.
- `Button`: renders loading spinner when `loading=true`; disabled when `disabled=true`.
- `SetupForm`: rejects empty file; rejects non-PDF; rejects whitespace-only job description; shows inline errors.
- `ReportPage`: renders placeholder for empty strengths; renders placeholder for empty weaknesses; renders placeholder for empty skill breakdown; renders score ring at 0 and 100.
- `CountdownTimer`: calls `onExpire` when timer reaches 0; announces at threshold seconds.
- `useReducedMotion`: returns `true` when media query matches.
- `useBeforeUnload`: adds/removes event listeners based on `enabled` flag.

### Property-Based Tests (fast-check, already in devDependencies)

Each property test runs a minimum of 100 iterations.

**Property 1 — Reduced-motion disables long animations**
- Tag: `Feature: ui-ux-polish, Property 1: reduced-motion disables long animations`
- Generator: arbitrary CSS class strings; mock `matchMedia` returning `reduce`
- Assert: no class with `duration-[^1]` (i.e., > 150 ms) is applied

**Property 2 — Empty strengths placeholder**
- Tag: `Feature: ui-ux-polish, Property 2: empty strengths placeholder`
- Generator: `fc.record({ strengths: fc.constant([]), ...otherFields })`
- Assert: rendered output contains placeholder text; no `<ul>` with zero children

**Property 3 — Empty weaknesses placeholder**
- Tag: `Feature: ui-ux-polish, Property 3: empty weaknesses placeholder`
- Generator: `fc.record({ weaknesses: fc.constant([]), ...otherFields })`
- Assert: rendered output contains placeholder text

**Property 4 — Empty skill breakdown placeholder**
- Tag: `Feature: ui-ux-polish, Property 4: empty skill breakdown placeholder`
- Generator: `fc.record({ skillBreakdown: fc.constant([]), ...otherFields })`
- Assert: rendered output contains placeholder text; no skill bar elements

**Property 5 — Score ring boundary correctness**
- Tag: `Feature: ui-ux-polish, Property 5: score ring boundary correctness`
- Generator: `fc.float({ min: 0, max: 100 })`
- Assert: `strokeDashoffset` is finite, ≥ 0, ≤ circumference

**Property 6 — Whitespace job description rejected**
- Tag: `Feature: ui-ux-polish, Property 6: whitespace job description rejected`
- Generator: `fc.stringOf(fc.constantFrom(' ', '\t', '\n', '\r'))`
- Assert: form validation error shown; `fetch` not called

**Property 7 — Skeleton loader shape coverage**
- Tag: `Feature: ui-ux-polish, Property 7: skeleton loader shape coverage`
- Generator: loading state (boolean true)
- Assert: at least one SkeletonBlock rendered with non-zero dimensions

**Property 8 — ConfirmDialog focus trap**
- Tag: `Feature: ui-ux-polish, Property 8: ConfirmDialog focus trap`
- Generator: arbitrary number of Tab/Shift+Tab key presses (1–20)
- Assert: focus element after each keypress is always within the dialog's focusable children list
