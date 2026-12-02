import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mic,
  Square,
  Pause,
  Play,
  RotateCcw,
  Upload,
  Link2,
  Sparkles,
  CheckCircle2,
  FileText,
  History,
  Send,
  AlertTriangle,
  ArrowRight,
  Trash2,
  Edit3,
  Plus,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ddsApi } from '../../services/ddsApi';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { formatStatus } from '../../utils/format';

interface ProjectBrief {
  projectTitle: string;
  projectCategory: string;
  projectType: string;
  businessObjective: string;
  problemBeingSolved: string;
  targetAudience: string;
  desiredPlatform: string | null;
  functionalRequirements: string[];
  technicalRequirements: string[];
  mainFeatures: string[];
  optionalFeatures: string[];
  uiUxExpectations: string | null;
  thirdPartyIntegrations: string[];
  requiredDeliverables: string[];
  requiredTechnicalSkills: string[];
  preferredTechnologies: string[];
  budgetMin: number | null;
  budgetMax: number | null;
  currency: string;
  expectedDeadline: string | null;
  estimatedDuration: string | null;
  projectUrgency: string | null;
  maintenanceRequirements: string | null;
  dependencies: string[];
  referenceLinks: string[];
  acceptanceCriteria: string[];
  successCriteria: string[];
  risksAndConstraints: string[];
  unansweredQuestions: string[];
  confidenceByField: Record<string, number>;
  assumptionsRequiringConfirmation: string[];
}

const EMPTY_BRIEF: ProjectBrief = {
  projectTitle: '',
  projectCategory: 'Web & Software Development',
  projectType: 'Web Application',
  businessObjective: '',
  problemBeingSolved: '',
  targetAudience: '',
  desiredPlatform: 'Web',
  functionalRequirements: [],
  technicalRequirements: [],
  mainFeatures: [],
  optionalFeatures: [],
  uiUxExpectations: '',
  thirdPartyIntegrations: [],
  requiredDeliverables: [],
  requiredTechnicalSkills: [],
  preferredTechnologies: [],
  budgetMin: 25000,
  budgetMax: 75000,
  currency: 'INR',
  expectedDeadline: '',
  estimatedDuration: '4 weeks',
  projectUrgency: 'Standard',
  maintenanceRequirements: '',
  dependencies: [],
  referenceLinks: [],
  acceptanceCriteria: [],
  successCriteria: [],
  risksAndConstraints: [],
  unansweredQuestions: [],
  confidenceByField: {},
  assumptionsRequiringConfirmation: [],
};

const listToLines = (arr?: string[]) => (Array.isArray(arr) ? arr.join('\n') : '');
const linesToList = (s: string) =>
  s
    .split(/\n|,/)
    .map((x) => x.trim())
    .filter(Boolean);

const MAX_RECORDING_SECONDS = 300; // 5 minutes per recording

export const StartProjectPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [session, setSession] = useState<any | null>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [pastSessions, setPastSessions] = useState<any[]>([]);
  const [loadingSession, setLoadingSession] = useState(false);

  // Voice & Input state
  const [consentRecorded, setConsentRecorded] = useState(false);
  const [languageHint, setLanguageHint] = useState('English');
  const [preferredChannel, setPreferredChannel] = useState<'AUTO' | 'INTERNAL_STAFF' | 'FREELANCER'>('AUTO');
  const [transcriptText, setTranscriptText] = useState('');
  const [transcriptView, setTranscriptView] = useState<'edited' | 'original'>('edited');
  const [linkInput, setLinkInput] = useState('');
  const [referenceLinks, setReferenceLinks] = useState<string[]>([]);

  // MediaRecorder state
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused' | 'recorded'>('idle');
  const [recSeconds, setRecSeconds] = useState(0);
  const [transcribeFailed, setTranscribeFailed] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  // Brief & Workflow state
  const [briefDraft, setBriefDraft] = useState<ProjectBrief>(EMPTY_BRIEF);
  const [aiSummaryDraft, setAiSummaryDraft] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [clarifyAnswer, setClarifyAnswer] = useState('');
  const [showVersions, setShowVersions] = useState(false);
  const [confirmedResult, setConfirmedResult] = useState<{ project: any; matching: any } | null>(null);

  // Busy & Feedback state
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [clarifying, setClarifying] = useState(false);
  const [savingBrief, setSavingBrief] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);

  const hydrateSession = (s: any, vers: any[] = []) => {
    setSession(s);
    setVersions(vers);
    setConsentRecorded(Boolean(s.consentRecorded));
    setLanguageHint(s.detectedLanguage || 'English');
    setPreferredChannel(s.preferredChannel || 'AUTO');
    setTranscriptText(s.customerEditedTranscript || s.cleanedTranscript || s.originalTranscript || '');
    setReferenceLinks(Array.isArray(s.referenceLinks) ? s.referenceLinks : []);
    if (s.brief) {
      setBriefDraft({ ...EMPTY_BRIEF, ...s.brief });
    }
    setAiSummaryDraft(s.aiSummary || '');
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    const sid = searchParams.get('sessionId');
    setLoadingSession(true);
    Promise.all([
      ddsApi.listIntakeSessions().catch(() => []),
      sid ? ddsApi.getIntakeSession(sid).catch(() => null) : Promise.resolve(null),
    ])
      .then(([list, detail]) => {
        setPastSessions(Array.isArray(list) ? list : []);
        if (detail?.session) {
          hydrateSession(detail.session, detail.versions || []);
        }
      })
      .finally(() => setLoadingSession(false));
  }, [isAuthenticated, searchParams]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const ensureSession = async (): Promise<any> => {
    if (session) return session;
    const created = await ddsApi.createIntakeSession({
      preferredChannel,
      consentRecorded,
      detectedLanguage: languageHint,
      originalTranscript: transcriptText,
      referenceLinks,
    });
    setSession(created);
    setSearchParams({ sessionId: created.id }, { replace: true });
    return created;
  };

  const drawWaveform = (analyser: AnalyserNode) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);
      analyser.getByteTimeDomainData(dataArray);
      ctx.fillStyle = '#4C1D95';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#A78BFA';
      ctx.beginPath();
      const sliceWidth = canvas.width / bufferLength;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * canvas.height) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
    };
    loop();
  };

  const startRecording = async () => {
    setMicError(null);
    setErrorMsg(null);
    if (!consentRecorded) {
      setMicError('Please confirm voice recording & AI processing consent before starting the microphone.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('Your browser does not support microphone capture. Please type your requirements below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const actx = new AudioCtx();
        audioCtxRef.current = actx;
        const src = actx.createMediaStreamSource(stream);
        const analyser = actx.createAnalyser();
        analyser.fftSize = 1024;
        src.connect(analyser);
        drawWaveform(analyser);
      }

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setAudioBlob(blob);
        setAudioPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        setRecState('recorded');
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start(300);
      setRecSeconds(0);
      setRecState('recording');
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch (err: any) {
      setMicError(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. You can enable microphone access in browser settings or type your requirements directly below.'
          : err?.message || 'Unable to access microphone. Please type your requirements below.'
      );
    }
  };

  const pauseOrResumeRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (recState === 'recording' && rec.state === 'recording') {
      rec.pause();
      setRecState('paused');
      if (timerRef.current) window.clearInterval(timerRef.current);
    } else if (recState === 'paused' && rec.state === 'paused') {
      rec.resume();
      setRecState('recording');
      timerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    }
  };

  const stopRecording = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const resetRecording = () => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioBlob(null);
    setAudioPreviewUrl(null);
    setRecSeconds(0);
    setTranscribeFailed(false);
    setRecState('idle');
  };

  useEffect(() => {
    if (recState === 'recording' && recSeconds >= MAX_RECORDING_SECONDS) {
      stopRecording();
      setSuccessMsg('Maximum recording length of 5 minutes reached. Your recording was stopped and is ready to transcribe.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recSeconds, recState]);

  const handleTranscribeAudio = async () => {
    if (!audioBlob) return;
    setUploadingAudio(true);
    setTranscribeFailed(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const active = await ensureSession();
      const res: any = await ddsApi.uploadIntakeAudio(active.id, audioBlob, {
        consentRecorded: true,
        languageHint,
        durationSeconds: recSeconds,
      });
      hydrateSession(res.session, versions);
      setSuccessMsg(`Voice recording uploaded and transcribed (${res.session.detectedLanguage || languageHint}).`);
    } catch (err: any) {
      if (err?.code === 'AI_NOT_CONFIGURED') {
        setManualMode(true);
        setErrorMsg(
          'Your voice audio was securely saved, but automated AI transcription requires GEMINI_API_KEY on the server. Please type or paste your requirements below and use the Manual Brief Builder.'
        );
      } else {
        setTranscribeFailed(true);
        setErrorMsg(
          `${err?.message || 'Failed to upload or transcribe audio.'} Your recording is still here — press "Retry Transcription" to try again.`
        );
      }
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleAddLink = async () => {
    const trimmed = linkInput.trim();
    if (!trimmed) return;
    const nextLinks = Array.from(new Set([...referenceLinks, trimmed]));
    setReferenceLinks(nextLinks);
    setLinkInput('');
    if (session) {
      try {
        const updated = await ddsApi.updateIntakeTranscript(session.id, { referenceLinks: nextLinks });
        setSession(updated);
      } catch {
        // non-blocking
      }
    }
  };

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setErrorMsg(null);
    try {
      const active = await ensureSession();
      const res: any = await ddsApi.uploadIntakeAttachment(active.id, file);
      hydrateSession(res.session, versions);
      setSuccessMsg(`Attached "${file.name}" to this intake session.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to upload reference attachment.');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleGenerateBrief = async () => {
    if (transcriptText.trim().length < 15) {
      setErrorMsg('Please record your voice or enter at least a few sentences describing your project.');
      return;
    }
    setGeneratingBrief(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const active = await ensureSession();
      await ddsApi.updateIntakeTranscript(active.id, {
        customerEditedTranscript: transcriptText,
        referenceLinks,
        preferredChannel,
      });
      const updated = await ddsApi.generateIntakeBrief(active.id, transcriptText);
      const refreshed = await ddsApi.getIntakeSession(active.id);
      hydrateSession(refreshed.session || updated, refreshed.versions || []);
      setManualMode(false);
      setSuccessMsg('Structured project brief generated from your requirements.');
    } catch (err: any) {
      if (err?.code === 'AI_NOT_CONFIGURED') {
        setManualMode(true);
        setBriefDraft((prev) => ({
          ...prev,
          projectTitle: prev.projectTitle || 'Custom Software Project',
          businessObjective: prev.businessObjective || transcriptText.trim(),
        }));
        setErrorMsg(
          'AI brief generation requires GEMINI_API_KEY in the server environment. You can complete and confirm your structured brief below using the Manual Brief Builder.'
        );
      } else {
        setErrorMsg(err?.message || 'Unable to generate AI project brief.');
      }
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleClarify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !clarifyAnswer.trim()) return;
    setClarifying(true);
    setErrorMsg(null);
    try {
      await ddsApi.clarifyIntakeBrief(session.id, clarifyAnswer.trim());
      const refreshed = await ddsApi.getIntakeSession(session.id);
      hydrateSession(refreshed.session, refreshed.versions || []);
      setClarifyAnswer('');
      setSuccessMsg('Brief updated with your clarification.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to process clarification.');
    } finally {
      setClarifying(false);
    }
  };

  const handleSaveManualBrief = async () => {
    if (!briefDraft.projectTitle.trim()) {
      setErrorMsg('Project Title is required before saving the brief.');
      return;
    }
    if (!isAuthenticated) {
      setAuthPromptReason('Sign in or create a Client account to permanently save your edited Project Brief.');
      return;
    }
    setSavingBrief(true);
    setErrorMsg(null);
    setAuthPromptReason(null);
    try {
      const active = await ensureSession();
      await ddsApi.updateIntakeBriefManually(
        active.id,
        { ...briefDraft, referenceLinks },
        aiSummaryDraft || briefDraft.businessObjective,
        'Customer edited structured project brief'
      );
      const refreshed = await ddsApi.getIntakeSession(active.id);
      hydrateSession(refreshed.session, refreshed.versions || []);
      setSuccessMsg(`Saved brief v${refreshed.session.briefVersion}. Ready for confirmation.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save project brief.');
    } finally {
      setSavingBrief(false);
    }
  };

  const handleConfirmProject = async () => {
    if (!isAuthenticated) {
      setAuthPromptReason('Sign in or create a Client account to confirm your Project Brief and trigger developer matching.');
      return;
    }
    if (!session) return;
    setConfirming(true);
    setErrorMsg(null);
    setAuthPromptReason(null);
    try {
      // Save latest brief edits before confirmation if modified
      if (briefDraft.projectTitle.trim()) {
        await ddsApi.updateIntakeBriefManually(
          session.id,
          { ...briefDraft, referenceLinks },
          aiSummaryDraft || briefDraft.businessObjective,
          'Finalized brief prior to confirmation'
        );
      }
      const res = await ddsApi.confirmIntakeBrief(session.id);
      setSession(res.session);
      setConfirmedResult({ project: res.project, matching: res.matching });
      setSuccessMsg('Project confirmed! Developer matching has been initiated.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to confirm project.');
    } finally {
      setConfirming(false);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const activeAssistantQuestion =
    session?.clarificationHistory && session.clarificationHistory.length > 0
      ? [...session.clarificationHistory].reverse().find((c: any) => c.role === 'assistant')
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Breadcrumbs items={[{ label: 'Start Your Project' }]} />

      {/* Hero Assistant Banner */}
      <div className="dds-gradient-dark text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-haze">
            <Sparkles className="w-4 h-4" />
            <span>DDS Expo AI Project Consultant</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Your Idea. Our AI. The Right Developer.
          </h1>
          <p className="text-xs sm:text-sm text-brand-border leading-relaxed">
            Record your project idea in English, Telugu, Hindi, or mixed language — or type it out, upload reference files, review the structured specification, and trigger instant developer matching.
          </p>
        </div>

        {isAuthenticated && pastSessions.length > 0 && (
          <div className="bg-white/10 border border-white/20 rounded-xl p-4 min-w-[240px] space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-haze">Resume Intake Session</p>
            <select
              value={session?.id || ''}
              onChange={(e) => {
                if (e.target.value) setSearchParams({ sessionId: e.target.value });
              }}
              aria-label="Open a previous project brief"
              className="w-full text-xs bg-brand-night text-white border border-white/25 rounded-lg px-2.5 py-2"
            >
              <option value="">Start New Intake Session</option>
              {pastSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.brief?.projectTitle || s.id} ({formatStatus(s.status)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!isAuthenticated && (
        <div className="bg-brand-surface rounded-2xl border border-brand-border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-brand-primary shrink-0 mt-0.5" />
            <div className="text-xs text-brand-ink">
              <p className="font-bold text-brand-deep">
                {authPromptReason || 'Guest Exploration Mode Active — Record your voice & preview your AI Project Brief now'}
              </p>
              <p className="text-brand-muted mt-0.5">
                You can record requirements, transcribe audio, and preview the structured AI brief without signing in. Sign in or register when you are ready to save or confirm your project.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button to="/login" linkState={{
                from: {
                  pathname: '/start-project',
                  search: session?.id ? `?sessionId=${session.id}` : '',
                },
              }} variant="primary" size="sm">
                Sign In
            </Button>
            <Button to="/seller/register" variant="outline" size="sm">
                Create Client Account
            </Button>
          </div>
        </div>
      )}

      {loadingSession ? (
        <div className="py-16 text-center text-sm text-brand-muted">Loading intake session...</div>
      ) : confirmedResult ? (
        <div className="bg-white rounded-2xl border border-emerald-200 p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-brand-ink">
                Project Confirmed: {confirmedResult.project.title}
              </h2>
              <p className="text-sm text-brand-muted">
                Status: <strong>{formatStatus(confirmedResult.project.status)}</strong> · Matching Channel:{' '}
                <strong>{formatStatus(confirmedResult.matching?.channelUsed || preferredChannel)}</strong>
              </p>
            </div>
          </div>

          {(() => {
            const matchedItems =
              confirmedResult.matching?.assignments?.length > 0
                ? confirmedResult.matching.assignments
                : (confirmedResult.matching?.records || []).filter((r: any) => r.eligible).slice(0, 5);
            if (!matchedItems || matchedItems.length === 0) return null;
            return (
              <div className="bg-brand-surface rounded-xl border border-brand-border p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep">
                  Matched Developers ({matchedItems.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {matchedItems.map((c: any) => (
                    <div key={c.id || c.candidateId} className="bg-white p-4 rounded-xl border border-brand-border space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-brand-ink">{c.candidateName}</span>
                        <span className="text-xs font-extrabold text-brand-primary">
                          {Math.round(c.matchScore ?? c.totalScore ?? 0)}% Match
                        </span>
                      </div>
                      <p className="text-[11px] text-brand-muted">
                        Channel: {formatStatus(c.channel)} {c.status ? `· Offer: ${formatStatus(c.status)}` : ''} · {c.matchExplanation || c.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate(`/projects/${confirmedResult.project.id}/workspace`)}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Open Project Workspace
            </Button>
            <Button to="/seller/dashboard" variant="outline" size="md">
                Go to Client Dashboard
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {errorMsg && <Alert type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}
          {successMsg && <Alert type="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT: Step 1 Voice Recorder + Text + References */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">Step 1</span>
                    <h2 className="text-base font-bold text-brand-ink">Voice or Text Intake</h2>
                  </div>
                  <span className="text-xs font-mono font-bold text-brand-deep bg-brand-lavender border border-brand-border px-2.5 py-1 rounded-md tabular-nums">
                    {formatDuration(recSeconds)}
                    {(recState === 'recording' || recState === 'paused') && (
                      <span className="ml-1 font-sans font-semibold text-brand-muted">
                        / {formatDuration(MAX_RECORDING_SECONDS)} max
                      </span>
                    )}
                  </span>
                </div>

                {/* Consent checkbox */}
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-brand-surface border border-brand-border text-xs text-brand-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentRecorded}
                    onChange={(e) => setConsentRecorded(e.target.checked)}
                    className="mt-0.5 accent-brand-primary"
                  />
                  <span>
                    I consent to DDS Expo AI recording my voice, processing audio for transcription, and generating a structured project brief (subject to server audio retention policy).
                  </span>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="startprojectpage-spoken-language" className="block text-[11px] font-semibold text-brand-ink mb-1">Spoken Language</label>
                    <select id="startprojectpage-spoken-language"
                      value={languageHint}
                      onChange={(e) => setLanguageHint(e.target.value)}
                      className="w-full text-xs border border-brand-border rounded-lg px-2.5 py-2 bg-white text-brand-ink focus:border-brand-primary focus:outline-none"
                    >
                      <option value="English">English</option>
                      <option value="Telugu">Telugu</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Telugu-English">Telugu-English</option>
                      <option value="Hindi-English">Hindi-English</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="startprojectpage-developer-channel" className="block text-[11px] font-semibold text-brand-ink mb-1">Developer Channel</label>
                    <select id="startprojectpage-developer-channel"
                      value={preferredChannel}
                      onChange={(e) => setPreferredChannel(e.target.value as any)}
                      className="w-full text-xs border border-brand-border rounded-lg px-2.5 py-2 bg-white text-brand-ink focus:border-brand-primary focus:outline-none"
                    >
                      <option value="AUTO">Auto Match (Best Fit)</option>
                      <option value="INTERNAL_STAFF">Internal Staff First</option>
                      <option value="FREELANCER">Marketplace Freelancers</option>
                    </select>
                  </div>
                </div>

                {/* Voice Console with Violet Glow Mic & Waveform */}
                <div
                  className={`rounded-xl overflow-hidden bg-brand-deep border border-brand-primary p-3 space-y-2 transition-shadow duration-300 ${
                    recState === 'recording' ? 'dds-recording-glow' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-brand-haze">
                    <span className="font-semibold uppercase tracking-wider">
                      {recState === 'recording'
                        ? 'Listening & Capturing Audio...'
                        : recState === 'paused'
                        ? 'Recording Paused'
                        : recState === 'recorded'
                        ? 'Recording Ready for Transcription'
                        : 'Ready for Voice Recording'}
                    </span>
                    {recState === 'recording' && (
                      <span className="inline-flex items-center gap-1.5 text-white font-semibold">
                        <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
                        LIVE
                      </span>
                    )}
                  </div>
                  <canvas ref={canvasRef} width={440} height={68} className="w-full h-16 block rounded-lg bg-brand-night/60" aria-hidden="true" />
                  {recState === 'recording' && MAX_RECORDING_SECONDS - recSeconds <= 30 && (
                    <p className="text-[11px] font-semibold text-white" role="status">
                      {MAX_RECORDING_SECONDS - recSeconds} seconds left — recording stops automatically at 5 minutes.
                    </p>
                  )}
                </div>

                {micError && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{micError}</span>
                  </div>
                )}

                {/* Recorder Controls */}
                <div className="flex flex-wrap items-center gap-3">
                  {recState === 'idle' && (
                    <Button
                      variant="primary"
                      size="lg"
                      className="flex-1 min-h-14 text-base dds-gradient-dark shadow-md"
                      onClick={startRecording}
                      leftIcon={<Mic className="w-5 h-5" />}
                    >
                      Start Voice Recording
                    </Button>
                  )}

                  {(recState === 'recording' || recState === 'paused') && (
                    <>
                      <Button
                        variant="outline"
                        size="md"
                        onClick={pauseOrResumeRecording}
                        leftIcon={recState === 'recording' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      >
                        {recState === 'recording' ? 'Pause' : 'Resume'}
                      </Button>
                      <Button
                        variant="danger"
                        size="md"
                        className="flex-1"
                        onClick={stopRecording}
                        leftIcon={<Square className="w-4 h-4" />}
                      >
                        Stop Recording
                      </Button>
                    </>
                  )}

                  {recState === 'recorded' && (
                    <>
                      <Button
                        variant="primary"
                        size="md"
                        className="flex-1"
                        isLoading={uploadingAudio}
                        onClick={handleTranscribeAudio}
                        leftIcon={<Sparkles className="w-4 h-4" />}
                      >
                        {transcribeFailed ? 'Retry Transcription' : 'Transcribe Voice Recording'}
                      </Button>
                      <Button
                        variant="outline"
                        size="md"
                        onClick={resetRecording}
                        leftIcon={<RotateCcw className="w-4 h-4" />}
                      >
                        Re-record
                      </Button>
                    </>
                  )}
                </div>

                {audioPreviewUrl && (
                  <audio controls src={audioPreviewUrl} className="w-full h-9" />
                )}

                {/* Editable Document-Style Transcript Card */}
                <div className="space-y-2 pt-3 border-t border-brand-lavender">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-brand-ink">Requirement Transcript / Description</label>
                    {session?.originalTranscript && (
                      <div className="flex items-center gap-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setTranscriptView('edited')}
                          className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                            transcriptView === 'edited' ? 'bg-brand-primary text-white' : 'bg-brand-surface text-brand-muted'
                          }`}
                        >
                          Editable
                        </button>
                        <button
                          type="button"
                          onClick={() => setTranscriptView('original')}
                          className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                            transcriptView === 'original' ? 'bg-brand-primary text-white' : 'bg-brand-surface text-brand-muted'
                          }`}
                        >
                          Original
                        </button>
                      </div>
                    )}
                  </div>

                  {transcriptView === 'original' && session?.originalTranscript ? (
                    <div className="p-3.5 bg-brand-surface border border-brand-border rounded-xl text-xs text-brand-ink whitespace-pre-wrap min-h-[120px]">
                      {session.originalTranscript}
                    </div>
                  ) : (
                    <textarea
                      rows={5}
                      value={transcriptText}
                      onChange={(e) => setTranscriptText(e.target.value)}
                      placeholder="Describe your product goals, key screens, target users, integrations, budget expectations, and timeline..."
                      className="w-full text-xs border border-brand-border rounded-xl p-3.5 bg-brand-surface/60 text-brand-ink placeholder:text-brand-subtle focus:outline-none focus:bg-white focus:border-brand-primary"
                    />
                  )}
                </div>

                {/* Attachments & Links */}
                <div className="space-y-3 pt-2 border-t border-brand-lavender">
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={linkInput}
                      onChange={(e) => setLinkInput(e.target.value)}
                      placeholder="Add Figma, Notion, or reference URL..."
                      className="flex-1 text-xs border border-brand-border rounded-lg px-2.5 py-2 text-brand-ink focus:border-brand-primary focus:outline-none"
                    />
                    <Button variant="outline" size="sm" onClick={handleAddLink} leftIcon={<Link2 className="w-3.5 h-3.5" />}>
                      Add
                    </Button>
                  </div>

                  {referenceLinks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {referenceLinks.map((lnk, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 text-[11px] bg-brand-lavender text-brand-deep px-2 py-0.5 rounded border border-brand-border"
                        >
                          <span className="truncate max-w-[180px]">{lnk}</span>
                          <button
                            type="button"
                            onClick={() => setReferenceLinks((prev) => prev.filter((_, idx) => idx !== i))}
                            className="text-brand-subtle hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <label className="flex items-center justify-center gap-2 px-3 py-2.5 border border-dashed border-brand-lilac rounded-xl text-xs text-brand-muted hover:border-brand-primary hover:text-brand-deep hover:bg-brand-surface transition-colors cursor-pointer">
                    {uploadingFile ? <Loader2 className="w-4 h-4 animate-spin text-brand-primary" /> : <Upload className="w-4 h-4 text-brand-primary" />}
                    <span>Upload Reference Document or Mockup (PDF, PNG, DOCX)</span>
                    <input type="file" className="hidden" onChange={handleUploadAttachment} />
                  </label>

                  {session?.attachments?.length > 0 && (
                    <div className="space-y-1">
                      {session.attachments.map((att: any) => (
                        <div key={att.fileId} className="text-[11px] text-brand-muted flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-brand-primary" />
                          <span className="truncate">{att.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    variant="primary"
                    size="md"
                    className="flex-1"
                    isLoading={generatingBrief}
                    onClick={handleGenerateBrief}
                    leftIcon={<Sparkles className="w-4 h-4" />}
                  >
                    Analyze & Build AI Brief
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => {
                      setManualMode(true);
                      if (!briefDraft.businessObjective && transcriptText) {
                        setBriefDraft((prev) => ({ ...prev, businessObjective: transcriptText }));
                      }
                    }}
                    leftIcon={<Edit3 className="w-4 h-4" />}
                  >
                    Manual Editor
                  </Button>
                </div>
              </div>

              {/* Clarification Chat Loop: White Customer Messages + Lavender AI Messages */}
              {session?.brief && (
                <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-brand-ink">AI Clarification Assistant</h3>
                    <span className="text-[11px] font-semibold text-brand-primary">
                      {formatStatus(session.status)}
                    </span>
                  </div>

                  {session.clarificationHistory?.length > 0 ? (
                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                      {session.clarificationHistory.map((item: any) => (
                        <div
                          key={item.id}
                          className={`p-3 rounded-xl text-xs leading-relaxed border ${
                            item.role === 'assistant'
                              ? 'bg-brand-lavender text-brand-ink border-brand-lilac'
                              : 'bg-white text-brand-ink border-brand-border ml-6 shadow-2xs'
                          }`}
                        >
                          <p
                            className={`text-[10px] font-bold uppercase tracking-wider mb-0.5 ${
                              item.role === 'assistant' ? 'text-brand-primary' : 'text-brand-muted'
                            }`}
                          >
                            {item.role === 'assistant' ? 'DDS Expo AI' : user?.firstName || 'You'}
                          </p>
                          <p>{item.message}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-brand-muted">
                      Ask a refinement or answer any open scope questions below to update the project brief.
                    </p>
                  )}

                  <form onSubmit={handleClarify} className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Your answer or clarification for the AI project consultant"
                      value={clarifyAnswer}
                      onChange={(e) => setClarifyAnswer(e.target.value)}
                      placeholder={
                        activeAssistantQuestion
                          ? 'Answer the assistant question...'
                          : 'Add clarification (e.g., budget, deadline, auth)...'
                      }
                      className="flex-1 text-xs border border-brand-border rounded-lg px-3 py-2 text-brand-ink focus:border-brand-primary focus:outline-none"
                    />
                    <Button type="submit" variant="primary" size="sm" isLoading={clarifying} leftIcon={<Send className="w-3.5 h-3.5" />}>
                      Send
                    </Button>
                  </form>
                </div>
              )}
            </div>

            {/* RIGHT: Step 2 & 3 Structured Project Brief Review, Versions & Confirm */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-5 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-lavender pb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
                      Step 2 & 3 · {session?.briefVersion ? `Version ${session.briefVersion}` : 'Specification Preview'}
                    </span>
                    <h2 className="text-lg font-bold text-brand-ink">
                      Structured Project Brief Review & Confirmation
                    </h2>
                  </div>

                  {versions.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowVersions(!showVersions)}
                      leftIcon={<History className="w-3.5 h-3.5" />}
                    >
                      History ({versions.length})
                    </Button>
                  )}
                </div>

                {showVersions && versions.length > 0 && (
                  <div className="bg-brand-surface rounded-xl border border-brand-border p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep">Brief Version History</h3>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {versions.map((v) => (
                        <div key={v.id} className="bg-white p-2.5 rounded-lg border border-brand-border text-xs flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-brand-deep">v{v.version}</span> · {v.changeSummary}
                            <span className="text-brand-subtle ml-1">by {v.editedBy}</span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setBriefDraft({ ...EMPTY_BRIEF, ...v.brief })}
                          >
                            Load
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!session?.brief && !manualMode ? (
                  <div className="py-12 text-center space-y-3 border border-dashed border-brand-lilac rounded-xl bg-brand-surface/50">
                    <Sparkles className="w-8 h-8 text-brand-primary mx-auto" />
                    <p className="text-sm font-bold text-brand-ink">
                      Record your voice or enter requirements on the left
                    </p>
                    <p className="text-xs text-brand-muted max-w-md mx-auto">
                      Click “Analyze & Build AI Brief” to generate a complete 10-section technical brief, or switch to the Manual Editor anytime.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {session?.aiSummary && (
                      <div className="p-4 rounded-xl bg-brand-lavender border border-brand-lilac text-xs text-brand-ink">
                        <span className="font-bold text-brand-deep block mb-1">Executive Summary</span>
                        {session.aiSummary}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label htmlFor="startprojectpage-project-title" className="block text-xs font-semibold text-brand-muted mb-1">Project Title *</label>
                        <input id="startprojectpage-project-title"
                          type="text"
                          value={briefDraft.projectTitle}
                          onChange={(e) => setBriefDraft({ ...briefDraft, projectTitle: e.target.value })}
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5 font-semibold"
                          placeholder="e.g. Customer Portal & Appointment Booking App"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-category" className="block text-xs font-semibold text-brand-muted mb-1">Category</label>
                        <input id="startprojectpage-category"
                          type="text"
                          value={briefDraft.projectCategory}
                          onChange={(e) => setBriefDraft({ ...briefDraft, projectCategory: e.target.value })}
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-project-type-platform" className="block text-xs font-semibold text-brand-muted mb-1">Project Type / Platform</label>
                        <input id="startprojectpage-project-type-platform"
                          type="text"
                          value={briefDraft.desiredPlatform || briefDraft.projectType}
                          onChange={(e) =>
                            setBriefDraft({ ...briefDraft, desiredPlatform: e.target.value, projectType: e.target.value })
                          }
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="startprojectpage-business-objective" className="block text-xs font-semibold text-brand-muted mb-1">Business Objective</label>
                        <textarea id="startprojectpage-business-objective"
                          rows={2}
                          value={briefDraft.businessObjective}
                          onChange={(e) => setBriefDraft({ ...briefDraft, businessObjective: e.target.value })}
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-problem-being-solved" className="block text-xs font-semibold text-brand-muted mb-1">Problem Being Solved</label>
                        <textarea id="startprojectpage-problem-being-solved"
                          rows={2}
                          value={briefDraft.problemBeingSolved}
                          onChange={(e) => setBriefDraft({ ...briefDraft, problemBeingSolved: e.target.value })}
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-target-audience" className="block text-xs font-semibold text-brand-muted mb-1">Target Audience</label>
                        <textarea id="startprojectpage-target-audience"
                          rows={2}
                          value={briefDraft.targetAudience}
                          onChange={(e) => setBriefDraft({ ...briefDraft, targetAudience: e.target.value })}
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-main-features-one-per-line" className="block text-xs font-semibold text-brand-muted mb-1">Main Features (one per line)</label>
                        <textarea id="startprojectpage-main-features-one-per-line"
                          rows={3}
                          value={listToLines(briefDraft.mainFeatures)}
                          onChange={(e) =>
                            setBriefDraft({ ...briefDraft, mainFeatures: linesToList(e.target.value) })
                          }
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-deliverables-one-per-line" className="block text-xs font-semibold text-brand-muted mb-1">Deliverables (one per line)</label>
                        <textarea id="startprojectpage-deliverables-one-per-line"
                          rows={3}
                          value={listToLines(briefDraft.requiredDeliverables)}
                          onChange={(e) =>
                            setBriefDraft({ ...briefDraft, requiredDeliverables: linesToList(e.target.value) })
                          }
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-required-technical-skills-comma-line" className="block text-xs font-semibold text-brand-muted mb-1">Required Technical Skills (comma/line)</label>
                        <textarea id="startprojectpage-required-technical-skills-comma-line"
                          rows={2}
                          value={briefDraft.requiredTechnicalSkills.join(', ')}
                          onChange={(e) =>
                            setBriefDraft({ ...briefDraft, requiredTechnicalSkills: linesToList(e.target.value) })
                          }
                          placeholder="React, Node.js, PostgreSQL"
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-acceptance-criteria-one-per-line" className="block text-xs font-semibold text-brand-muted mb-1">Acceptance Criteria (one per line)</label>
                        <textarea id="startprojectpage-acceptance-criteria-one-per-line"
                          rows={2}
                          value={listToLines(briefDraft.acceptanceCriteria)}
                          onChange={(e) =>
                            setBriefDraft({ ...briefDraft, acceptanceCriteria: linesToList(e.target.value) })
                          }
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 sm:col-span-2 bg-brand-surface p-3 rounded-xl border border-brand-border">
                        <div>
                          <label htmlFor="startprojectpage-currency" className="block text-[11px] font-semibold text-brand-muted mb-1">Currency</label>
                          <select id="startprojectpage-currency"
                            value={briefDraft.currency || 'INR'}
                            onChange={(e) => setBriefDraft({ ...briefDraft, currency: e.target.value })}
                            className="w-full text-xs border border-brand-border rounded-lg p-2 bg-white text-brand-ink"
                          >
                            <option value="INR">INR</option>
                            <option value="USD">USD</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="startprojectpage-budget-min" className="block text-[11px] font-semibold text-brand-muted mb-1">Budget Min</label>
                          <input id="startprojectpage-budget-min"
                            type="number"
                            value={briefDraft.budgetMin ?? 0}
                            onChange={(e) => setBriefDraft({ ...briefDraft, budgetMin: Number(e.target.value) })}
                            className="w-full text-xs border border-brand-border rounded-lg p-2 bg-white text-brand-ink"
                          />
                        </div>
                        <div>
                          <label htmlFor="startprojectpage-budget-max" className="block text-[11px] font-semibold text-brand-muted mb-1">Budget Max</label>
                          <input id="startprojectpage-budget-max"
                            type="number"
                            value={briefDraft.budgetMax ?? 0}
                            onChange={(e) => setBriefDraft({ ...briefDraft, budgetMax: Number(e.target.value) })}
                            className="w-full text-xs border border-brand-border rounded-lg p-2 bg-white text-brand-ink"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-estimated-duration" className="block text-xs font-semibold text-brand-muted mb-1">Estimated Duration</label>
                        <input id="startprojectpage-estimated-duration"
                          type="text"
                          value={briefDraft.estimatedDuration || ''}
                          onChange={(e) => setBriefDraft({ ...briefDraft, estimatedDuration: e.target.value })}
                          placeholder="e.g. 4 weeks"
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>

                      <div>
                        <label htmlFor="startprojectpage-expected-deadline" className="block text-xs font-semibold text-brand-muted mb-1">Expected Deadline</label>
                        <input id="startprojectpage-expected-deadline"
                          type="date"
                          value={briefDraft.expectedDeadline || ''}
                          onChange={(e) => setBriefDraft({ ...briefDraft, expectedDeadline: e.target.value })}
                          className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-brand-border">
                      <Button
                        variant="outline"
                        size="md"
                        isLoading={savingBrief}
                        onClick={handleSaveManualBrief}
                      >
                        Save Brief Draft
                      </Button>

                      <Button
                        variant="primary"
                        size="md"
                        isLoading={confirming}
                        onClick={handleConfirmProject}
                        leftIcon={<CheckCircle2 className="w-4 h-4" />}
                      >
                        Confirm Brief & Start Matching
                      </Button>
                    </div>

                    {!isAuthenticated && authPromptReason && (
                      <div
                        role="alert"
                        className="mt-3 p-3 rounded-xl bg-brand-lavender border border-brand-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <p className="text-xs font-semibold text-brand-deep">{authPromptReason}</p>
                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            to="/login"
                            state={{
                              from: {
                                pathname: '/start-project',
                                search: session?.id ? `?sessionId=${session.id}` : '',
                              },
                            }}
                            className="inline-flex items-center justify-center min-h-9 px-3 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:bg-brand-deep"
                          >
                            Sign In
                          </Link>
                          <Link
                            to="/seller/register"
                            state={{
                              from: {
                                pathname: '/start-project',
                                search: session?.id ? `?sessionId=${session.id}` : '',
                              },
                            }}
                            className="inline-flex items-center justify-center min-h-9 px-3 rounded-lg border border-brand-border bg-white text-brand-ink text-xs font-semibold hover:bg-brand-surface"
                          >
                            Create Client Account
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
