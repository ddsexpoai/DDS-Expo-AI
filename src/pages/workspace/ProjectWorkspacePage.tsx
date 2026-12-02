import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  ListChecks,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Upload,
  Users,
  Activity,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ddsApi } from '../../services/ddsApi';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { Modal } from '../../components/common/Modal';
import { formatStatus } from '../../utils/format';

export const ProjectWorkspacePage: React.FC = () => {
  const { id: projectId } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [workspace, setWorkspace] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TASKS' | 'DELIVERABLES' | 'TIMELOGS' | 'FILES'>('OVERVIEW');

  // Task creation
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [taskDue, setTaskDue] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  // Deliverable submission
  const [delTitle, setDelTitle] = useState('');
  const [delDesc, setDelDesc] = useState('');
  const [delLinks, setDelLinks] = useState('');
  const [delFileIds, setDelFileIds] = useState<string[]>([]);
  const [submittingDel, setSubmittingDel] = useState(false);

  // Deliverable review modal
  const [reviewingDel, setReviewingDel] = useState<any | null>(null);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [reviewingBusy, setReviewingBusy] = useState(false);

  // Time logs
  const [logHours, setLogHours] = useState('2');
  const [logDate, setLogDate] = useState(new Date().toISOString().split('T')[0]);
  const [logDesc, setLogDesc] = useState('');
  const [logTaskId, setLogTaskId] = useState('');
  const [loggingTime, setLoggingTime] = useState(false);

  // Signed file links cache
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const loadWorkspace = async () => {
    if (!projectId) return;
    try {
      setLoading(true);
      const data = await ddsApi.getProjectWorkspace(projectId);
      setWorkspace(data);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load project workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, [projectId]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !taskTitle.trim()) return;
    setAddingTask(true);
    setErrorMsg(null);
    try {
      await ddsApi.createTask(projectId, {
        title: taskTitle.trim(),
        priority: taskPriority,
        dueDate: taskDue || undefined,
      });
      setTaskTitle('');
      setTaskDue('');
      setSuccessMsg('Task added to project board.');
      await loadWorkspace();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to add task.');
    } finally {
      setAddingTask(false);
    }
  };

  const handleTaskStatusChange = async (taskId: string, status: string) => {
    try {
      await ddsApi.updateTask(taskId, { status });
      await loadWorkspace();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update task.');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await ddsApi.deleteTask(taskId);
      await loadWorkspace();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete task.');
    }
  };

  const handleUploadWorkspaceFile = async (e: React.ChangeEvent<HTMLInputElement>, attachToDeliverable = false) => {
    const file = e.target.files?.[0];
    if (!file || !projectId) return;
    try {
      const uploaded = await ddsApi.uploadFile(file, attachToDeliverable ? 'DELIVERABLE' : 'PROJECT_FILE', { projectId });
      if (attachToDeliverable) {
        setDelFileIds((prev) => [...prev, uploaded.id]);
      }
      setSuccessMsg(`Uploaded "${uploaded.originalName}".`);
      await loadWorkspace();
    } catch (err: any) {
      setErrorMsg(err?.message || 'File upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmitDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !delTitle.trim()) return;
    setSubmittingDel(true);
    setErrorMsg(null);
    try {
      await ddsApi.submitDeliverable(projectId, {
        title: delTitle.trim(),
        description: delDesc.trim(),
        links: delLinks
          .split(/\n|,/)
          .map((s) => s.trim())
          .filter(Boolean),
        fileIds: delFileIds,
      });
      setDelTitle('');
      setDelDesc('');
      setDelLinks('');
      setDelFileIds([]);
      setSuccessMsg('Deliverable submitted for client review.');
      await loadWorkspace();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit deliverable.');
    } finally {
      setSubmittingDel(false);
    }
  };

  const handleReviewDeliverable = async (decision: 'ACCEPTED' | 'REVISION_REQUESTED') => {
    if (!reviewingDel) return;
    setReviewingBusy(true);
    setErrorMsg(null);
    try {
      await ddsApi.reviewDeliverable(reviewingDel.id, decision, revisionNotes);
      setReviewingDel(null);
      setRevisionNotes('');
      setSuccessMsg(decision === 'ACCEPTED' ? 'Deliverable accepted.' : 'Revision requested.');
      await loadWorkspace();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to review deliverable.');
    } finally {
      setReviewingBusy(false);
    }
  };

  const handleLogTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setLoggingTime(true);
    setErrorMsg(null);
    try {
      await ddsApi.logTime(projectId, {
        hours: Number(logHours),
        loggedDate: logDate,
        description: logDesc.trim() || 'Development work',
        taskId: logTaskId || undefined,
      });
      setLogDesc('');
      setSuccessMsg('Time entry logged.');
      await loadWorkspace();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to log time.');
    } finally {
      setLoggingTime(false);
    }
  };

  const handlePrepareSignedUrl = async (fileId: string) => {
    try {
      const res = await ddsApi.getSignedFileUrl(fileId);
      setSignedUrls((prev) => ({ ...prev, [fileId]: res.url }));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not generate file access URL.');
    }
  };

  const layoutRole: 'freelancer' | 'seller' | 'staff' | 'admin' =
    user?.role === 'ADMIN'
      ? 'admin'
      : user?.role === 'SELLER'
      ? 'seller'
      : user?.role === 'STAFF'
      ? 'staff'
      : 'freelancer';

  const canReviewDeliverables =
    user?.role === 'ADMIN' || (workspace?.project && workspace.project.sellerId === user?.id);

  return (
    <DashboardLayout role={layoutRole}>
      <div className="space-y-6">
        {errorMsg && <Alert type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}
        {successMsg && <Alert type="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}

        {loading ? (
          <div className="bg-white rounded-2xl border border-brand-border p-12 text-center text-sm text-brand-subtle">
            Loading project workspace...
          </div>
        ) : !workspace ? (
          <div className="bg-white rounded-2xl border border-brand-border p-12 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
            <p className="text-sm font-bold text-brand-ink">Workspace unavailable or access restricted</p>
            <Button to="/" variant="outline" size="sm">Return Home</Button>
          </div>
        ) : (
          <>
            {/* Workspace Header */}
            <div className="dds-gradient-dark text-white rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-brand-primary border border-white/20 text-white">
                      {workspace.project.status}
                    </span>
                    <span className="text-xs text-brand-border">
                      {workspace.project.categoryName} · Deadline: {workspace.project.deadline}
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    {workspace.project.title}
                  </h1>
                  <p className="text-xs text-brand-border">
                    Client: {workspace.project.sellerCompany || workspace.project.sellerName} · Total Logged Hours:{' '}
                    <strong>{workspace.totalLoggedHours}h</strong>
                  </p>
                </div>

                <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 min-w-[200px]">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-brand-border">Completion Progress</span>
                    <span className="font-extrabold text-brand-light">{workspace.progressPercent}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-2 bg-brand-light rounded-full transition-all"
                      style={{ width: `${workspace.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-brand-border pb-2 overflow-x-auto">
              {(
                [
                  { id: 'OVERVIEW', label: 'Brief & Matching', icon: Briefcase },
                  { id: 'TASKS', label: `Tasks (${workspace.tasks.length})`, icon: ListChecks },
                  { id: 'DELIVERABLES', label: `Deliverables (${workspace.deliverables.length})`, icon: CheckCircle2 },
                  { id: 'TIMELOGS', label: `Time Logs (${workspace.totalLoggedHours}h)`, icon: Clock },
                  { id: 'FILES', label: `Protected Files (${workspace.files.length})`, icon: Paperclip },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer shrink-0 transition-colors ${
                      activeTab === tab.id
                        ? 'bg-brand-primary text-white'
                        : 'text-brand-muted hover:bg-brand-lavender hover:text-brand-deep'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* OVERVIEW TAB */}
            {activeTab === 'OVERVIEW' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-xl border border-brand-border p-6 space-y-4">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                    Project Scope & Specification
                  </h2>
                  <div className="text-xs text-brand-ink leading-relaxed whitespace-pre-line">
                    {workspace.project.description}
                  </div>
                  {workspace.project.skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {workspace.project.skills.map((sk: string) => (
                        <span key={sk} className="text-[11px] font-semibold bg-brand-lavender text-brand-primary px-2.5 py-0.5 rounded border border-brand-border">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 space-y-6">
                  {/* Assignments */}
                  <div className="bg-white rounded-xl border border-brand-border p-6 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-brand-primary" />
                      <span>Developer Assignments ({workspace.assignments.length})</span>
                    </h3>
                    {workspace.assignments.length === 0 ? (
                      <p className="text-xs text-brand-muted">No direct assignments yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {workspace.assignments.map((a: any) => (
                          <div key={a.id} className="p-3 rounded-lg bg-brand-surface border border-brand-border text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-brand-ink">{a.candidateName}</span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-brand-border text-brand-primary">
                                {formatStatus(a.status)}
                              </span>
                            </div>
                            <p className="text-[11px] text-brand-muted">
                              {a.channel} · Match {Math.round(a.matchScore)}% · {a.explanation}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Activity */}
                  <div className="bg-white rounded-xl border border-brand-border p-6 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-brand-primary" />
                      <span>Workspace Activity</span>
                    </h3>
                    {workspace.activities.length === 0 ? (
                      <p className="text-xs text-brand-muted">No workspace events logged yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {workspace.activities.map((act: any) => (
                          <div key={act.id} className="text-xs border-b border-brand-lavender pb-2 last:border-0">
                            <p className="font-semibold text-brand-ink">{act.details}</p>
                            <p className="text-[11px] text-brand-subtle">
                              {act.actorName} ({act.actorRole}) · {new Date(act.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TASKS TAB */}
            {activeTab === 'TASKS' && (
              <div className="bg-white rounded-xl border border-brand-border p-6 space-y-5">
                <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-brand-surface p-4 rounded-xl border border-brand-border">
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="New task title..."
                    className="sm:col-span-6 text-xs border border-brand-border rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-brand-primary"
                    required
                  />
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as any)}
                    className="sm:col-span-2 text-xs border border-brand-border rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-brand-primary"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="sm:col-span-2 text-xs border border-brand-border rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-brand-primary"
                  />
                  <Button type="submit" variant="primary" size="sm" isLoading={addingTask} className="sm:col-span-2" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                    Add Task
                  </Button>
                </form>

                {workspace.tasks.length === 0 ? (
                  <p className="text-xs text-brand-muted text-center py-8">No tasks created yet.</p>
                ) : (
                  <div className="divide-y divide-brand-lavender">
                    {workspace.tasks.map((t: any) => (
                      <div key={t.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className={`text-xs font-bold ${t.status === 'COMPLETED' ? 'line-through text-brand-subtle' : 'text-brand-ink'}`}>
                            {t.title}
                          </p>
                          <p className="text-[11px] text-brand-subtle">
                            Priority: {t.priority} {t.dueDate ? `· Due ${t.dueDate}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={t.status}
                            onChange={(e) => handleTaskStatusChange(t.id, e.target.value)}
                            className="text-xs border border-brand-lilac rounded-lg px-2 py-1 bg-white"
                          >
                            <option value="TODO">To Do</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="REVIEW">Review</option>
                            <option value="COMPLETED">Completed</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(t.id)}
                            className="p-1.5 text-brand-subtle hover:text-red-600 cursor-pointer"
                            title="Delete task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* DELIVERABLES TAB */}
            {activeTab === 'DELIVERABLES' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white rounded-xl border border-brand-border p-6 space-y-4">
                  <h3 className="text-sm font-bold text-brand-deep">Submit Deliverable</h3>
                  <form onSubmit={handleSubmitDeliverable} className="space-y-3">
                    <input
                      type="text"
                      value={delTitle}
                      onChange={(e) => setDelTitle(e.target.value)}
                      placeholder="Deliverable title (e.g., Phase 1 Staging Build)"
                      className="w-full text-xs border border-brand-border rounded-lg p-2.5 focus:outline-none focus:border-brand-primary"
                      required
                    />
                    <textarea
                      rows={3}
                      value={delDesc}
                      onChange={(e) => setDelDesc(e.target.value)}
                      placeholder="Summary of completed work & verification instructions..."
                      className="w-full text-xs border border-brand-border rounded-lg p-2.5 focus:outline-none focus:border-brand-primary"
                    />
                    <input
                      type="text"
                      value={delLinks}
                      onChange={(e) => setDelLinks(e.target.value)}
                      placeholder="Demo / Repo / Preview URLs (comma separated)"
                      className="w-full text-xs border border-brand-border rounded-lg p-2.5 focus:outline-none focus:border-brand-primary"
                    />
                    <label className="flex items-center justify-center gap-2 p-2.5 border border-dashed border-brand-border rounded-lg text-xs text-brand-muted hover:border-brand-primary hover:text-brand-primary cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Attach Deliverable File ({delFileIds.length} attached)</span>
                      <input type="file" className="hidden" onChange={(e) => handleUploadWorkspaceFile(e, true)} />
                    </label>
                    <Button type="submit" variant="primary" size="sm" isLoading={submittingDel} className="w-full" leftIcon={<Send className="w-3.5 h-3.5" />}>
                      Submit Deliverable
                    </Button>
                  </form>
                </div>

                <div className="lg:col-span-7 bg-white rounded-xl border border-brand-border p-6 space-y-4">
                  <h3 className="text-sm font-bold text-brand-deep">Submitted Deliverables</h3>
                  {workspace.deliverables.length === 0 ? (
                    <p className="text-xs text-brand-muted py-8 text-center">No deliverables submitted yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {workspace.deliverables.map((d: any) => (
                        <div key={d.id} className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-xs font-bold text-brand-ink">{d.title}</h4>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                d.status === 'ACCEPTED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : d.status === 'REVISION_REQUESTED'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-brand-lavender text-brand-primary'
                              }`}
                            >
                              {d.status}
                            </span>
                          </div>
                          <p className="text-xs text-brand-muted">{d.description}</p>
                          <p className="text-[11px] text-brand-subtle">
                            Submitted by {d.submittedByName} · {new Date(d.createdAt).toLocaleString()}
                          </p>
                          {d.revisionNotes && (
                            <p className="text-xs text-amber-800 bg-amber-50 p-2 rounded border border-amber-200">
                              Review Notes: {d.revisionNotes}
                            </p>
                          )}
                          {canReviewDeliverables && d.status === 'SUBMITTED' && (
                            <div className="flex gap-2 pt-1">
                              <Button variant="primary" size="sm" onClick={() => setReviewingDel(d)}>
                                Review Deliverable
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TIME LOGS TAB */}
            {activeTab === 'TIMELOGS' && (
              <div className="bg-white rounded-xl border border-brand-border p-6 space-y-5">
                <form onSubmit={handleLogTime} className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-brand-surface p-4 rounded-xl border border-brand-border">
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="24"
                    value={logHours}
                    onChange={(e) => setLogHours(e.target.value)}
                    placeholder="Hours"
                    className="sm:col-span-2 text-xs border border-brand-border rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-brand-primary"
                    required
                  />
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="sm:col-span-2 text-xs border border-brand-border rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-brand-primary"
                    required
                  />
                  <select
                    value={logTaskId}
                    onChange={(e) => setLogTaskId(e.target.value)}
                    className="sm:col-span-3 text-xs border border-brand-border rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-brand-primary"
                  >
                    <option value="">General Project Work</option>
                    {workspace.tasks.map((t: any) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={logDesc}
                    onChange={(e) => setLogDesc(e.target.value)}
                    placeholder="Work completed..."
                    className="sm:col-span-3 text-xs border border-brand-border rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-brand-primary"
                    required
                  />
                  <Button type="submit" variant="primary" size="sm" isLoading={loggingTime} className="sm:col-span-2">
                    Log Hours
                  </Button>
                </form>

                <div className="divide-y divide-brand-lavender text-xs">
                  {workspace.timeLogs.length === 0 ? (
                    <p className="text-brand-muted py-8 text-center">No time entries recorded yet.</p>
                  ) : (
                    workspace.timeLogs.map((l: any) => (
                      <div key={l.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-bold text-brand-ink">{l.description}</p>
                          <p className="text-[11px] text-brand-muted">
                            {l.developerName} · {l.loggedDate}
                          </p>
                        </div>
                        <span className="font-extrabold text-brand-primary tabular-nums">{l.hours}h</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* FILES TAB */}
            {activeTab === 'FILES' && (
              <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-brand-deep">Protected Workspace Files</h3>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-primary hover:bg-brand-deep text-white text-xs font-semibold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload File</span>
                    <input type="file" className="hidden" onChange={(e) => handleUploadWorkspaceFile(e, false)} />
                  </label>
                </div>

                {workspace.files.length === 0 ? (
                  <p className="text-xs text-brand-muted py-8 text-center">No protected files in this project yet.</p>
                ) : (
                  <div className="divide-y divide-brand-lavender text-xs">
                    {workspace.files.map((f: any) => (
                      <div key={f.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-brand-primary shrink-0" />
                          <div className="min-w-0">
                            <p className="font-bold text-brand-ink truncate">{f.originalName}</p>
                            <p className="text-[11px] text-brand-subtle">
                              {f.scope} · {(f.sizeBytes / 1024).toFixed(1)} KB
                            </p>
                          </div>
                        </div>
                        {signedUrls[f.id] ? (
                          <a
                            href={signedUrls[f.id]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-brand-primary hover:text-brand-deep hover:underline"
                          >
                            <span>Open Signed Link</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => handlePrepareSignedUrl(f.id)}>
                            Generate Access Link
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Deliverable Review Modal */}
      <Modal
        isOpen={Boolean(reviewingDel)}
        onClose={() => setReviewingDel(null)}
        title={`Review Deliverable: ${reviewingDel?.title || ''}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-brand-muted">{reviewingDel?.description}</p>
          <div>
            <label htmlFor="projectworkspacepage-review-revision-notes" className="block text-xs font-semibold text-brand-muted mb-1">Review / Revision Notes</label>
            <textarea id="projectworkspacepage-review-revision-notes"
              rows={3}
              value={revisionNotes}
              onChange={(e) => setRevisionNotes(e.target.value)}
              placeholder="Optional acceptance remarks or specific changes requested..."
              className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-brand-border">
            <Button
              variant="outline"
              size="sm"
              isLoading={reviewingBusy}
              onClick={() => handleReviewDeliverable('REVISION_REQUESTED')}
            >
              Request Revision
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={reviewingBusy}
              onClick={() => handleReviewDeliverable('ACCEPTED')}
            >
              Accept Deliverable
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
};
