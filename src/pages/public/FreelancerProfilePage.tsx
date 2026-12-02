import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Clock,
  CheckCircle2,
  Globe,
  Award,
  GraduationCap,
  Share2,
  MessageSquare,
  ShieldCheck,
  Mic,
  ArrowLeft,
} from 'lucide-react';
import { Avatar } from '../../components/common/Avatar';
import { Rating } from '../../components/common/Rating';
import { Button } from '../../components/common/Button';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Modal } from '../../components/common/Modal';
import { Alert } from '../../components/common/Alert';
import { EmptyState } from '../../components/common/EmptyState';
import { marketplaceApi } from '../../services/marketplaceApi';
import { Freelancer } from '../../types';

export const FreelancerProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [freelancer, setFreelancer] = useState<Freelancer | null>(null);
  const [freelancerReviews, setFreelancerReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState<'hire' | 'message' | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    setLoading(true);
    marketplaceApi
      .getFreelancerById(id)
      .then((res) => {
        if (!mounted) return;
        const record = res?.freelancer ?? null;
        setFreelancer(record);
        setFreelancerReviews(Array.isArray(record?.reviews) ? record.reviews : []);
      })
      .catch(() => {
        if (!mounted) return;
        setFreelancer(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-brand-muted">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm">Loading developer profile...</p>
      </div>
    );
  }

  if (!freelancer) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Find Freelancers', href: '/find-freelancers' },
            { label: 'Developer Not Found' },
          ]}
        />
        <EmptyState
          icon={<ArrowLeft className="w-6 h-6" />}
          title="Developer profile not found"
          description="This developer profile may not exist or is no longer publicly listed on DDS Expo AI."
          actionLabel="Browse Available Developers"
          onAction={() => navigate('/find-freelancers')}
        />
      </div>
    );
  }

  const skills = Array.isArray(freelancer.skills) ? freelancer.skills : [];
  const portfolio = Array.isArray(freelancer.portfolio) ? freelancer.portfolio : [];
  const languages = Array.isArray(freelancer.languages) ? freelancer.languages : [];
  const education = Array.isArray(freelancer.education) ? freelancer.education : [];
  const certifications = Array.isArray(freelancer.certifications) ? freelancer.certifications : [];
  const hourlyRate = Number(freelancer.hourlyRate || 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Breadcrumbs
        items={[
          { label: 'Find Freelancers', href: '/find-freelancers' },
          { label: freelancer.name },
        ]}
      />

      {copiedLink && (
        <Alert
          type="success"
          message="Profile URL copied to clipboard!"
          onDismiss={() => setCopiedLink(false)}
        />
      )}

      <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start gap-5">
            <Avatar
              name={freelancer.name}
              size="xl"
              isOnline={freelancer.availability === 'Available Now'}
              className="ring-4 ring-brand-lavender"
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-brand-ink tracking-tight">
                  {freelancer.name}
                </h1>
                {freelancer.isVerified && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-brand-deep bg-brand-lavender border border-brand-border px-2 py-0.5 rounded-md">
                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-primary" />
                    <span>DDS Verified Identity</span>
                  </span>
                )}
                {freelancer.isTopRated && (
                  <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                    Top Rated Specialist
                  </span>
                )}
              </div>

              <p className="text-base text-brand-ink font-medium">{freelancer.title}</p>

              <div className="flex items-center gap-3 text-xs text-brand-muted flex-wrap pt-1">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-brand-subtle" />
                  <span>{freelancer.location || 'Remote, India'}</span>
                </span>
                <span className="text-brand-lilac">·</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-brand-subtle" />
                  <span>{freelancer.timezone || 'IST (UTC+5:30)'}</span>
                </span>
                <span className="text-brand-lilac">·</span>
                <span>Member since {freelancer.memberSince}</span>
              </div>

              <div className="flex items-center gap-4 pt-2">
                {Number(freelancer.reviewCount ?? 0) > 0 && Number(freelancer.rating) > 0 ? (
                  <Rating rating={Number(freelancer.rating)} reviewCount={Number(freelancer.reviewCount)} size="md" />
                ) : (
                  <span className="text-xs text-brand-subtle">No reviews yet</span>
                )}
                {Number(freelancer.completedProjects ?? 0) > 0 && freelancer.successRate != null && (
                  <>
                    <span className="text-brand-lilac">·</span>
                    <span className="text-xs text-brand-muted">
                      <strong className="text-brand-ink tabular-nums">{freelancer.successRate}%</strong> Job Success
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-brand-lavender">
            <div className="sm:text-right">
              <span className="text-2xl sm:text-3xl font-black text-brand-ink tabular-nums">
                ₹{hourlyRate.toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-brand-muted font-normal"> / hour</span>
              <div className="mt-0.5">
                <span className="text-xs text-emerald-700 font-medium">
                  ● {freelancer.availability || 'Available Now'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                variant="primary"
                size="md"
                onClick={() => setActiveModal('hire')}
                className="flex-1 sm:flex-initial"
              >
                Hire Developer
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={() => setActiveModal('message')}
                leftIcon={<MessageSquare className="w-4 h-4" />}
              >
                Message
              </Button>
              <button
                type="button"
                onClick={handleShare}
                className="p-2.5 rounded-lg border border-brand-border text-brand-muted hover:text-brand-deep hover:bg-brand-surface transition-colors cursor-pointer"
                title="Share profile"
                aria-label="Share developer profile"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
              About
            </h2>
            <p className="text-sm text-brand-ink leading-relaxed whitespace-pre-line">
              {freelancer.bio}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                Skills & Proficiencies
              </h2>
              <span className="text-[11px] text-brand-subtle">Self-Reported Technical Stack</span>
            </div>
            {skills.length === 0 ? (
              <p className="text-xs text-brand-muted">No specific skills listed yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 bg-brand-surface border border-brand-border text-brand-deep text-xs font-medium rounded-lg"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                Portfolio Showcase ({portfolio.length})
              </h2>
              <span className="text-[11px] text-brand-subtle">Developer-Submitted Case Studies</span>
            </div>

            {portfolio.length === 0 ? (
              <p className="text-xs text-brand-muted">
                No public portfolio case studies have been published by this developer yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {portfolio.map((item) => (
                  <div
                    key={item.id}
                    className="border border-brand-border rounded-xl overflow-hidden hover:border-brand-secondary transition-all flex flex-col justify-between"
                  >
                    <div className="h-32 dds-gradient-dark p-4 text-white flex flex-col justify-end relative">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-brand-haze">
                        {item.category}
                      </span>
                      <h3 className="text-sm font-bold text-white line-clamp-1">{item.title}</h3>
                    </div>

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <p className="text-xs text-brand-muted line-clamp-3 leading-relaxed">
                        {item.description}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-2">
                        {(item.skills || []).map((s) => (
                          <span
                            key={s}
                            className="text-[10px] bg-brand-surface border border-brand-border text-brand-deep px-2 py-0.5 rounded"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                Verified Client Feedback ({freelancerReviews.length})
              </h2>
              <span className="text-[11px] font-semibold text-brand-primary flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Platform-Verified Deliveries
              </span>
            </div>

            {freelancerReviews.length === 0 ? (
              <p className="text-xs text-brand-muted">
                No completed platform contract reviews recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-brand-lavender">
                {freelancerReviews.map((rev) => (
                  <div key={rev.id} className="py-4 space-y-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-brand-ink">{rev.projectTitle}</h4>
                        <p className="text-[11px] text-brand-subtle">
                          {rev.authorName} · {rev.authorCompany} · {rev.date}
                        </p>
                      </div>
                      <Rating rating={rev.rating} showText={false} />
                    </div>
                    <p className="text-xs text-brand-muted leading-relaxed italic">
                      "{rev.comment}"
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-brand-primary" />
              <span>DDS-Verified Platform Metrics</span>
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-brand-muted">Completed Contracts</span>
                <span className="font-semibold text-brand-ink tabular-nums">
                  {freelancer.completedProjects ?? 0}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-brand-muted">Job Success Score</span>
                <span className="font-semibold text-brand-ink tabular-nums">
                  {Number(freelancer.completedProjects ?? 0) > 0 && freelancer.successRate != null
                    ? `${freelancer.successRate}%`
                    : 'Not yet rated'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-brand-muted">Verified Reviews</span>
                <span className="font-semibold text-brand-ink tabular-nums">
                  {freelancer.reviewCount ?? 0}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-brand-muted">Hourly Rate</span>
                <span className="font-semibold text-brand-ink tabular-nums">
                  ₹{hourlyRate.toLocaleString('en-IN')}/hr
                </span>
              </div>
            </div>
          </div>

          {languages.length > 0 && (
            <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-subtle flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>Languages</span>
              </h3>
              <ul className="space-y-2 text-xs">
                {languages.map((lang, idx) => (
                  <li key={idx} className="flex justify-between items-center">
                    <span className="font-medium text-brand-ink">{lang.language}</span>
                    <span className="text-brand-muted">{lang.proficiency}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {education.length > 0 && (
            <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-subtle flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Education</span>
              </h3>
              <div className="space-y-3 text-xs">
                {education.map((edu, idx) => (
                  <div key={idx}>
                    <p className="font-semibold text-brand-ink">{edu.degree}</p>
                    <p className="text-brand-muted">
                      {edu.institution}, {edu.year}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {certifications.length > 0 && (
            <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-subtle flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" />
                <span>Certifications</span>
              </h3>
              <div className="space-y-3 text-xs">
                {certifications.map((cert, idx) => (
                  <div key={idx}>
                    <p className="font-semibold text-brand-ink">{cert.title}</p>
                    <p className="text-brand-muted">
                      {cert.issuer} · {cert.year}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={Boolean(activeModal)}
        onClose={() => setActiveModal(null)}
        title={activeModal === 'hire' ? `Engage ${freelancer.name}` : `Message ${freelancer.name}`}
        description="Start a structured project brief on DDS Expo AI"
      >
        <div className="space-y-4">
          <p className="text-sm text-brand-muted">
            To hire or message <strong>{freelancer.name}</strong>, record or enter your project requirements in the Voice AI Intake workspace. You can invite this developer directly once your brief is generated.
          </p>
          <div className="p-3 bg-brand-surface border border-brand-border rounded-xl text-xs text-brand-ink">
            Selected Talent: <strong>{freelancer.name}</strong> · Rate: ₹
            {hourlyRate.toLocaleString('en-IN')}/hr
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              leftIcon={<Mic className="w-3.5 h-3.5" />}
              onClick={() => {
                setActiveModal(null);
                navigate('/start-project');
              }}
            >
              Start Project Brief
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
