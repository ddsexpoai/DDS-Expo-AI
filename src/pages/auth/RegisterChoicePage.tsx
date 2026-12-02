import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Briefcase, UserCheck, ArrowRight } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { BrandLogo } from '../../components/common/BrandLogo';

export const RegisterChoicePage: React.FC = () => {
  const [selectedType, setSelectedType] = useState<'seller' | 'freelancer'>('seller');
  const navigate = useNavigate();

  const handleProceed = () => {
    if (selectedType === 'freelancer') {
      navigate('/freelancer/register');
    } else {
      navigate('/seller/register');
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 py-12 bg-brand-surface">
      <div className="w-full max-w-xl space-y-8 text-center">
        <div className="space-y-2.5">
          <Link to="/" className="inline-flex items-center justify-center">
            <BrandLogo variant="primary" height={36} />
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink tracking-tight">
            Join as a client or freelancer
          </h1>
          <p className="text-xs sm:text-sm text-brand-muted">
            Select how you plan to use the DDS Expo AI platform.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
          {/* Client / Seller Box */}
          <div
            onClick={() => setSelectedType('seller')}
            className={`p-6 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
              selectedType === 'seller'
                ? 'border-brand-primary bg-white shadow-xs'
                : 'border-brand-border bg-white hover:border-brand-light'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
                <Briefcase className="w-5 h-5" />
              </div>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                  selectedType === 'seller'
                    ? 'border-brand-primary bg-brand-primary'
                    : 'border-brand-border'
                }`}
              >
                {selectedType === 'seller' && <div className="w-2 h-2 rounded-full bg-white" />}
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-brand-ink">
                I&apos;m a client, hiring for a project
              </h3>
              <p className="text-xs text-brand-muted leading-relaxed">
                Post contracts, review proposals from verified engineers and designers, and release escrow upon milestone approval.
              </p>
            </div>
          </div>

          {/* Freelancer Box */}
          <div
            onClick={() => setSelectedType('freelancer')}
            className={`p-6 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
              selectedType === 'freelancer'
                ? 'border-brand-primary bg-white shadow-xs'
                : 'border-brand-border bg-white hover:border-brand-light'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </div>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                  selectedType === 'freelancer'
                    ? 'border-brand-primary bg-brand-primary'
                    : 'border-brand-border'
                }`}
              >
                {selectedType === 'freelancer' && <div className="w-2 h-2 rounded-full bg-white" />}
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-brand-ink">
                I&apos;m a freelancer, looking for work
              </h3>
              <p className="text-xs text-brand-muted leading-relaxed">
                Build your verified technical profile, apply to top-budget client opportunities, and get paid with milestone security.
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-xs mx-auto space-y-3">
          <Button
            variant="primary"
            size="lg"
            className="w-full font-semibold"
            onClick={handleProceed}
            rightIcon={<ArrowRight className="w-4 h-4" />}
          >
            {selectedType === 'seller' ? 'Join as Client / Seller' : 'Apply as Freelancer'}
          </Button>

          <p className="text-xs text-brand-muted">
            Already have an account?{' '}
            <Link to="/login" className="text-brand-primary font-semibold hover:text-brand-deep">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
