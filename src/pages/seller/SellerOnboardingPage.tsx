import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Building,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Globe,
  MapPin,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Alert } from '../../components/common/Alert';
import { BrandLogo } from '../../components/common/BrandLogo';

const INDUSTRIES = [
  'Technology & Software (SaaS)',
  'E-Commerce & Retail',
  'Healthcare & Life Sciences',
  'Financial Services & Fintech',
  'Media, Entertainment & Gaming',
  'Consulting & Professional Services',
  'Education & EdTech',
  'Manufacturing & Logistics',
];

export const SellerOnboardingPage: React.FC = () => {
  const { user, completeSellerOnboarding, uploadAvatar } = useAuth();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const returnTo = (() => {
    const from = (routerLocation.state as any)?.from;
    return from?.pathname ? `${from.pathname}${from.search || ''}` : '/customer/dashboard';
  })();

  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState(`${user?.firstName || 'My'} Ventures`);
  const [industry, setIndustry] = useState('Technology & Software (SaaS)');
  const [description, setDescription] = useState(
    'We are building high-quality technology solutions and seeking experienced freelance specialists to accelerate our milestone roadmaps.'
  );
  const [website, setWebsite] = useState('https://company.example.com');
  const [location, setLocation] = useState('New York, NY, USA');
  const [companySize, setCompanySize] = useState('11-50');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculateCompletion = () => {
    let score = 20; // user basic info
    if (businessName.trim().length > 1) score += 20;
    if (industry.trim().length > 1) score += 15;
    if (description.trim().length >= 20) score += 20;
    if (website.trim().length > 3) score += 10;
    if (location.trim().length > 1) score += 10;
    if (avatarPreview || user?.profileImage) score += 5;
    return Math.min(100, score);
  };

  const currentScore = calculateCompletion();

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleFinish = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      if (avatarFile) {
        await uploadAvatar(avatarFile);
      }

      await completeSellerOnboarding({
        businessName: businessName || `${user?.firstName}'s Team`,
        industry,
        description,
        website,
        location,
        companySize,
      });

      navigate(returnTo);
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message || 'Could not save your details. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    navigate(returnTo);
  };

  return (
    <div className="min-h-screen bg-brand-surface flex flex-col justify-between py-12 px-4 sm:px-6">
      <div className="max-w-xl mx-auto w-full space-y-6">
        {/* Top Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex flex-col items-center gap-1.5">
            <BrandLogo variant="primary" height={34} />
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              Your business details
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-brand-ink tracking-tight">
            Complete your employer profile
          </h1>
          <p className="text-xs text-brand-muted">
            Welcome, <strong className="text-brand-ink">{user?.firstName}</strong>. A detailed organization profile attracts top specialists.
          </p>
        </div>

        {/* Progress & Completion Meter */}
        <div className="bg-white p-4 rounded-xl border border-brand-border space-y-2 shadow-2xs">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-brand-muted">
              Step {step} of 5
            </span>
            <span className="font-bold text-brand-primary tabular-nums">
              Profile {currentScore}% complete
            </span>
          </div>
          <div className="w-full bg-brand-lavender rounded-full h-2 overflow-hidden">
            <div
              className="bg-brand-primary h-2 rounded-full transition-all duration-300"
              style={{ width: `${(step / 5) * 100}%` }}
            />
          </div>
        </div>

        {error && <Alert type="error" message={error} onDismiss={() => setError(null)} />}

        {/* Step Container Card */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-brand-border space-y-6 shadow-xs min-h-[380px] flex flex-col justify-between">
          {/* STEP 1: Business / Personal Name */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  Step 1
                </span>
                <h2 className="text-lg font-bold text-brand-ink">
                  What is your business or entity name?
                </h2>
                <p className="text-xs text-brand-muted">
                  This will be displayed on all project postings and contracts.
                </p>
              </div>

              <Input
                label="Organization or Business Name"
                placeholder="e.g. Apex Dynamics, Sarah's Studio..."
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                autoFocus
              />

              <div className="space-y-1">
                <label className="text-xs font-semibold text-brand-ink block">Company Size</label>
                <div className="grid grid-cols-4 gap-2">
                  {['1-10', '11-50', '51-200', '200+'].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setCompanySize(sz)}
                      className={`py-2 text-xs font-medium rounded-lg border text-center transition-colors cursor-pointer ${
                        companySize === sz
                          ? 'border-brand-primary bg-brand-lavender text-brand-deep font-bold'
                          : 'border-brand-border text-brand-muted hover:border-brand-secondary'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Industry */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  Step 2
                </span>
                <h2 className="text-lg font-bold text-brand-ink">
                  What industry describes your operations?
                </h2>
                <p className="text-xs text-brand-subtle">
                  Matches your listings with specialists having relevant domain context.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {INDUSTRIES.map((ind) => (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => setIndustry(ind)}
                    className={`p-3 text-left text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                      industry === ind
                        ? 'border-brand-primary bg-brand-lavender text-brand-deep font-bold shadow-2xs'
                        : 'border-brand-border text-brand-ink hover:border-brand-secondary'
                    }`}
                  >
                    {ind}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: Description */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  Step 3
                </span>
                <h2 className="text-lg font-bold text-brand-ink">
                  Describe what your organization builds
                </h2>
                <p className="text-xs text-brand-muted">
                  Briefly explain your mission, products, and collaboration culture.
                </p>
              </div>

              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="We build enterprise solutions and collaborate with specialized freelance talent on critical software delivery..."
                className="w-full text-xs p-3 border border-brand-border rounded-lg focus:outline-none focus:border-brand-primary bg-white text-brand-ink"
              />
            </div>
          )}

          {/* STEP 4: Website */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  Step 4
                </span>
                <h2 className="text-lg font-bold text-brand-ink">
                  Company website or online presence
                </h2>
                <p className="text-xs text-brand-muted">
                  Freelancers review company websites to verify legitimacy before submitting bids.
                </p>
              </div>

              <Input
                label="Website URL"
                placeholder="https://yourcompany.com"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                leftIcon={<Globe className="w-4 h-4" />}
                autoFocus
              />
            </div>
          )}

          {/* STEP 5: Location & Brand Logo */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  Step 5
                </span>
                <h2 className="text-lg font-bold text-brand-ink">
                  Location & organization emblem
                </h2>
                <p className="text-xs text-brand-muted">
                  Set headquarters location and upload a logo.
                </p>
              </div>

              <Input
                label="Headquarters / Primary City"
                placeholder="e.g. San Francisco, CA, USA"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                leftIcon={<MapPin className="w-4 h-4" />}
              />

              <div className="flex items-center gap-4 p-3 bg-brand-surface rounded-xl border border-brand-border">
                <div className="w-14 h-14 rounded-xl bg-brand-lavender border border-brand-border overflow-hidden flex items-center justify-center shrink-0">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <Building className="w-6 h-6 text-brand-secondary" />
                  )}
                </div>
                <div className="space-y-1">
                  <label className="cursor-pointer">
                    <span className="text-xs font-semibold text-brand-primary hover:text-brand-deep bg-white border border-brand-border px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 shadow-2xs">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Logo</span>
                    </span>
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/webp"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-brand-subtle">JPG, PNG or WebP under 5MB</p>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-brand-border">
            {step > 1 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStep(step - 1)}
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              >
                Back
              </Button>
            ) : (
              <button
                type="button"
                onClick={handleSkip}
                className="text-xs text-brand-subtle hover:text-brand-muted font-medium"
              >
                Skip for now
              </button>
            )}

            {step < 5 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setStep(step + 1)}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={handleFinish}
                isLoading={isSubmitting}
                rightIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
              >
                Complete Onboarding
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
