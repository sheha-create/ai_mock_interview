import { ChangeEvent, FormEvent, useRef, useState } from 'react';

// ─── Types ───────────────────────────────────────────────────────────────────

type Difficulty = 'easy' | 'medium' | 'hard';
type QuestionType = 'technical' | 'conceptual' | 'behavioral' | 'scenario-based';

export interface Question {
  id: string;
  text: string;
  domain: string;
  difficulty: Difficulty;
  type: QuestionType;
  timeLimitSeconds: number;
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

interface SetupFormProps {
  onSetupComplete: (sessionId: string, firstQuestion: Question) => void;
}

// ─── Loading steps ────────────────────────────────────────────────────────────

const LOADING_STEPS = [
  'Parsing your resume…',
  'Analysing job description…',
  'Mapping skill domains…',
  'Generating personalised questions…',
  'Almost ready…',
];

// ─── Component ───────────────────────────────────────────────────────────────

export default function SetupForm({ onSetupComplete }: SetupFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [jobDescription, setJobDescription] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    setSubmitError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) { setSelectedFile(null); return; }
    if (file.type !== 'application/pdf') {
      setFileError('Only PDF files are accepted.');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError('File exceeds the 10 MB limit.');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSelectedFile(file);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitError(null);
    if (!selectedFile) { setFileError('Please select a PDF resume.'); return; }
    if (!jobDescription.trim()) { setSubmitError('Please enter a job description.'); return; }

    const formData = new FormData();
    formData.append('resume', selectedFile);
    formData.append('jobDescription', jobDescription.trim());

    setIsLoading(true);
    setLoadingStep(0);

    // Cycle through loading steps for UX feedback
    const stepInterval = setInterval(() => {
      setLoadingStep(prev => Math.min(prev + 1, LOADING_STEPS.length - 1));
    }, 4000);

    try {
      const response = await fetch('/api/setup', { method: 'POST', body: formData });
      if (!response.ok) {
        let message = `Setup failed (HTTP ${response.status}).`;
        try { const b = await response.json() as { error?: string }; if (b.error) message = b.error; } catch {}
        setSubmitError(message);
        return;
      }
      const data = await response.json() as { sessionId: string; firstQuestion: Question };
      onSetupComplete(data.sessionId, data.firstQuestion);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      clearInterval(stepInterval);
      setIsLoading(false);
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.15) 0%, #0f0f1a 70%)' }}>
        <div className="text-center animate-fade-in">
          {/* Animated logo mark */}
          <div className="relative mx-auto mb-8 w-20 h-20">
            <div className="absolute inset-0 rounded-full border-2 border-indigo-500/30 animate-ping" />
            <div className="absolute inset-2 rounded-full border-2 border-purple-500/50 animate-pulse" />
            <div className="absolute inset-0 flex items-center justify-center">
              <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Preparing Your Interview</h2>
          <p className="text-indigo-300 text-sm mb-8 animate-pulse">{LOADING_STEPS[loadingStep]}</p>
          {/* Progress dots */}
          <div className="flex items-center justify-center gap-2">
            {LOADING_STEPS.map((_, i) => (
              <div key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i <= loadingStep ? 'w-6 bg-indigo-500' : 'w-1.5 bg-white/20'}`} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.2) 0%, #0f0f1a 65%)' }}>
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4 max-w-6xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="font-bold text-white text-sm tracking-tight">InterviewAI</span>
        </div>
        <div className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium" style={{ background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc' }}>
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          AI-Powered
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 pt-12 pb-20">
        {/* Hero */}
        <div className="text-center mb-16 animate-slide-up">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold mb-6" style={{ background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.25)', color: '#a5b4fc' }}>
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
            Adaptive · Personalised · AI-Evaluated
          </div>
          <h1 className="text-5xl sm:text-6xl font-extrabold text-white leading-tight mb-4">
            Ace Your Next<br />
            <span className="gradient-text">Technical Interview</span>
          </h1>
          <p className="text-lg text-white/50 max-w-xl mx-auto leading-relaxed">
            Upload your resume, paste the job description, and get a fully adaptive mock interview with real-time AI scoring and a detailed performance report.
          </p>
        </div>

        {/* Feature pills */}
        <div className="flex flex-wrap justify-center gap-3 mb-14">
          {['8–12 Adaptive Questions', 'Real-time Scoring', 'Difficulty Adjustment', 'Hiring Verdict', 'Skill Breakdown'].map(f => (
            <span key={f} className="px-4 py-1.5 rounded-full text-xs font-medium text-white/60" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>{f}</span>
          ))}
        </div>

        {/* Form card */}
        <div className="max-w-2xl mx-auto animate-slide-up" style={{ animationDelay: '0.1s' }}>
          <div className="rounded-3xl p-8" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(20px)' }}>
            <h2 className="text-xl font-bold text-white mb-1">Start Your Session</h2>
            <p className="text-sm text-white/40 mb-8">Takes about 20–30 minutes to complete</p>

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* Resume upload */}
              <div>
                <label className="block text-sm font-semibold text-white/80 mb-2">
                  Resume <span className="text-red-400">*</span>
                </label>
                <div
                  className="relative rounded-xl p-6 text-center cursor-pointer transition-all duration-200"
                  style={{ background: 'rgba(255,255,255,0.03)', border: `2px dashed ${fileError ? 'rgba(239,68,68,0.5)' : selectedFile ? 'rgba(99,102,241,0.5)' : 'rgba(255,255,255,0.12)'}` }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handleFileChange}
                    className="sr-only"
                    aria-label="Upload PDF resume"
                  />
                  {selectedFile ? (
                    <div className="flex items-center justify-center gap-3">
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: 'rgba(99,102,241,0.2)' }}>
                        <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-semibold text-white">{selectedFile.name}</p>
                        <p className="text-xs text-white/40">{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                      </div>
                      <div className="ml-auto w-6 h-6 rounded-full flex items-center justify-center" style={{ background: 'rgba(34,197,94,0.2)' }}>
                        <svg className="w-3.5 h-3.5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: 'rgba(99,102,241,0.1)' }}>
                        <svg className="w-6 h-6 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                      </div>
                      <p className="text-sm font-medium text-white/70">Drop your PDF here or <span className="text-indigo-400">browse</span></p>
                      <p className="text-xs text-white/30 mt-1">PDF only · max 10 MB</p>
                    </>
                  )}
                </div>
                {fileError && <p role="alert" className="mt-2 text-xs text-red-400 flex items-center gap-1"><svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>{fileError}</p>}
              </div>

              {/* Job description */}
              <div>
                <label htmlFor="job-description" className="block text-sm font-semibold text-white/80 mb-2">
                  Job Description <span className="text-red-400">*</span>
                </label>
                <textarea
                  id="job-description"
                  value={jobDescription}
                  onChange={e => { setJobDescription(e.target.value); if (submitError) setSubmitError(null); }}
                  rows={7}
                  placeholder="Paste the full job description here — the more detail, the better your interview will be tailored…"
                  className="input-field resize-none"
                  style={{ lineHeight: '1.6' }}
                />
                <p className="mt-1.5 text-xs text-white/25">{jobDescription.length} characters</p>
              </div>

              {/* Error */}
              {submitError && (
                <div role="alert" className="flex items-start gap-3 rounded-xl px-4 py-3 text-sm" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: '#fca5a5' }}>
                  <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                  {submitError}
                </div>
              )}

              {/* Submit */}
              <button type="submit" className="btn-primary w-full py-3.5 text-base">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Launch Interview Session
              </button>
            </form>
          </div>

          {/* Trust indicators */}
          <div className="flex items-center justify-center gap-6 mt-6 text-xs text-white/25">
            <span className="flex items-center gap-1.5"><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>Secure & Private</span>
            <span className="flex items-center gap-1.5"><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>AI-Powered Evaluation</span>
            <span className="flex items-center gap-1.5"><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>~25 min session</span>
          </div>
        </div>
      </div>
    </div>
  );
}
