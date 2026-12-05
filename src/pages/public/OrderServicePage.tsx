import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Paperclip,
  Phone,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Loader2,
  Star,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  FileRef,
  MarketApiError,
  ServiceCategory,
  ServiceField,
  ServicePackage,
  VoiceFillResult,
  marketApi,
} from '../../services/marketApi';
import { ServiceIcon } from '../../components/market/ServiceIcon';
import { VoiceFill, VoiceNoteRef } from '../../components/market/VoiceFill';
import { Skeleton } from '../../components/common/Skeleton';

type Answers = Record<string, string | string[]>;

interface Draft {
  voiceNote?: VoiceNoteRef | null;
  answers: Answers;
  description: string;
  voiceTranscript: string;
  language: string;
  phone: string;
  title: string;
}


const FieldBlock: React.FC<{
  field: ServiceField;
  value: string | string[] | undefined;
  byVoice: boolean;
  onChange: (v: string | string[] | undefined) => void;
}> = ({ field, value, byVoice, onChange }) => {
  const id = `field-${field.key}`;
  const header = (
    <div className="flex items-center gap-2 flex-wrap">
      <span id={`${id}-label`} className="text-base font-extrabold text-brand-ink">
        {field.label}
        {field.required && <span className="text-red-600"> *</span>}
      </span>
      {byVoice && (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
          <Sparkles className="w-3 h-3" /> Filled from your voice
        </span>
      )}
    </div>
  );

  if (field.type === 'text' || field.type === 'number') {
    return (
      <div className="space-y-2">
        <label htmlFor={id}>{header}</label>
        <input
          id={id}
          type={field.type === 'number' ? 'number' : 'text'}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder={field.hint}
          className="w-full min-h-12 rounded-xl border border-brand-border px-4 text-base focus:border-brand-primary focus:outline-none"
        />
      </div>
    );
  }

  const multi = field.type === 'multi';
  const selected = new Set(Array.isArray(value) ? value : value ? [value] : []);
  return (
    <div className="space-y-2" role="group" aria-labelledby={`${id}-label`}>
      {header}
      {multi && <p className="text-xs text-brand-muted">You can choose more than one.</p>}
      <div className="flex flex-wrap gap-2">
        {(field.options || []).map((opt) => {
          const on = selected.has(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (multi) {
                  const next = new Set(selected);
                  if (on) next.delete(opt.value);
                  else next.add(opt.value);
                  onChange(next.size ? Array.from(next) : undefined);
                } else {
                  onChange(on ? undefined : opt.value);
                }
              }}
              className={`min-h-12 inline-flex items-center gap-2 px-4 rounded-2xl border-2 text-sm font-bold transition-colors ${
                on ? 'bg-brand-primary border-brand-primary text-white' : 'bg-white border-brand-border text-brand-ink hover:border-brand-primary'
              }`}
            >
              {opt.icon && <ServiceIcon name={opt.icon} className="w-5 h-5" />}
              {opt.label}
              {on && <Check className="w-4 h-4" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const BEST_TIMES = ['Morning (9–12)', 'Afternoon (12–4)', 'Evening (4–8)', 'Any time'];

interface ContactForm {
  name: string;
  phone: string;
  whatsappSame: boolean;
  whatsapp: string;
  email: string;
  businessName: string;
  businessType: string;
  city: string;
  bestTime: string;
}

const EMPTY_CONTACT: ContactForm = {
  name: '',
  phone: '',
  whatsappSame: true,
  whatsapp: '',
  email: '',
  businessName: '',
  businessType: '',
  city: '',
  bestTime: 'Any time',
};

const inputCls = 'w-full min-h-12 rounded-xl border border-brand-border px-4 text-base focus:border-brand-primary focus:outline-none';
const tenDigits = (v: string) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');

/** Guest orders are remembered on this phone so the customer can open the tracking page again. */
export function rememberGuestOrder(orderNumber: string, trackUrl: string, title: string) {
  try {
    const list = JSON.parse(localStorage.getItem('dds-guest-orders') || '[]') as Array<{ orderNumber: string; trackUrl: string; title: string; at: string }>;
    const next = [{ orderNumber, trackUrl, title, at: new Date().toISOString() }, ...list.filter((o) => o.orderNumber !== orderNumber)].slice(0, 20);
    localStorage.setItem('dds-guest-orders', JSON.stringify(next));
  } catch {
    // storage may be blocked; the link is also shown on screen
  }
}

export const OrderServicePage: React.FC = () => {
  const { category: categoryParam = '' } = useParams();
  const [params] = useSearchParams();
  const packageSlugParam = params.get('package') || '';
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [loading, setLoading] = useState(true);
  const draftKey = `dds-order-draft:${categoryParam}`;

  const prefill = (location.state as { prefill?: VoiceFillResult; language?: string; voiceNote?: VoiceNoteRef } | null) || null;

  const [answers, setAnswers] = useState<Answers>({});
  const [voiceKeys, setVoiceKeys] = useState<Set<string>>(new Set());
  const [description, setDescription] = useState('');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState(prefill?.language || 'Telugu');
  const [packageSlug, setPackageSlug] = useState(packageSlugParam);
  const [suggestedSlug, setSuggestedSlug] = useState<string | null>(null);
  const [contact, setContact] = useState<ContactForm>(EMPTY_CONTACT);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [files, setFiles] = useState<FileRef[]>([]);
  const [voiceNote, setVoiceNote] = useState<VoiceNoteRef | null>(prefill?.voiceNote || null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const restoredRef = useRef(false);
  const choicesRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    marketApi
      .catalog()
      .then((d) => {
        setCategories(d.categories);
        setPackages(d.packages);
      })
      .catch(() => setError('Could not load this service. Please refresh.'))
      .finally(() => setLoading(false));
  }, []);

  const pkg = useMemo(() => packages.find((p) => p.slug === packageSlug) || null, [packages, packageSlug]);
  const category = useMemo(() => {
    const fromParam = packages.find((p) => p.slug === packageSlugParam)?.category;
    const key = (fromParam || categoryParam).toUpperCase();
    return categories.find((c) => c.key === key) || null;
  }, [categories, categoryParam, packages, packageSlugParam]);
  const categoryPackages = useMemo(() => packages.filter((p) => category && p.category === category.key), [packages, category]);

  // Restore a draft kept while the customer signed in, or a voice result from the Start page.
  useEffect(() => {
    if (restoredRef.current || !category) return;
    restoredRef.current = true;
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw) as Draft & { contact?: ContactForm; packageSlug?: string };
        setAnswers(d.answers || {});
        setDescription(d.description || '');
        setVoiceTranscript(d.voiceTranscript || '');
        setLanguage(d.language || 'Telugu');
        setTitle(d.title || '');
        if (d.contact) setContact(d.contact);
        if (d.packageSlug) setPackageSlug(d.packageSlug);
        if (d.voiceNote) setVoiceNote(d.voiceNote);
        return;
      }
    } catch {
      // ignore broken drafts
    }
    if (prefill?.prefill && prefill.prefill.category === category.key) applyVoice(prefill.prefill, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  // Fill what we already know from the account.
  useEffect(() => {
    if (!user) return;
    setContact((c) => ({
      ...c,
      name: c.name || [user.firstName, user.lastName].filter(Boolean).join(' '),
      phone: c.phone || tenDigits(user.phone || ''),
      email: c.email || user.email || '',
    }));
  }, [user]);

  function applyVoice(r: VoiceFillResult, scroll = true) {
    setAnswers((prev) => ({ ...prev, ...r.answers }));
    setVoiceKeys(new Set(r.filledKeys));
    if (r.description) setDescription(r.description);
    if (r.transcript) setVoiceTranscript(r.transcript);
    if (r.title) setTitle(r.title);
    if (r.suggestedPackage) {
      setSuggestedSlug(r.suggestedPackage);
      setPackageSlug((cur) => cur || r.suggestedPackage || '');
    }
    const biz = r.answers?.businessName;
    if (typeof biz === 'string' && biz) setContact((c) => ({ ...c, businessName: c.businessName || biz }));
    if (scroll) window.setTimeout(() => choicesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
  }

  const missing = (category?.fields || []).filter((f) => f.required && !answers[f.key]);
  const needDescribed = missing.length === 0 || description.trim().length > 10 || voiceTranscript.length > 0 || Boolean(pkg) || Boolean(voiceNote);
  const phoneOk = /^[6-9]\d{9}$/.test(tenDigits(contact.phone));
  const contactOk = contact.name.trim().length > 1 && phoneOk && contact.businessName.trim().length > 1;
  const canSubmit = Boolean(category) && needDescribed && contactOk && acceptTerms;

  const saveDraft = () => {
    const d = { answers, description, voiceTranscript, language, phone: contact.phone, title, voiceNote, contact, packageSlug };
    sessionStorage.setItem(draftKey, JSON.stringify(d));
  };

  const onUpload = async (list: FileList | null) => {
    if (!list || !list.length) return;
    setUploading(true);
    setError(null);
    try {
      for (const f of Array.from(list).slice(0, 5 - files.length)) {
        const ref = await marketApi.uploadOrderFile(f);
        setFiles((prev) => [...prev, ref]);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!category) return;
    setError(null);
    if (isAuthenticated && user?.role !== 'SELLER') {
      setError('You are signed in as a freelancer or admin. Please sign out to place an order as a customer.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await marketApi.placeOrder({
        packageId: pkg?.id,
        category: category.key,
        answers,
        description,
        voiceTranscript,
        language,
        title: title || undefined,
        contact: {
          name: contact.name.trim(),
          phone: tenDigits(contact.phone),
          whatsapp: contact.whatsappSame ? undefined : tenDigits(contact.whatsapp) || undefined,
          email: contact.email.trim() || undefined,
          businessName: contact.businessName.trim(),
          businessType: contact.businessType.trim() || undefined,
          city: contact.city.trim() || undefined,
          bestTime: contact.bestTime || undefined,
        },
        acceptTerms,
        attachmentFileIds: files.map((f) => f.id),
        voiceNoteId: voiceNote?.id,
        voiceNoteToken: voiceNote?.token,
      });
      sessionStorage.removeItem(draftKey);
      if (isAuthenticated) {
        navigate(`/orders/${data.id}`, { state: { justPlaced: true } });
      } else {
        rememberGuestOrder(data.orderNumber, data.trackUrl, data.title);
        navigate(data.trackUrl, { state: { justPlaced: true } });
      }
    } catch (e) {
      const err = e as MarketApiError;
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!category) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-brand-ink">Service not found</h1>
        <Link to="/services" className="text-brand-primary font-bold underline">
          See all services
        </Link>
      </div>
    );
  }

  const setC = (k: keyof ContactForm) => (e: React.ChangeEvent<HTMLInputElement>) => setContact({ ...contact, [k]: e.target.value });

  return (
    <div className="bg-brand-surface min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-10 space-y-6">
        <Link to="/services" className="inline-flex items-center gap-1 text-sm font-bold text-brand-muted hover:text-brand-primary min-h-11">
          <ArrowLeft className="w-4 h-4" /> All services
        </Link>

        <header className="flex items-start gap-4">
          <span className="w-16 h-16 rounded-2xl flex items-center justify-center text-white shrink-0" style={{ backgroundColor: category.color }}>
            <ServiceIcon name={category.icon} className="w-8 h-8" />
          </span>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink">{category.title}</h1>
            <p className="text-sm text-brand-muted">{category.description}</p>
          </div>
        </header>

        <section aria-labelledby="speak-heading" className="bg-white rounded-2xl border-2 border-brand-primary/30 p-5 space-y-3">
          <h2 id="speak-heading" className="text-lg font-extrabold text-brand-ink">
            1. Speak your need <span className="text-sm font-semibold text-brand-muted">(easiest)</span>
          </h2>
          <VoiceFill
            category={category.key}
            language={language}
            onLanguageChange={setLanguage}
            onResult={(r) => applyVoice(r)}
            onVoiceNote={setVoiceNote}
            prompt="Tap the mic and say what you want"
          />
          {voiceNote && (
            <div className="rounded-xl bg-brand-surface border border-brand-border p-3 space-y-2">
              <p className="text-sm font-bold text-brand-ink">Your voice note is saved and will be sent with the order.</p>
              {voiceNote.playbackUrl && <audio controls src={voiceNote.playbackUrl} className="w-full" aria-label="Your voice note" />}
            </div>
          )}
        </section>

        {categoryPackages.length > 0 && (
          <section aria-labelledby="pkg-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-3">
            <h2 id="pkg-heading" className="text-lg font-extrabold text-brand-ink">
              2. DDS packages <span className="text-sm font-semibold text-brand-muted">(optional)</span>
            </h2>
            <p className="text-sm text-brand-muted">Pick one if it fits. Our team explains the details and the price on the call.</p>
            <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-labelledby="pkg-heading">
              {categoryPackages.map((p) => {
                const on = packageSlug === p.slug;
                const suggested = suggestedSlug === p.slug;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPackageSlug(on ? '' : p.slug)}
                    className={`text-left rounded-2xl border-2 p-4 space-y-2 transition-all ${
                      on ? 'border-brand-primary bg-brand-lavender' : 'border-brand-border bg-white hover:border-brand-primary'
                    } ${suggested ? 'ring-4 ring-emerald-300 dds-highlight' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-base font-extrabold text-brand-ink">{p.title}</span>
                      {on ? <Check className="w-5 h-5 text-brand-primary shrink-0" /> : null}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggested && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          <Sparkles className="w-3 h-3" /> Suggested from what you said
                        </span>
                      )}
                      {p.isDDSProduct && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-lavender text-brand-deep">
                          <Star className="w-3 h-3 fill-current" /> DDS package
                        </span>
                      )}
                      {p.frequency && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800">{p.frequency}</span>}
                    </div>
                    <ul className="space-y-1 text-sm text-brand-ink">
                      {p.includes.map((i) => (
                        <li key={i} className="flex items-start gap-2">
                          <BadgeCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> {i}
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section ref={choicesRef} aria-labelledby="choose-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-6 scroll-mt-4">
          <h2 id="choose-heading" className="text-lg font-extrabold text-brand-ink">
            {categoryPackages.length > 0 ? '3' : '2'}. Check or tap your choices
          </h2>
          {voiceKeys.size > 0 && (
            <p className="text-sm text-emerald-800 bg-emerald-50 rounded-lg p-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" /> The highlighted choices came from your voice. Tap to change any of them.
            </p>
          )}
          {category.fields.map((f) => (
            <div key={f.key} className={voiceKeys.has(f.key) ? 'rounded-2xl ring-4 ring-emerald-200 bg-emerald-50/40 p-3 -m-1 dds-highlight' : ''}>
              <FieldBlock
                field={f}
                value={answers[f.key]}
                byVoice={voiceKeys.has(f.key)}
                onChange={(v) =>
                  setAnswers((prev) => {
                    const next = { ...prev };
                    if (v === undefined) delete next[f.key];
                    else next[f.key] = v;
                    return next;
                  })
                }
              />
            </div>
          ))}

          <div className="space-y-2">
            <label htmlFor="order-description" className="text-base font-extrabold text-brand-ink">
              Anything else? <span className="text-sm font-semibold text-brand-muted">(optional)</span>
            </label>
            <textarea
              id="order-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Offer details, colours, text to put on the design, your shop address…"
              className="w-full rounded-xl border border-brand-border p-3 text-base focus:border-brand-primary focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <span className="text-base font-extrabold text-brand-ink block">Photos, logo or videos (optional)</span>
            {isAuthenticated ? (
              <>
                <label className="min-h-12 inline-flex items-center gap-2 px-4 rounded-2xl border-2 border-dashed border-brand-border text-sm font-bold text-brand-ink cursor-pointer hover:border-brand-primary">
                  {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />}
                  {uploading ? 'Uploading…' : 'Add photos or files'}
                  <input
                    type="file"
                    multiple
                    className="sr-only"
                    accept="image/*,video/mp4,video/quicktime,application/pdf,.doc,.docx,.zip"
                    onChange={(e) => onUpload(e.target.files)}
                    disabled={uploading || files.length >= 5}
                  />
                </label>
                {files.length > 0 && (
                  <ul className="space-y-1">
                    {files.map((f) => (
                      <li key={f.id} className="flex items-center justify-between gap-2 text-sm bg-brand-surface rounded-lg px-3 py-2">
                        <span className="truncate">{f.name}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${f.name}`}
                          onClick={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}
                          className="min-h-11 min-w-11 inline-flex items-center justify-center text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-sm text-brand-muted">
                You can send photos to our team on WhatsApp after the call, or{' '}
                <button
                  type="button"
                  className="font-bold text-brand-primary underline"
                  onClick={() => {
                    saveDraft();
                    navigate('/login', { state: { from: location, reason: 'order' } });
                  }}
                >
                  sign in
                </button>{' '}
                to add them now.
              </p>
            )}
          </div>
        </section>

        <section aria-labelledby="contact-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-4">
          <h2 id="contact-heading" className="text-lg font-extrabold text-brand-ink">
            {categoryPackages.length > 0 ? '4' : '3'}. Your business and contact details
          </h2>
          <p className="text-sm text-brand-muted">Only the DDS team sees your phone number and email. We call you to discuss everything.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="c-name" className="text-sm font-extrabold text-brand-ink">
                Your name <span className="text-red-600">*</span>
              </label>
              <input id="c-name" value={contact.name} onChange={setC('name')} autoComplete="name" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="c-phone" className="text-sm font-extrabold text-brand-ink flex items-center gap-1">
                <Phone className="w-4 h-4" /> Mobile number <span className="text-red-600">*</span>
              </label>
              <input
                id="c-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={contact.phone}
                onChange={setC('phone')}
                placeholder="10-digit mobile number"
                aria-invalid={contact.phone !== '' && !phoneOk}
                className={inputCls}
              />
              {contact.phone !== '' && !phoneOk && <p className="text-xs text-red-700">Please enter a 10-digit mobile number.</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="c-biz" className="text-sm font-extrabold text-brand-ink">
                Business or shop name <span className="text-red-600">*</span>
              </label>
              <input id="c-biz" value={contact.businessName} onChange={setC('businessName')} autoComplete="organization" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="c-type" className="text-sm font-extrabold text-brand-ink">
                Type of business
              </label>
              <input id="c-type" value={contact.businessType} onChange={setC('businessType')} placeholder="Sweet shop, clinic, school…" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="c-city" className="text-sm font-extrabold text-brand-ink">
                City or town
              </label>
              <input id="c-city" value={contact.city} onChange={setC('city')} autoComplete="address-level2" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="c-email" className="text-sm font-extrabold text-brand-ink">
                Email <span className="text-sm font-semibold text-brand-muted">(optional)</span>
              </label>
              <input id="c-email" type="email" value={contact.email} onChange={setC('email')} autoComplete="email" className={inputCls} />
            </div>
          </div>
          <label className="flex items-center gap-3 min-h-11 text-sm font-bold text-brand-ink">
            <input
              type="checkbox"
              checked={contact.whatsappSame}
              onChange={(e) => setContact({ ...contact, whatsappSame: e.target.checked })}
              className="w-5 h-5 accent-brand-primary"
            />
            My WhatsApp number is the same
          </label>
          {!contact.whatsappSame && (
            <div className="space-y-1.5">
              <label htmlFor="c-wa" className="text-sm font-extrabold text-brand-ink">
                WhatsApp number
              </label>
              <input id="c-wa" type="tel" inputMode="tel" value={contact.whatsapp} onChange={setC('whatsapp')} className={inputCls} />
            </div>
          )}
          <div className="space-y-2" role="group" aria-labelledby="c-time-label">
            <span id="c-time-label" className="text-sm font-extrabold text-brand-ink block">
              Best time to call you
            </span>
            <div className="flex flex-wrap gap-2">
              {BEST_TIMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={contact.bestTime === t}
                  onClick={() => setContact({ ...contact, bestTime: t })}
                  className={`min-h-11 px-4 rounded-2xl border-2 text-sm font-bold ${
                    contact.bestTime === t ? 'bg-brand-primary border-brand-primary text-white' : 'bg-white border-brand-border text-brand-ink hover:border-brand-primary'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section aria-label="Order summary" className="bg-white rounded-2xl border border-brand-border p-5 space-y-3">
          <h2 className="text-lg font-extrabold text-brand-ink">{categoryPackages.length > 0 ? '5' : '4'}. Place your order</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-brand-muted">Service</dt>
              <dd className="font-extrabold text-brand-ink">{pkg ? pkg.title : category.title}</dd>
            </div>
            <div>
              <dt className="text-brand-muted">Free changes</dt>
              <dd className="font-extrabold text-brand-ink flex items-center gap-1">
                <RefreshCw className="w-4 h-4" /> {pkg ? pkg.revisions : 2}
              </dd>
            </div>
          </dl>
          <div className="rounded-xl bg-brand-lavender p-4 text-sm text-brand-deep flex gap-3">
            <PhoneCall className="w-5 h-5 shrink-0 mt-0.5" />
            <p>
              <strong>No payment now.</strong> After you place the order, the DDS team will call you to understand your needs and tell you the price
              and timeline. Work starts only after you agree.
            </p>
          </div>
          <ul className="text-sm text-brand-ink space-y-1.5">
            <li className="flex gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> Only DDS-verified freelancers (identity checked by our team)
            </li>
            <li className="flex gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> Track every step, and confirm only when you receive the work
            </li>
          </ul>
          <label className="flex items-start gap-3 text-sm text-brand-ink min-h-11">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="w-5 h-5 mt-0.5 accent-brand-primary shrink-0"
            />
            <span>
              I agree to the{' '}
              <Link to="/terms" target="_blank" className="font-bold text-brand-primary underline">
                Terms &amp; Conditions
              </Link>{' '}
              and{' '}
              <Link to="/privacy" target="_blank" className="font-bold text-brand-primary underline">
                Privacy Policy
              </Link>
              , and I allow DDS to call me and keep my voice note for this order.
            </span>
          </label>
          {!needDescribed && (
            <p className="text-sm text-amber-800 bg-amber-50 rounded-lg p-3">
              Please answer: {missing.map((m) => m.label).join(', ')} — or speak your need above.
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-800 bg-red-50 rounded-lg p-3">
              {error}
            </p>
          )}
        </section>
      </div>

      <div className="sticky bottom-0 z-30 bg-white/95 backdrop-blur border-t border-brand-border">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-brand-muted truncate">{pkg ? pkg.title : category.title}</p>
            <p className="text-sm font-bold text-brand-ink truncate">
              {!contactOk ? 'Add your name, mobile and business' : !acceptTerms ? 'Tick the agreement box' : 'The DDS team will call you'}
            </p>
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit || submitting}
            className="min-h-12 px-6 sm:px-8 rounded-2xl bg-brand-primary text-white text-base font-extrabold disabled:opacity-50 inline-flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
            Place order
          </button>
        </div>
      </div>
    </div>
  );
};
