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
              Voice-first AI project architecture and curated developer matching built for fast, transparent delivery.
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-white bg-white/10 border border-white/15 px-3.5 py-2 rounded-xl w-fit">
            <ShieldCheck className="w-4 h-4 text-brand-light shrink-0" />
            <span className="font-medium">Escrow Protected & AI Verified Delivery</span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 mb-12">
          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
              Marketplace
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/start-project" className="text-brand-border/80 hover:text-white transition-colors">
                  Start Your Project
                </Link>
              </li>
              <li>
                <Link to="/find-work" className="text-brand-border/80 hover:text-white transition-colors">
                  Browse Projects
                </Link>
              </li>
              <li>
                <Link to="/find-freelancers" className="text-brand-border/80 hover:text-white transition-colors">
                  Find Developers
                </Link>
              </li>
              <li>
                <Link to="/categories" className="text-brand-border/80 hover:text-white transition-colors">
                  Services
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="text-brand-border/80 hover:text-white transition-colors">
                  How It Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
              For Developers
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/freelancer/register" className="text-brand-border/80 hover:text-white transition-colors">
                  Join Freelance Network
                </Link>
              </li>
              <li>
                <Link to="/find-work" className="text-brand-border/80 hover:text-white transition-colors">
                  Open Briefs
                </Link>
              </li>
              <li>
                <Link to="/freelancer/dashboard" className="text-brand-border/80 hover:text-white transition-colors">
                  Freelancer Workspace
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-brand-border/80 hover:text-white transition-colors">
                  Internal Staff Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
              For Clients
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/start-project" className="text-brand-border/80 hover:text-white transition-colors">
                  Voice-to-Brief AI
                </Link>
              </li>
              <li>
                <Link to="/seller/register" className="text-brand-border/80 hover:text-white transition-colors">
                  Create Client Account
                </Link>
              </li>
              <li>
                <Link to="/seller/dashboard" className="text-brand-border/80 hover:text-white transition-colors">
                  Client Dashboard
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
              Governance
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/admin/login" className="text-brand-border/80 hover:text-white transition-colors">
                  Admin & HR Console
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
            © {new Date().getFullYear()} {legalEntity}. All rights reserved.
          </p>
          {brand?.socialHandle && (
            <span className="text-brand-border/80 text-xs">{brand.socialHandle}</span>
          )}
        </div>
      </div>
    </footer>
  );
};
