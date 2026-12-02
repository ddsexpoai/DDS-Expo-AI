import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck,
  FolderGit2,
  Plus,
  Trash2,
  XCircle,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ddsApi } from '../../services/ddsApi';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { Modal } from '../../components/common/Modal';
import { DashboardErrorBoundary } from '../../components/common/ErrorBoundary';
import { formatStatus } from '../../utils/format';

export const StaffDashboardPage: React.FC = () => {
  const [portal, setPortal] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Decline modal
  const [decliningAssignment, setDecliningAssignment] = useState<any | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [respondingId, setRespondingId] = useState<string | null>(null);

  // Availability form
  const [workingHours, setWorkingHours] = useState('');
  const [weeklyAvailableHours, setWeeklyAvailableHours] = useState(40);
  const [leaveNote, setLeaveNote] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [savingAvail, setSavingAvail] = useState(false);

  // Portfolio form
  const [pfTitle, setPfTitle] = useState('');
  const [pfDesc, setPfDesc] = useState('');
  const [pfTech, setPfTech] = useState('');
  const [pfGithub, setPfGithub] = useState('');
  const [pfLive, setPfLive] = useState('');
  const [pfCategory, setPfCategory] = useState<'SELF_REPORTED' | 'EXTERNAL_VERIFIED'>('SELF_REPORTED');
  const [addingPf, setAddingPf] = useState(false);

  // Offer response modal
  const [offerModal, setOfferModal] = useState<{ offer: any; decision: 'ACCEPTED' | 'DECLINED' } | null>(null);
  const [offerNote, setOfferNote] = useState('');

  const loadPortal = async () => {
    try {
      setLoading(true);
      const data: any = await ddsApi.getStaffPortal();
      setPortal(data);
      setWorkingHours(data.staff?.workingHours || '09:30 AM – 06:30 PM IST');
      setWeeklyAvailableHours(data.staff?.weeklyAvailableHours ?? 40);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load internal staff portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
  }, []);

  const handleAcceptAssignment = async (assignmentId: string) => {
    setRespondingId(assignmentId);
    setErrorMsg(null);
    try {
      await ddsApi.acceptAssignment(assignmentId);
      setSuccessMsg('Assignment accepted! Project workspace is now active.');
      await loadPortal();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to accept assignment.');
    } finally {
      setRespondingId(null);
    }
  };

  const handleDeclineAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decliningAssignment || !declineReason.trim()) return;
    setRespondingId(decliningAssignment.id);
    setErrorMsg(null);
    try {
      await ddsApi.declineAssignment(decliningAssignment.id, declineReason.trim());
      setDecliningAssignment(null);
      setDeclineReason('');
      setSuccessMsg('Assignment declined. Matching engine is notifying the next ranked candidate.');
      await loadPortal();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to decline assignment.');
    } finally {
      setRespondingId(null);
    }
  };

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAvail(true);
    setErrorMsg(null);
    try {
      const nextLeave = [...(portal?.staff?.leaveSchedule || [])];
      if (leaveStart && leaveEnd) {
        nextLeave.push({ startDate: leaveStart, endDate: leaveEnd, reason: leaveNote || 'Scheduled Leave' });
      }
      await ddsApi.updateStaffAvailability({
        workingHours,
        weeklyAvailableHours: Number(weeklyAvailableHours),
        leaveSchedule: nextLeave,
      });
      setLeaveStart('');
      setLeaveEnd('');
      setLeaveNote('');
      setSuccessMsg('Availability and leave schedule saved.');
      await loadPortal();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update availability.');
    } finally {
      setSavingAvail(false);
    }
  };

  const handleAddPortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pfTitle.trim() || !pfDesc.trim()) return;
    setAddingPf(true);
    setErrorMsg(null);
    try {
      await ddsApi.createPortfolio({
        title: pfTitle.trim(),
        description: pfDesc.trim(),
        category: pfCategory,
        technologies: pfTech
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        githubUrl: pfGithub.trim() || undefined,
        liveUrl: pfLive.trim() || undefined,
      });
      setPfTitle('');
      setPfDesc('');
      setPfTech('');
      setPfGithub('');
      setPfLive('');
      setSuccessMsg('Portfolio work item submitted.');
      await loadPortal();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit portfolio item.');
    } finally {
      setAddingPf(false);
    }
  };

  const handleRespondOffer = async () => {
    if (!offerModal) return;
    try {
      await ddsApi.respondToOffer(offerModal.offer.id, offerModal.decision, offerNote);
      setOfferModal(null);
      setOfferNote('');
      setSuccessMsg(`Offer letter marked as ${offerModal.decision}.`);
      await loadPortal();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to respond to offer letter.');
    }
  };

  const staff = portal?.staff;
  const capacityPct = staff
    ? Math.min(100, Math.round(((staff.currentWorkloadHours || 0) / Math.max(1, staff.weeklyAvailableHours || 40)) * 100))
    : 0;

  return (
    <DashboardLayout role="staff">
      <DashboardErrorBoundary sectionName="Internal Staff Portal">
      <div className="space-y-6">
        {errorMsg && <Alert type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}
        {successMsg && <Alert type="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}

        {loading ? (
          <div className="bg-white rounded-2xl border border-brand-border p-12 text-center text-sm text-brand-muted">
            Loading internal staff portal...
          </div>
        ) : !staff ? (
          <div className="bg-white rounded-2xl border border-brand-border p-12 text-center text-sm text-brand-muted">
            No internal staff profile linked to this account yet.
          </div>
        ) : (
          <>
            {/* Top Staff Profile & Capacity Card */}
            <div className="dds-gradient-dark text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-brand-primary border border-white/20">
                    {staff.employeeId}
                  </span>
                  <span className="text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded bg-white/15">
                    {staff.level} · {staff.department}
                  </span>
                </div>
                <h1 className="text-2xl font-extrabold">{staff.fullName}</h1>
                <p className="text-xs text-brand-border">
                  {staff.designation} · Joined {staff.joiningDate} · {staff.workingHours}
                </p>
              </div>

              <div className="bg-white/10 border border-white/15 rounded-xl p-4 min-w-[260px] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-brand-border">Weekly Capacity Load</span>
                  <span className="font-extrabold text-brand-light">
                    {staff.currentWorkloadHours} / {staff.weeklyAvailableHours} hrs ({capacityPct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-white/20 rounded-full overflow-hidden">
                  <div className="h-2.5 bg-brand-light rounded-full" style={{ width: `${capacityPct}%` }} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* LEFT: Project Assignments + Offers */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-brand-primary" />
                    <span>Matched Project Assignments ({portal.assignments.length})</span>
                  </h2>

                  {portal.assignments.length === 0 ? (
                    <p className="text-xs text-brand-muted py-6 text-center">No project assignments dispatched yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {portal.assignments.map((a: any) => (
                        <div key={a.id} className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-brand-ink">{a.projectTitle}</h3>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                a.status === 'PENDING'
                                  ? 'bg-amber-100 text-amber-800'
                                  : a.status === 'ACCEPTED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-brand-border text-brand-deep'
                              }`}
                            >
                              {formatStatus(a.status)}
                            </span>
                          </div>
                          <p className="text-xs text-brand-muted">
                            Match Score: <strong>{Math.round(a.matchScore)}%</strong> · {a.explanation}
                          </p>
                          <p className="text-[11px] text-brand-subtle">
                            Expires: {new Date(a.expiresAt).toLocaleString()}
                          </p>

                          <div className="flex flex-wrap gap-2 pt-1">
                            {a.status === 'PENDING' && (
                              <>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  isLoading={respondingId === a.id}
                                  onClick={() => handleAcceptAssignment(a.id)}
                                  leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                >
                                  Accept Assignment
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setDecliningAssignment(a)}
                                  leftIcon={<XCircle className="w-3.5 h-3.5" />}
                                >
                                  Decline
                                </Button>
                              </>
                            )}
                            {a.status === 'ACCEPTED' && (
                              <Button to={`/projects/${a.projectId}/workspace`} variant="primary" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                                  Open Workspace
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Offer Letters */}
                <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-brand-primary" />
                    <span>HR Offer Letters ({portal.offers.length})</span>
                  </h2>
                  {portal.offers.length === 0 ? (
                    <p className="text-xs text-brand-muted">No offer letters assigned to your profile.</p>
                  ) : (
                    <div className="space-y-3">
                      {portal.offers.map((o: any) => (
                        <div key={o.id} className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-brand-ink">{o.designation} — {o.department}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-brand-border text-brand-primary">
                              {o.status}
                            </span>
                          </div>
                          <p className="text-brand-muted">
                            Compensation: {o.compensationCurrency} {o.compensationAmount.toLocaleString()} / {o.compensationPeriod} · Joining {o.joiningDate}
                          </p>
                          {o.status === 'ISSUED' && (
                            <div className="flex gap-2 pt-1">
                              <Button variant="primary" size="sm" onClick={() => setOfferModal({ offer: o, decision: 'ACCEPTED' })}>
                                Accept Offer
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => setOfferModal({ offer: o, decision: 'DECLINED' })}>
                                Decline
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Portfolio */}
                <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep flex items-center gap-2">
                    <FolderGit2 className="w-4 h-4 text-brand-primary" />
                    <span>Portfolio & Engineering Proof ({portal.portfolio.length})</span>
                  </h2>

                  <form onSubmit={handleAddPortfolio} className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-brand-surface p-4 rounded-xl border border-brand-border">
                    <input
                      type="text"
                      value={pfTitle}
                      onChange={(e) => setPfTitle(e.target.value)}
                      placeholder="Project / Case Study Title"
                      className="text-xs border border-brand-border rounded-lg p-2 bg-white focus:outline-none focus:border-brand-primary"
                      required
                    />
                    <select
                      aria-label="Portfolio item type"
                      value={pfCategory}
                      onChange={(e) => setPfCategory(e.target.value as any)}
                      className="text-xs border border-brand-border rounded-lg p-2 bg-white focus:outline-none focus:border-brand-primary"
                    >
                      <option value="SELF_REPORTED">Self-Reported Work</option>
                      <option value="EXTERNAL_VERIFIED">External Proof (Needs HR Verification)</option>
                    </select>
                    <textarea
                      rows={2}
                      value={pfDesc}
                      onChange={(e) => setPfDesc(e.target.value)}
                      placeholder="Architecture, role, and measurable outcomes..."
                      className="sm:col-span-2 text-xs border border-brand-border rounded-lg p-2 bg-white focus:outline-none focus:border-brand-primary"
                      required
                    />
                    <input
                      type="text"
                      value={pfTech}
                      onChange={(e) => setPfTech(e.target.value)}
                      placeholder="Technologies (e.g. React, TypeScript, Node.js)"
                      className="text-xs border border-brand-border rounded-lg p-2 bg-white focus:outline-none focus:border-brand-primary"
                    />
                    <input
                      type="url"
                      value={pfGithub}
                      onChange={(e) => setPfGithub(e.target.value)}
                      placeholder="GitHub / Repo URL (optional)"
                      className="text-xs border border-brand-border rounded-lg p-2 bg-white focus:outline-none focus:border-brand-primary"
                    />
                    <div className="sm:col-span-2 flex justify-end">
                      <Button type="submit" variant="primary" size="sm" isLoading={addingPf} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                        Add Portfolio Item
                      </Button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    {portal.portfolio.map((item: any) => (
                      <div key={item.id} className="p-3 rounded-lg border border-brand-border flex items-start justify-between gap-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-brand-ink">{item.title}</span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-lavender text-brand-primary">
                              {item.category} · {item.verificationStatus}
                            </span>
                          </div>
                          <p className="text-brand-muted mt-0.5">{item.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => ddsApi.deletePortfolio(item.id).then(loadPortal)}
                          className="text-brand-subtle hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT: Digital ID Card Summary + Availability + Time Logs */}
              <div className="lg:col-span-5 space-y-6">
                {/* Digital ID Card Status */}
                <div className="bg-white rounded-xl border border-brand-border p-6 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-brand-primary" />
                    <span>Official DDS Expo ID Card</span>
                  </h3>
                  {portal.idCard ? (
                    <div className="p-4 rounded-xl dds-gradient-dark text-white space-y-2 text-xs shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-brand-light">{portal.idCard.employeeId}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                          {portal.idCard.status} (v{portal.idCard.version})
                        </span>
                      </div>
                      <p className="text-sm font-bold">{portal.idCard.fullName}</p>
                      <p className="text-brand-border">{portal.idCard.designation} · {portal.idCard.department}</p>
                      <p className="text-[11px] text-brand-border">Valid Till: {portal.idCard.validTill}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-brand-muted">
                      No active ID card issued yet. HR can generate and issue your card from the ID Card Center.
                    </p>
                  )}
                </div>

                {/* Availability & Leave Schedule */}
                <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-brand-primary" />
                    <span>Availability & Leave Schedule</span>
                  </h3>
                  <form onSubmit={handleSaveAvailability} className="space-y-3 text-xs">
                    <div>
                      <label htmlFor="staffdashboardpage-working-hours" className="block font-semibold text-brand-muted mb-1">Working Hours</label>
                      <input id="staffdashboardpage-working-hours"
                        type="text"
                        value={workingHours}
                        onChange={(e) => setWorkingHours(e.target.value)}
                        className="w-full border border-brand-lilac rounded-lg p-2"
                      />
                    </div>
                    <div>
                      <label htmlFor="staffdashboardpage-weekly-available-hours" className="block font-semibold text-brand-muted mb-1">Weekly Available Hours</label>
                      <input id="staffdashboardpage-weekly-available-hours"
                        type="number"
                        min={0}
                        max={80}
                        value={weeklyAvailableHours}
                        onChange={(e) => setWeeklyAvailableHours(Number(e.target.value))}
                        className="w-full border border-brand-lilac rounded-lg p-2"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="staffdashboardpage-add-leave-from" className="block font-semibold text-brand-muted mb-1">Add Leave From</label>
                        <input id="staffdashboardpage-add-leave-from"
                          type="date"
                          value={leaveStart}
                          onChange={(e) => setLeaveStart(e.target.value)}
                          className="w-full border border-brand-lilac rounded-lg p-2"
                        />
                      </div>
                      <div>
                        <label htmlFor="staffdashboardpage-to" className="block font-semibold text-brand-muted mb-1">To</label>
                        <input id="staffdashboardpage-to"
                          type="date"
                          value={leaveEnd}
                          onChange={(e) => setLeaveEnd(e.target.value)}
                          className="w-full border border-brand-lilac rounded-lg p-2"
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      value={leaveNote}
                      onChange={(e) => setLeaveNote(e.target.value)}
                      placeholder="Leave reason (optional)"
                      className="w-full border border-brand-lilac rounded-lg p-2"
                    />
                    <Button type="submit" variant="primary" size="sm" isLoading={savingAvail} className="w-full">
                      Update Availability
                    </Button>
                  </form>
                </div>

                {/* Recent Time Logs */}
                <div className="bg-white rounded-xl border border-brand-border p-6 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-brand-primary" />
                    <span>Logged Hours ({portal.timeLogs.length} entries)</span>
                  </h3>
                  {portal.timeLogs.length === 0 ? (
                    <p className="text-xs text-brand-muted">No time logged yet.</p>
                  ) : (
                    <div className="divide-y divide-brand-lavender text-xs">
                      {portal.timeLogs.slice(0, 8).map((l: any) => (
                        <div key={l.id} className="py-2 flex justify-between">
                          <span className="truncate text-brand-ink">{l.description}</span>
                          <span className="font-bold text-brand-primary shrink-0 ml-2">{l.hours}h</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
      </DashboardErrorBoundary>

      {/* Decline Assignment Modal */}
      <Modal
        isOpen={Boolean(decliningAssignment)}
        onClose={() => setDecliningAssignment(null)}
        title="Decline Assignment"
        description="Please provide a reason so the matching engine can automatically escalate to the next best engineer."
      >
        <form onSubmit={handleDeclineAssignment} className="space-y-4">
          <textarea
            rows={3}
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            placeholder="Reason for declining (e.g., overlapping sprint deadline, domain mismatch)..."
            className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setDecliningAssignment(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" isLoading={Boolean(respondingId)}>
              Confirm Decline
            </Button>
          </div>
        </form>
      </Modal>

      {/* Offer Response Modal */}
      <Modal
        isOpen={Boolean(offerModal)}
        onClose={() => setOfferModal(null)}
        title={offerModal?.decision === 'ACCEPTED' ? 'Accept Offer Letter' : 'Decline Offer Letter'}
      >
        <div className="space-y-4">
          <p className="text-xs text-brand-muted">
            Position: <strong>{offerModal?.offer.designation}</strong> ({offerModal?.offer.department})
          </p>
          <textarea
            rows={3}
            value={offerNote}
            onChange={(e) => setOfferNote(e.target.value)}
            placeholder="Optional response note for HR..."
            className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setOfferModal(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleRespondOffer}>
              Confirm {offerModal?.decision}
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
};
