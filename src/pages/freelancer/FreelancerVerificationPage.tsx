import React, { useEffect, useState } from 'react';
import { Camera, Check, FileCheck2, Loader2, ShieldCheck, Upload, Info, BadgeCheck } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { FileRef, Kyc, KYC_STATUS_LABEL, MarketApiError, ServiceCategoryKey, formatDateTime, marketApi } from '../../services/marketApi';
import { ServiceIcon } from '../../components/market/ServiceIcon';
import { Skeleton } from '../../components/common/Skeleton';
import { VerificationBanner } from './FreelancerHomePage';

const CATEGORY_OPTIONS: Array<{ key: ServiceCategoryKey; title: string; icon: string }> = [
  { key: 'FLYERS_DESIGN', title: 'Flyers & Posters', icon: 'Image' },
  { key: 'SOCIAL_MEDIA', title: 'Social Media Marketing', icon: 'Megaphone' },
  { key: 'BRANDING', title: 'Branding & Logo', icon: 'Palette' },
  { key: 'REELS_VIDEO', title: 'Reels & Video', icon: 'Clapperboard' },
  { key: 'ADS_LEADS', title: 'Ads & Lead Generation', icon: 'Target' },
  { key: 'WEBSITES_APPS', title: 'Websites & Apps', icon: 'Globe' },
  { key: 'OTHER', title: 'Other work', icon: 'HelpCircle' },
];

const LANGUAGES = ['Telugu', 'Hindi', 'English', 'Tamil', 'Kannada', 'Malayalam', 'Marathi', 'Bengali', 'Urdu', 'Odia'];

type DocKey = 'aadhaarFront' | 'aadhaarBack' | 'selfie' | 'pan';
const DOC_FIELD: Record<DocKey, keyof Kyc> = {
  aadhaarFront: 'aadhaarFrontFileId',
  aadhaarBack: 'aadhaarBackFileId',
  selfie: 'selfieFileId',
  pan: 'panFileId',
};

const DocUpload: React.FC<{
  label: string;
  hint: string;
  file: FileRef | null;
  disabled: boolean;
  capture?: 'user' | 'environment';
  busy: boolean;
  onPick: (f: File) => void;
}> = ({ label, hint, file, disabled, capture, busy, onPick }) => (
  <div className="rounded-2xl border-2 border-dashed border-brand-border p-4 space-y-2 bg-white">
    <p className="text-sm font-extrabold text-brand-ink">{label}</p>
    <p className="text-xs text-brand-muted">{hint}</p>
    {file && file.mimeType.startsWith('image/') && (
      <img src={file.url} alt={label} className="w-full h-36 object-cover rounded-xl border border-brand-border" />
    )}
    {file && !file.mimeType.startsWith('image/') && (
      <p className="text-sm font-semibold text-emerald-800 flex items-center gap-1">
        <FileCheck2 className="w-4 h-4" /> {file.name}
      </p>
    )}
    {!disabled && (
      <label className="min-h-11 inline-flex items-center gap-2 px-4 rounded-xl bg-brand-lavender text-brand-deep text-sm font-bold cursor-pointer">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : capture ? <Camera className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
        {file ? 'Change photo' : 'Take or upload photo'}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          capture={capture}
          className="sr-only"
          onChange={(e) => e.target.files?.[0] && onPick(e.target.files[0])}
        />
      </label>
    )}
    {file && (
      <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
        <Check className="w-3.5 h-3.5" /> Uploaded
      </p>
    )}
  </div>
);

export const FreelancerVerificationPage: React.FC = () => {
  const [kyc, setKyc] = useState<Kyc | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [links, setLinks] = useState('');

  useEffect(() => {
    marketApi
      .myKyc()
      .then((k) => {
        setKyc(k);
        setLinks(k.portfolioLinks.join('\n'));
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const editable = Boolean(kyc?.canEdit);
  const approved = kyc?.status === 'APPROVED';
  const set = <K extends keyof Kyc>(k: K, v: Kyc[K]) => setKyc((prev) => (prev ? { ...prev, [k]: v } : prev));

  const payload = (k: Kyc): Partial<Kyc> => ({
    fullName: k.fullName,
    phone: k.phone,
    whatsapp: k.whatsapp,
    city: k.city,
    state: k.state,
    serviceCategories: k.serviceCategories,
    languages: k.languages,
    experienceYears: k.experienceYears,
    about: k.about,
    portfolioLinks: links.split(/\s+/).filter(Boolean),
    aadhaarLast4: k.aadhaarLast4,
    aadhaarFrontFileId: k.aadhaarFrontFileId,
    aadhaarBackFileId: k.aadhaarBackFileId,
    selfieFileId: k.selfieFileId,
    panFileId: k.panFileId,
    sampleWorkFileIds: k.sampleWorkFileIds,
  });

  const save = async (quiet = false, next?: Kyc) => {
    const k = next || kyc;
    if (!k) return null;
    setSaving(true);
    setError(null);
    try {
      const { data } = await marketApi.saveKyc(payload(k));
      setKyc(data);
      if (!quiet) setNotice('Saved.');
      return data;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const uploadDoc = async (key: DocKey, f: File) => {
    if (!kyc) return;
    setUploading(key);
    setError(null);
    try {
      const ref = await marketApi.uploadKycFile(f);
      const next = { ...kyc, [DOC_FIELD[key]]: ref.id, files: { ...kyc.files, [key]: ref } } as Kyc;
      setKyc(next);
      await save(true, next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(null);
    }
  };

  const uploadSample = async (list: FileList | null) => {
    if (!kyc || !list) return;
    setUploading('samples');
    try {
      let next = kyc;
      for (const f of Array.from(list).slice(0, 6 - kyc.sampleWorkFileIds.length)) {
        const ref = await marketApi.uploadKycFile(f);
        next = { ...next, sampleWorkFileIds: [...next.sampleWorkFileIds, ref.id], files: { ...next.files, samples: [...next.files.samples, ref] } };
      }
      setKyc(next);
      await save(true, next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(null);
    }
  };

  const submit = async () => {
    const saved = await save(true);
    if (!saved) return;
    setSaving(true);
    try {
      const { data, message } = await marketApi.submitKyc();
      setKyc(data);
      setNotice(message || 'Submitted.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError((e as MarketApiError).message);
    } finally {
      setSaving(false);
    }
  };

  const input = 'w-full min-h-12 rounded-xl border border-brand-border px-4 text-base focus:border-brand-primary focus:outline-none disabled:bg-brand-surface';

  return (
    <DashboardLayout role="freelancer">
      <div className="max-w-3xl mx-auto space-y-6 pb-16">
        <header className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-brand-primary" /> Verification
          </h1>
          <p className="text-sm text-brand-muted">
            DDS checks every freelancer so customers can trust you. Your documents are private — only the DDS team can see them.
          </p>
        </header>

        {loading || !kyc ? (
          <Skeleton className="h-96 w-full rounded-2xl" />
        ) : (
          <>
            <VerificationBanner kyc={kyc} />
            {notice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-semibold text-emerald-900" role="status">
                {notice}
              </div>
            )}
            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800" role="alert">
                {error}
              </div>
            )}

            <section aria-labelledby="about-h" className="bg-white rounded-2xl border border-brand-border p-5 space-y-4">
              <h2 id="about-h" className="text-lg font-extrabold text-brand-ink">
                1. About you
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="kyc-name" className="text-sm font-bold">Full name (as on Aadhaar)</label>
                  <input id="kyc-name" className={input} disabled={!editable} value={kyc.fullName} onChange={(e) => set('fullName', e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="kyc-phone" className="text-sm font-bold">Mobile number</label>
                  <input id="kyc-phone" type="tel" inputMode="tel" className={input} disabled={!editable} value={kyc.phone} onChange={(e) => set('phone', e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="kyc-wa" className="text-sm font-bold">WhatsApp number (optional)</label>
                  <input id="kyc-wa" type="tel" inputMode="tel" className={input} disabled={!editable && !approved} value={kyc.whatsapp || ''} onChange={(e) => set('whatsapp', e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="kyc-city" className="text-sm font-bold">City</label>
                    <input id="kyc-city" className={input} disabled={!editable} value={kyc.city} onChange={(e) => set('city', e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="kyc-state" className="text-sm font-bold">State</label>
                    <input id="kyc-state" className={input} disabled={!editable} value={kyc.state} onChange={(e) => set('state', e.target.value)} />
                  </div>
                </div>
              </div>
            </section>

            <section aria-labelledby="work-h" className="bg-white rounded-2xl border border-brand-border p-5 space-y-4">
              <h2 id="work-h" className="text-lg font-extrabold text-brand-ink">
                2. Your work
              </h2>
              <div className="space-y-2" role="group" aria-labelledby="svc-label">
                <p id="svc-label" className="text-sm font-bold">Services you offer (choose all that fit)</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CATEGORY_OPTIONS.map((c) => {
                    const on = kyc.serviceCategories.includes(c.key);
                    return (
                      <button
                        key={c.key}
                        type="button"
                        aria-pressed={on}
                        disabled={!editable && !approved}
                        onClick={() =>
                          set('serviceCategories', on ? kyc.serviceCategories.filter((x) => x !== c.key) : [...kyc.serviceCategories, c.key])
                        }
                        className={`min-h-14 rounded-2xl border-2 px-3 py-2 text-sm font-bold flex items-center gap-2 text-left ${
                          on ? 'bg-brand-primary border-brand-primary text-white' : 'bg-white border-brand-border text-brand-ink'
                        }`}
                      >
                        <ServiceIcon name={c.icon} className="w-5 h-5 shrink-0" /> {c.title}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2" role="group" aria-labelledby="lang-label">
                <p id="lang-label" className="text-sm font-bold">Languages you speak</p>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map((l) => {
                    const on = kyc.languages.includes(l);
                    return (
                      <button
                        key={l}
                        type="button"
                        aria-pressed={on}
                        disabled={!editable && !approved}
                        onClick={() => set('languages', on ? kyc.languages.filter((x) => x !== l) : [...kyc.languages, l])}
                        className={`min-h-11 px-4 rounded-full border-2 text-sm font-bold ${
                          on ? 'bg-brand-primary border-brand-primary text-white' : 'bg-white border-brand-border'
                        }`}
                      >
                        {l}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid sm:grid-cols-[160px_1fr] gap-4">
                <div className="space-y-1">
                  <label htmlFor="kyc-exp" className="text-sm font-bold">Years of experience</label>
                  <input
                    id="kyc-exp"
                    type="number"
                    min={0}
                    max={50}
                    className={input}
                    disabled={!editable && !approved}
                    value={kyc.experienceYears}
                    onChange={(e) => set('experienceYears', Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="kyc-about" className="text-sm font-bold">About your work</label>
                  <textarea
                    id="kyc-about"
                    rows={3}
                    className="w-full rounded-xl border border-brand-border p-3 text-base focus:border-brand-primary focus:outline-none"
                    disabled={!editable && !approved}
                    value={kyc.about}
                    onChange={(e) => set('about', e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="kyc-links" className="text-sm font-bold">Links to your work (Instagram, Behance, YouTube…) — one per line</label>
                <textarea
                  id="kyc-links"
                  rows={2}
                  className="w-full rounded-xl border border-brand-border p-3 text-sm focus:border-brand-primary focus:outline-none"
                  disabled={!editable && !approved}
                  value={links}
                  onChange={(e) => setLinks(e.target.value)}
                  placeholder="https://"
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-bold">Sample work (up to 6 photos)</p>
                <div className="flex flex-wrap gap-2">
                  {kyc.files.samples.map((f) => (
                    <a key={f.id} href={f.url} target="_blank" rel="noreferrer">
                      {f.mimeType.startsWith('image/') ? (
                        <img src={f.url} alt={f.name} className="w-20 h-20 object-cover rounded-xl border border-brand-border" />
                      ) : (
                        <span className="w-20 h-20 rounded-xl border border-brand-border flex items-center justify-center text-xs p-1 text-center">{f.name}</span>
                      )}
                    </a>
                  ))}
                  {(editable || approved) && kyc.sampleWorkFileIds.length < 6 && (
                    <label className="w-20 h-20 rounded-xl border-2 border-dashed border-brand-border flex items-center justify-center cursor-pointer" aria-label="Add sample work">
                      {uploading === 'samples' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                      <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => uploadSample(e.target.files)} />
                    </label>
                  )}
                </div>
              </div>
              {approved && (
                <button type="button" onClick={() => save()} disabled={saving} className="min-h-11 px-5 rounded-xl bg-brand-primary text-white font-bold">
                  Save work details
                </button>
              )}
            </section>

            <section aria-labelledby="id-h" className="bg-white rounded-2xl border border-brand-border p-5 space-y-4">
              <h2 id="id-h" className="text-lg font-extrabold text-brand-ink">
                3. Identity check
              </h2>
              <div className="flex gap-2 rounded-xl bg-sky-50 border border-sky-200 p-3 text-sm text-sky-900">
                <Info className="w-5 h-5 shrink-0" />
                <p>
                  Please upload a <strong>masked Aadhaar</strong> — the version where only the last 4 digits are visible. You can download it
                  from the official myAadhaar website or app. We never ask for your full Aadhaar number.
                </p>
              </div>
              <div className="space-y-1 max-w-xs">
                <label htmlFor="kyc-last4" className="text-sm font-bold">Last 4 digits of Aadhaar</label>
                <input
                  id="kyc-last4"
                  inputMode="numeric"
                  maxLength={4}
                  className={input}
                  disabled={!editable}
                  value={kyc.aadhaarLast4}
                  onChange={(e) => set('aadhaarLast4', e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <DocUpload label="Aadhaar — front" hint="Clear photo, all corners visible" file={kyc.files.aadhaarFront} disabled={!editable} busy={uploading === 'aadhaarFront'} capture="environment" onPick={(f) => uploadDoc('aadhaarFront', f)} />
                <DocUpload label="Aadhaar — back" hint="Clear photo, all corners visible" file={kyc.files.aadhaarBack} disabled={!editable} busy={uploading === 'aadhaarBack'} capture="environment" onPick={(f) => uploadDoc('aadhaarBack', f)} />
                <DocUpload label="Your photo (selfie)" hint="Face clearly visible, good light" file={kyc.files.selfie} disabled={!editable} busy={uploading === 'selfie'} capture="user" onPick={(f) => uploadDoc('selfie', f)} />
                <DocUpload label="PAN card (optional)" hint="Needed later for payouts" file={kyc.files.pan} disabled={!editable} busy={uploading === 'pan'} onPick={(f) => uploadDoc('pan', f)} />
              </div>
            </section>

            {editable && (
              <section aria-label="Submit" className="bg-white rounded-2xl border border-brand-border p-5 space-y-4">
                <label className="flex items-start gap-3 text-sm cursor-pointer">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-5 h-5 accent-brand-primary" />
                  <span>
                    I agree that the DDS team may check these documents, call me, and keep them privately to verify my identity. They will not be shown to customers.
                  </span>
                </label>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => save()} disabled={saving} className="min-h-12 px-5 rounded-2xl border-2 border-brand-border font-bold">
                    Save for later
                  </button>
                  <button
                    type="button"
                    onClick={submit}
                    disabled={!consent || saving}
                    className="min-h-12 px-6 rounded-2xl bg-brand-primary text-white font-extrabold inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-5 h-5 animate-spin" />} Send to DDS for checking
                  </button>
                </div>
              </section>
            )}

            {kyc.history.length > 0 && (
              <section aria-labelledby="hist-h" className="bg-white rounded-2xl border border-brand-border p-5 space-y-2">
                <h2 id="hist-h" className="text-base font-extrabold text-brand-ink flex items-center gap-2">
                  <BadgeCheck className="w-5 h-5" /> Status: {KYC_STATUS_LABEL[kyc.status]}
                </h2>
                <ol className="space-y-2">
                  {[...kyc.history].reverse().map((h, i) => (
                    <li key={i} className="text-sm border-l-2 border-brand-border pl-3">
                      <p className="font-bold">{h.action}</p>
                      {h.note && <p className="text-brand-muted">{h.note}</p>}
                      <p className="text-xs text-brand-subtle">{formatDateTime(h.at)}</p>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};
