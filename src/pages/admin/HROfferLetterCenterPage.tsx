import React, { useEffect, useState } from 'react';
import {
  FileCheck,
  Download,
  Send,
  CheckCircle2,
  Ban,
  Plus,
  RefreshCw,
  Mail,
  History,
  FileText,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { ddsApi, BrandSettings } from '../../services/ddsApi';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { Modal } from '../../components/common/Modal';
import { BrandLogo } from '../../components/common/BrandLogo';

async function loadSvgLogoPngDataUrl(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 660;
      canvas.height = 144;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export const HROfferLetterCenterPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('HR_WRITE');

  const [templates, setTemplates] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [brand, setBrand] = useState<BrandSettings | null>(null);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedOffer, setSelectedOffer] = useState<any | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  // Form state
  const [templateId, setTemplateId] = useState('tpl-fulltime');
  const [staffId, setStaffId] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [employmentType, setEmploymentType] = useState('FULL_TIME');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().split('T')[0]);
  const [workArrangement, setWorkArrangement] = useState('Hybrid');
  const [workLocation, setWorkLocation] = useState('Remote / HQ');
  const [compensationAmount, setCompensationAmount] = useState(60000);
  const [compensationCurrency, setCompensationCurrency] = useState('INR');
  const [compensationPeriod, setCompensationPeriod] = useState('MONTHLY');
  const [reportingManager, setReportingManager] = useState('Engineering Director');
  const [probationMonths, setProbationMonths] = useState(3);
  const [noticeDays, setNoticeDays] = useState(30);
  const [benefitsClause, setBenefitsClause] = useState(
    'Standard statutory benefits, confidentiality obligations, and IP assignment agreement.'
  );
  const [saving, setSaving] = useState(false);

  // Template modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplType, setTplType] = useState('FULL_TIME');
  const [tplSubject, setTplSubject] = useState('Employment Offer — {{designation}} at {{companyName}}');
  const [tplBody, setTplBody] = useState(
    'Date: {{issueDate}}\n\nDear {{candidateName}},\n\nWe are pleased to offer you the position of {{designation}} in {{department}} at {{companyName}} starting {{joiningDate}}.\n\nCompensation: {{compensationCurrency}} {{compensationAmount}} ({{compensationPeriod}}).\nReporting Manager: {{reportingManager}}.\nProbation: {{probationMonths}} months | Notice Period: {{noticeDays}} days.\n\n{{benefitsClause}}\n\nSincerely,\nHR Team, {{companyName}}'
  );

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tpls, list, staff, brandSettings] = await Promise.all([
        ddsApi.listOfferTemplates(),
        ddsApi.listOfferLetters(),
        ddsApi.listInternalStaff(),
        ddsApi.getBrandSettings().catch(() => null),
      ]);
      setBrand(brandSettings as BrandSettings | null);
      setTemplates(tpls);
      setOffers(list);
      setStaffList(staff);
      if (tpls.length && !tpls.some((t) => t.id === templateId)) {
        setTemplateId(tpls[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load HR offer letters.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const populateFormFromOffer = (o: any) => {
    setSelectedOffer(o);
    setEditingId(o.id);
    setTemplateId(o.templateId || 'tpl-fulltime');
    setStaffId(o.staffId || '');
    setCandidateName(o.candidateName || '');
    setCandidateEmail(o.candidateEmail || '');
    setDesignation(o.designation || '');
    setDepartment(o.department || 'Engineering');
    setEmploymentType(o.employmentType || 'FULL_TIME');
    setJoiningDate(o.joiningDate || '');
    setWorkArrangement(o.workArrangement || 'Hybrid');
    setWorkLocation(o.workLocation || '');
    setCompensationAmount(o.compensationAmount || 0);
    setCompensationCurrency(o.compensationCurrency || 'INR');
    setCompensationPeriod(o.compensationPeriod || 'MONTHLY');
    setReportingManager(o.reportingManager || '');
    setProbationMonths(o.probationMonths ?? 3);
    setNoticeDays(o.noticeDays ?? 30);
    setBenefitsClause(o.benefitsClause || '');
  };

  const resetDraft = () => {
    setSelectedOffer(null);
    setEditingId(undefined);
    setStaffId('');
    setCandidateName('');
    setCandidateEmail('');
    setDesignation('');
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const saved = await ddsApi.saveOfferLetter(
        {
          templateId,
          staffId: staffId || undefined,
          candidateName,
          candidateEmail,
          designation,
          department,
          employmentType,
          joiningDate,
          workArrangement,
          workLocation,
          compensationAmount: Number(compensationAmount),
          compensationCurrency,
          compensationPeriod,
          reportingManager,
          probationMonths: Number(probationMonths),
          noticeDays: Number(noticeDays),
          benefitsClause,
        },
        editingId
      );
      setSelectedOffer(saved);
      setEditingId(saved.id);
      setSuccessMsg(`Offer letter draft saved (v${saved.version}).`);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save offer letter.');
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (id: string, action: 'submit-review' | 'approve' | 'issue' | 'revoke') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await ddsApi.transitionOfferLetter(id, action);
      setSelectedOffer(updated);
      if (action === 'issue') {
        const lastDelivery = updated.deliveryHistory?.[updated.deliveryHistory.length - 1];
        setSuccessMsg(
          lastDelivery?.status === 'SENT'
            ? `Offer letter issued and emailed to ${updated.candidateEmail}.`
            : `Offer letter status set to ISSUED. Email delivery status: ${lastDelivery?.status || 'PENDING_PROVIDER_CONFIG'}.`
        );
      } else {
        setSuccessMsg(`Offer letter updated to ${updated.status}.`);
      }
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || `Failed to ${action} offer letter.`);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await ddsApi.saveOfferTemplate({
        name: tplName,
        employmentType: tplType,
        subject: tplSubject,
        bodyTemplate: tplBody,
      });
      setTplModalOpen(false);
      setTplName('');
      setSuccessMsg('Offer letter template saved.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save template.');
    }
  };

  const handleDownloadPdf = async (offer: any) => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const logoPng = await loadSvgLogoPngDataUrl('/assets/dds-expo-ai-logo.svg');
    const issueDateFormatted = new Date(offer.issuedAt || offer.updatedAt || Date.now()).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const drawPageHeader = () => {
      if (logoPng) {
        doc.addImage(logoPng, 'PNG', 20, 14, 52, 11.4, undefined, 'FAST');
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.setTextColor(76, 29, 149);
        doc.text('DDS Expo AI', 20, 22);
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(31, 22, 53);
      doc.text('Official Employment Offer Letter', 20, 33);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(115, 107, 136);
      doc.text(`Date of Issue: ${issueDateFormatted}  |  Candidate: ${offer.candidateName}`, 20, 39.5);

      doc.setDrawColor(109, 40, 217);
      doc.setLineWidth(0.5);
      doc.line(20, 43.5, 190, 43.5);
    };

    drawPageHeader();

    const bodyText = String(offer.renderedContent || '')
      // Letters created by older versions ended with their own signatory lines; the PDF adds a signature block.
      .replace(/\n+Authorized Signatory,\s*\nHuman Resources[^\n]*\s*$/, '')
      .replace(/ \((per [a-z]+|fixed stipend)\)/gi, ' $1')
      .replace(/FULL_TIME/g, 'Full-time')
      .replace(/REMOTE_CONTRACT/g, 'Remote Staff')
      .replace(/INTERNSHIP/g, 'Internship')
      .replace(/\/MONTHLY\b/gi, ' per month')
      .replace(/\/ANNUAL\b/gi, ' per annum');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(31, 22, 53);

    const paragraphs = bodyText.split('\n');
    let y = 52;
    const lineHeight = 5.0;
    const maxBottomY = 266;
    const signatureBlockHeight = 34;

    for (const para of paragraphs) {
      if (para.trim() === '') {
        y += 3.5;
        if (y > maxBottomY) {
          doc.addPage();
          drawPageHeader();
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(10.5);
          doc.setTextColor(31, 22, 53);
          y = 52;
        }
        continue;
      }

      const wrappedLines: string[] = doc.splitTextToSize(para, 170);
      for (const wLine of wrappedLines) {
        if (y + lineHeight > maxBottomY) {
          doc.addPage();
          drawPageHeader();
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(10.5);
          doc.setTextColor(31, 22, 53);
          y = 52;
        }
        doc.text(wLine, 20, y);
        y += lineHeight;
      }
      y += 1.5;
    }

    // Add formal Signatory & Candidate Acceptance block (kept on the same page when it fits)
    if (y + 6 + signatureBlockHeight > maxBottomY) {
      doc.addPage();
      drawPageHeader();
      y = 52;
    } else {
      y += 6;
    }
    const companyLabel = brand?.legalEntity || brand?.platformName || 'DDS Expo AI';
    const signatoryName = (brand?.hrSignatoryName || '').trim();
    const signatoryTitle = (brand?.hrSignatoryTitle || '').trim() || 'Head of Human Resources';

    doc.setDrawColor(233, 221, 251);
    doc.setLineWidth(0.3);
    doc.line(20, y, 190, y);
    y += 8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(76, 29, 149);
    doc.text(`For ${companyLabel} (Authorized Signatory)`, 20, y);
    doc.text('Candidate Acceptance & Acknowledgement', 110, y);
    y += 14;

    doc.setDrawColor(167, 139, 250);
    doc.line(20, y, 85, y);
    doc.line(110, y, 185, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(115, 107, 136);
    if (signatoryName) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(31, 22, 53);
      doc.text(signatoryName, 20, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(115, 107, 136);
      doc.text(signatoryTitle, 20, y + 4.5);
      doc.text(`Date: ${issueDateFormatted}`, 20, y + 9);
    } else {
      doc.text(signatoryTitle, 20, y);
      doc.text(`Date: ${issueDateFormatted}`, 20, y + 4.5);
    }
    doc.text(`Signature of ${offer.candidateName}`, 110, y);
    doc.text('Date: ______________', 110, y + 4.5);

    // Draw footer with Page X of Y on every page
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setDrawColor(233, 221, 251);
      doc.setLineWidth(0.3);
      doc.line(20, 276, 190, 276);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(115, 107, 136);
      doc.text('DDS Expo AI · https://ddsexpoai.ai · Confidential Employment Document', 20, 282);
      doc.text(`Page ${p} of ${totalPages}`, 190, 282, { align: 'right' });
    }

    doc.save(`DDS-Offer_${offer.candidateName.replace(/\s+/g, '-')}.pdf`);
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div className="dds-gradient-dark text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-brand-light" />
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">DDS Expo HR Offer Letter Center</h1>
            </div>
            <p className="text-xs text-brand-border mt-1">
              Template management, structured approval workflow, versioned audit trail, PDF export, and candidate delivery tracking.
            </p>
          </div>
          <div className="flex gap-2">
            {canWrite && (
              <Button variant="outline-inverse" size="sm" onClick={() => setTplModalOpen(true)} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                New Template
              </Button>
            )}
            <Button variant="outline-inverse" size="sm" onClick={loadAll} leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}>
              Refresh
            </Button>
          </div>
        </div>

        {errorMsg && <Alert type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}
        {successMsg && <Alert type="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Builder Form */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-brand-border p-6 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-brand-ink">
                {editingId ? `Edit Offer (${selectedOffer?.status})` : 'Create Offer Letter Draft'}
              </h2>
              {editingId && (
                <Button variant="ghost" size="sm" onClick={resetDraft}>
                  New Draft
                </Button>
              )}
            </div>

            <form onSubmit={handleSaveOffer} className="space-y-3 text-xs">
              <div>
                <label htmlFor="hrofferlettercenterpage-offer-template" className="block font-semibold text-brand-muted mb-1">Offer Template</label>
                <select id="hrofferlettercenterpage-offer-template"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                  className="w-full border border-brand-lilac rounded-lg p-2 bg-white"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.employmentType === 'FULL_TIME' ? 'Full-Time' : t.employmentType === 'REMOTE_CONTRACT' ? 'Remote Staff' : 'Internship'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="hrofferlettercenterpage-link-to-internal-staff-optional" className="block font-semibold text-brand-muted mb-1">Link to Internal Staff (optional)</label>
                <select id="hrofferlettercenterpage-link-to-internal-staff-optional"
                  value={staffId}
                  onChange={(e) => {
                    const st = staffList.find((s) => s.id === e.target.value);
                    setStaffId(e.target.value);
                    if (st) {
                      setCandidateName(st.fullName);
                      setCandidateEmail(st.email);
                      setDesignation(st.designation);
                      setDepartment(st.department);
                      setJoiningDate(st.joiningDate);
                    }
                  }}
                  className="w-full border border-brand-lilac rounded-lg p-2 bg-white"
                >
                  <option value="">New Candidate (Not yet in staff directory)</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>{s.employeeId} — {s.fullName}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="hrofferlettercenterpage-candidate-name" className="block font-semibold text-brand-muted mb-1">Candidate Name *</label>
                  <input id="hrofferlettercenterpage-candidate-name" type="text" value={candidateName} onChange={(e) => setCandidateName(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2" required />
                </div>
                <div>
                  <label htmlFor="hrofferlettercenterpage-candidate-email" className="block font-semibold text-brand-muted mb-1">Candidate Email *</label>
                  <input id="hrofferlettercenterpage-candidate-email" type="email" value={candidateEmail} onChange={(e) => setCandidateEmail(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2" required />
                </div>
                <div>
                  <label htmlFor="hrofferlettercenterpage-designation" className="block font-semibold text-brand-muted mb-1">Designation *</label>
                  <input id="hrofferlettercenterpage-designation" type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2" required />
                </div>
                <div>
                  <label htmlFor="hrofferlettercenterpage-department" className="block font-semibold text-brand-muted mb-1">Department</label>
                  <input id="hrofferlettercenterpage-department" type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2" />
                </div>
                <div>
                  <label htmlFor="hrofferlettercenterpage-joining-date" className="block font-semibold text-brand-muted mb-1">Joining Date</label>
                  <input id="hrofferlettercenterpage-joining-date" type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2" />
                </div>
                <div>
                  <label htmlFor="hrofferlettercenterpage-employment-type" className="block font-semibold text-brand-muted mb-1">Employment Type</label>
                  <select id="hrofferlettercenterpage-employment-type" value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2 bg-white">
                    <option value="FULL_TIME">Full-Time</option>
                    <option value="REMOTE_CONTRACT">Remote Staff</option>
                    <option value="INTERNSHIP">Internship</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="hrofferlettercenterpage-compensation" className="block font-semibold text-brand-muted mb-1">Compensation</label>
                  <input id="hrofferlettercenterpage-compensation" type="number" value={compensationAmount} onChange={(e) => setCompensationAmount(Number(e.target.value))} className="w-full border border-brand-lilac rounded-lg p-2" />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label htmlFor="hrofferlettercenterpage-currency" className="block font-semibold text-brand-muted mb-1">Currency</label>
                    <select id="hrofferlettercenterpage-currency" value={compensationCurrency} onChange={(e) => setCompensationCurrency(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2 bg-white">
                      <option value="INR">INR</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="hrofferlettercenterpage-period" className="block font-semibold text-brand-muted mb-1">Period</label>
                    <select id="hrofferlettercenterpage-period" value={compensationPeriod} onChange={(e) => setCompensationPeriod(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2 bg-white">
                      <option value="MONTHLY">Monthly</option>
                      <option value="ANNUAL">Annual</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="hrofferlettercenterpage-reporting-manager" className="block font-semibold text-brand-muted mb-1">Reporting Manager</label>
                  <input id="hrofferlettercenterpage-reporting-manager" type="text" value={reportingManager} onChange={(e) => setReportingManager(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2" />
                </div>
                <div>
                  <label htmlFor="hrofferlettercenterpage-work-arrangement" className="block font-semibold text-brand-muted mb-1">Work Arrangement</label>
                  <select id="hrofferlettercenterpage-work-arrangement"
                    value={workArrangement}
                    onChange={(e) => {
                      const next = e.target.value;
                      setWorkArrangement(next);
                      if (next.toLowerCase() === 'remote' && (!workLocation || workLocation === 'Remote / HQ')) {
                        setWorkLocation('Remote (India)');
                      }
                    }}
                    className="w-full border border-brand-lilac rounded-lg p-2 bg-white"
                  >
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote</option>
                    <option value="In-Office">In-Office</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label htmlFor="hrofferlettercenterpage-work-location" className="block font-semibold text-brand-muted mb-1">Work Location</label>
                  <input id="hrofferlettercenterpage-work-location"
                    type="text"
                    value={workLocation}
                    onChange={(e) => setWorkLocation(e.target.value)}
                    placeholder="e.g. Bengaluru HQ or Remote (India)"
                    className="w-full border border-brand-lilac rounded-lg p-2"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="hrofferlettercenterpage-benefits-confidentiality-clause" className="block font-semibold text-brand-muted mb-1">Benefits & Confidentiality Clause</label>
                <textarea id="hrofferlettercenterpage-benefits-confidentiality-clause" rows={3} value={benefitsClause} onChange={(e) => setBenefitsClause(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2" />
              </div>

              {canWrite && (
                <Button type="submit" variant="primary" size="md" isLoading={saving} className="w-full">
                  {editingId ? 'Save Updated Version' : 'Create Offer Draft'}
                </Button>
              )}
            </form>
          </div>

          {/* Right: Offer Preview & Registry */}
          <div className="xl:col-span-7 space-y-6">
            {selectedOffer && (
              <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-border pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-brand-ink">{selectedOffer.candidateName}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-lavender text-brand-primary border border-brand-border">
                        {selectedOffer.status} · v{selectedOffer.version}
                      </span>
                    </div>
                    <p className="text-xs text-brand-muted">{selectedOffer.designation} ({selectedOffer.candidateEmail})</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleDownloadPdf(selectedOffer)} leftIcon={<Download className="w-3.5 h-3.5" />}>
                      PDF
                    </Button>
                    {canWrite && selectedOffer.status === 'DRAFT' && (
                      <Button variant="secondary" size="sm" onClick={() => handleTransition(selectedOffer.id, 'submit-review')}>
                        Submit for HR Review
                      </Button>
                    )}
                    {canWrite && (selectedOffer.status === 'DRAFT' || selectedOffer.status === 'HR_REVIEW') && (
                      <Button variant="primary" size="sm" onClick={() => handleTransition(selectedOffer.id, 'approve')} leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                        Approve
                      </Button>
                    )}
                    {canWrite && (selectedOffer.status === 'APPROVED' || selectedOffer.status === 'ISSUED') && (
                      <Button variant="primary" size="sm" onClick={() => handleTransition(selectedOffer.id, 'issue')} leftIcon={<Send className="w-3.5 h-3.5" />}>
                        {selectedOffer.status === 'ISSUED' ? 'Resend Email' : 'Issue & Email'}
                      </Button>
                    )}
                    {canWrite && selectedOffer.status !== 'REVOKED' && (
                      <Button variant="ghost" size="sm" className="text-red-600" onClick={() => handleTransition(selectedOffer.id, 'revoke')} leftIcon={<Ban className="w-3.5 h-3.5" />}>
                        Revoke
                      </Button>
                    )}
                  </div>
                </div>

                {/* Branded A4 Document Preview */}
                <div className="print-a4-sheet rounded-xl bg-white border border-brand-border p-6 space-y-4 shadow-2xs">
                  <div className="flex items-center justify-between border-b-2 border-brand-primary pb-3">
                    <BrandLogo variant="primary" height={28} />
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-brand-deep">Official Employment Offer Letter</p>
                      <p className="text-[10px] text-brand-subtle">
                        Issued: {new Date(selectedOffer.issuedAt || selectedOffer.updatedAt || Date.now()).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-brand-ink whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto font-sans">
                    {selectedOffer.renderedContent}
                  </div>
                  <div className="pt-4 border-t border-brand-border grid grid-cols-2 gap-4 text-[11px] text-brand-muted">
                    <div>
                      <p className="font-bold text-brand-deep">For DDS Expo AI</p>
                      <p className="mt-4 pt-1 border-t border-brand-border text-[10px]">Authorized Signatory · Human Resources</p>
                    </div>
                    <div>
                      <p className="font-bold text-brand-deep">Candidate Acceptance</p>
                      <p className="mt-4 pt-1 border-t border-brand-border text-[10px]">Signature of {selectedOffer.candidateName} &amp; Date</p>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-brand-border flex items-center justify-between text-[10px] text-brand-subtle">
                    <span>DDS Expo AI · Human Resources</span>
                    <span>https://ddsexpoai.ai</span>
                  </div>
                </div>

                {selectedOffer.deliveryHistory?.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    <p className="font-bold text-brand-ink flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-brand-primary" />
                      <span>Delivery History</span>
                    </p>
                    {selectedOffer.deliveryHistory.map((d: any, i: number) => (
                      <div key={i} className="p-2 rounded bg-brand-surface border border-brand-border flex items-center justify-between">
                        <span className="text-brand-ink">{d.channel} → {d.recipient} ({d.status}{d.error ? `: ${d.error}` : ''})</span>
                        <span className="text-brand-subtle">{new Date(d.timestamp).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}

                {selectedOffer.versionHistory?.length > 0 && (
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-brand-ink flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-brand-primary" />
                      <span>Audit &amp; Version Trail</span>
                    </p>
                    {selectedOffer.versionHistory.map((v: any, i: number) => (
                      <div key={i} className="text-[11px] text-brand-muted flex justify-between">
                        <span>v{v.version} ({v.status}): {v.note} — {v.editedBy}</span>
                        <span className="text-brand-subtle">{new Date(v.timestamp).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Offer Letters Table */}
            <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
                <FileText className="w-4 h-4 text-brand-primary" />
                <span>Offer Letters ({offers.length})</span>
              </h2>
              {offers.length === 0 ? (
                <p className="text-xs text-brand-muted py-8 text-center">No offer letters drafted yet.</p>
              ) : (
                <div className="divide-y divide-brand-border text-xs">
                  {offers.map((o) => (
                    <div key={o.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-brand-ink">
                          {o.candidateName} — {o.designation}
                        </p>
                        <p className="text-[11px] text-brand-muted">
                          {o.candidateEmail} · {o.compensationCurrency} {o.compensationAmount.toLocaleString()}/{o.compensationPeriod} · v{o.version}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-lavender text-brand-deep border border-brand-border">
                          {o.status}
                        </span>
                        <Button variant="outline" size="sm" onClick={() => populateFormFromOffer(o)}>
                          Inspect / Manage
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* New Template Modal */}
      <Modal
        isOpen={tplModalOpen}
        onClose={() => setTplModalOpen(false)}
        title="Create Offer Letter Template"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveTemplate} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="Template Name (e.g., Senior AI Engineer Offer)"
              className="border border-brand-lilac rounded-lg p-2"
              required
            />
            <select
              value={tplType}
              onChange={(e) => setTplType(e.target.value)}
              className="border border-brand-lilac rounded-lg p-2 bg-white"
            >
              <option value="FULL_TIME">Full-Time</option>
              <option value="REMOTE_CONTRACT">Remote Staff</option>
              <option value="INTERNSHIP">Internship</option>
            </select>
          </div>
          <input
            type="text"
            value={tplSubject}
            onChange={(e) => setTplSubject(e.target.value)}
            placeholder="Email Subject"
            className="w-full border border-brand-lilac rounded-lg p-2"
            required
          />
          <textarea
            rows={8}
            value={tplBody}
            onChange={(e) => setTplBody(e.target.value)}
            className="w-full border border-brand-lilac rounded-lg p-2 font-mono"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setTplModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm">Save Template</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
