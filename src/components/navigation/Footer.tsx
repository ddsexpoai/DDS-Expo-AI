import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { ddsApi } from '../../services/ddsApi';
import { BrandLogo } from '../common/BrandLogo';

export const Footer: React.FC = () => {
  const [brand, setBrand] = useState<any>(null);

  useEffect(() => {
    ddsApi.getBrandSettings().then(setBrand).catch(() => {});
  }, []);

  const platformName = brand?.platformName || 'DDS Expo AI';
  const legalEntity = brand?.legalEntity || 'DDS Expo AI';
  const canonicalUrl = brand?.canonicalUrl || 'https://ddsexpoai.ai';

  return (
    <footer className="dds-gradient-dark text-brand-border text-xs border-t border-brand-primary/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="mb-10 pb-8 border-b border-white/15 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <BrandLogo variant="white" height={34} />
            <p className="mt-3 text-xs text-brand-border/85 max-w-md leading-relaxed">
              Order flyers, reels, ads, branding and websites by voice. DDS-verified freelancers, live tracking, delivery you confirm.
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-white bg-white/10 border border-white/15 px-3.5 py-2 rounded-xl w-fit">
            <ShieldCheck className="w-4 h-4 text-brand-light shrink-0" />
            <span className="font-medium">DDS-verified freelancers</span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 mb-12">
          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
              Services
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/services" className="text-brand-border/80 hover:text-white transition-colors">
                  All services
                </Link>
              </li>
              <li>
                <Link to="/order/flyers_design" className="text-brand-border/80 hover:text-white transition-colors">
                  Flyers & posters
                </Link>
              </li>
              <li>
                <Link to="/order/reels_video" className="text-brand-border/80 hover:text-white transition-colors">
                  Reels & video
                </Link>
              </li>
              <li>
                <Link to="/order/ads_leads" className="text-brand-border/80 hover:text-white transition-colors">
                  Ads & leads
                </Link>
              </li>
              <li>
                <Link to="/order/social_media" className="text-brand-border/80 hover:text-white transition-colors">
                  Social media marketing
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
              For Customers
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/start" className="text-brand-border/80 hover:text-white transition-colors">
                  Speak your need
                </Link>
              </li>
              <li>
                <Link to="/customer/register" className="text-brand-border/80 hover:text-white transition-colors">
                  Create customer account
                </Link>
              </li>
              <li>
                <Link to="/my-orders" className="text-brand-border/80 hover:text-white transition-colors">
                  Track my orders
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="text-brand-border/80 hover:text-white transition-colors">
                  How it works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
              For Freelancers
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/freelancer/register" className="text-brand-border/80 hover:text-white transition-colors">
                  Join as a freelancer
                </Link>
              </li>
              <li>
                <Link to="/freelancer/verification" className="text-brand-border/80 hover:text-white transition-colors">
                  Get verified
                </Link>
              </li>
              <li>
                <Link to="/freelancer/dashboard" className="text-brand-border/80 hover:text-white transition-colors">
                  Freelancer home
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
              Organization
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/about" className="text-brand-border/80 hover:text-white transition-colors">
                  About {platformName}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-brand-border/80 hover:text-white transition-colors">
                  Contact & Support
                </Link>
              </li>
              {brand?.supportEmail && (
                <li className="text-brand-border/75 break-all">{brand.supportEmail}</li>
              )}
              {brand?.hrEmail && (
                <li className="text-brand-border/75 break-all">HR: {brand.hrEmail}</li>
              )}
              {brand?.registeredAddress && (
                <li className="text-brand-border/75">{brand.registeredAddress}</li>
              )}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
              Legal
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/privacy" className="text-brand-border/80 hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-brand-border/80 hover:text-white transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="text-brand-border/80 hover:text-white transition-colors">
                  Admin portal
                </Link>
              </li>
              <li>
                <a
                  href={canonicalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand-border/80 hover:text-white transition-colors"
                >
                  {canonicalUrl}
                </a>
              </li>
              <li>
                <a
                  href="https://ddsexpo.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand-border/80 hover:text-white transition-colors"
                >
                  Parent Brand: ddsexpo.in
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-brand-border/80 text-xs">
            © {new Date().getFullYear()} {legalEntity}. All rights reserved. ·{' '}
            <Link to="/privacy" className="underline hover:text-white">
              Privacy
            </Link>{' '}
            ·{' '}
            <Link to="/terms" className="underline hover:text-white">
              Terms
            </Link>
          </p>
          {brand?.socialHandle && (
            <span className="text-brand-border/80 text-xs">{brand.socialHandle}</span>
          )}
        </div>
      </div>
    </footer>
  );
};
