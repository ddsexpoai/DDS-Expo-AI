import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, Briefcase, MessageSquare, ArrowUpRight } from 'lucide-react';
import { Freelancer } from '../../types';
import { Avatar } from '../common/Avatar';
import { Rating } from '../common/Rating';
import { Button } from '../common/Button';

export interface FreelancerCardProps {
  freelancer: Freelancer;
  onMessage?: (freelancer: Freelancer) => void;
  className?: string;
}

export const FreelancerCard: React.FC<FreelancerCardProps> = ({
  freelancer,
  onMessage,
  className = '',
}) => {
  const skills = Array.isArray(freelancer.skills) ? freelancer.skills : [];
  const isVerified = Boolean(freelancer.isVerified || (freelancer as any).verified);
  const hourlyRate = Number(freelancer.hourlyRate || 0);
  const completedProjects = Number(freelancer.completedProjects ?? 0);
  const reviewCount = Number(freelancer.reviewCount ?? 0);
  const hasReviews = reviewCount > 0 && Number(freelancer.rating) > 0;
  const successRate =
    completedProjects > 0 && freelancer.successRate != null ? Number(freelancer.successRate) : null;

  return (
    <div
      className={`bg-white rounded-2xl border border-brand-border p-5 hover:border-brand-secondary hover:shadow-sm transition-all duration-150 flex flex-col justify-between ${className}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-start gap-3">
            <Link to={`/freelancer/${freelancer.id}`} className="shrink-0 group">
              <Avatar name={freelancer.name} size="lg" isOnline={freelancer.availability === 'Available Now'} />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Link
                  to={`/freelancer/${freelancer.id}`}
                  className="text-base font-bold text-brand-ink hover:text-brand-primary transition-colors truncate"
                >
                  {freelancer.name}
                </Link>
                {isVerified && (
                  <span title="Verified Professional" className="inline-flex text-brand-primary">
                    <CheckCircle2 className="w-4 h-4 fill-brand-lavender" />
                  </span>
                )}
              </div>
              <p className="text-xs text-brand-muted font-medium truncate mt-0.5">
                {freelancer.title || 'Software Engineer'}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-brand-subtle mt-1">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{freelancer.location || 'Remote, India'}</span>
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-base font-bold text-brand-ink tabular-nums">
              ₹{hourlyRate.toLocaleString('en-IN')}
              <span className="text-xs font-normal text-brand-muted">/hr</span>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md inline-block mt-0.5">
              {freelancer.availability || 'Available Now'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 py-2.5 border-y border-brand-lavender text-xs text-brand-muted">
          {hasReviews ? (
            <Rating rating={Number(freelancer.rating)} reviewCount={reviewCount} />
          ) : (
            <span className="text-brand-subtle">No reviews yet</span>
          )}
          <span className="text-brand-lilac" aria-hidden="true">·</span>
          <div className="flex items-center gap-1">
            <Briefcase className="w-3.5 h-3.5 text-brand-subtle" />
            <span className="font-semibold text-brand-ink tabular-nums">{completedProjects}</span>
            <span className="text-brand-muted">projects</span>
          </div>
          {successRate !== null && (
            <>
              <span className="text-brand-lilac" aria-hidden="true">·</span>
              <div>
                <span className="font-semibold text-brand-ink tabular-nums">{successRate}%</span> success
              </div>
            </>
          )}
        </div>

        <p className="text-xs text-brand-muted line-clamp-2 mt-3 leading-relaxed">
          {freelancer.bio || 'Verified specialist on the DDS Expo AI platform.'}
        </p>

        <div className="flex flex-wrap gap-1.5 mt-3.5">
          {skills.slice(0, 4).map((skill) => (
            <span
              key={skill}
              className="text-[11px] font-medium text-brand-deep bg-brand-surface border border-brand-border px-2 py-0.5 rounded-md"
            >
              {skill}
            </span>
          ))}
          {skills.length > 4 && (
            <span className="text-[11px] font-medium text-brand-subtle px-1 py-0.5">
              +{skills.length - 4} more
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-4 mt-4 border-t border-brand-lavender">
        <Button to={`/freelancer/${freelancer.id}`} variant="outline" size="sm" className="flex-1 w-full" rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}>
            View Profile
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onMessage && onMessage(freelancer)}
          aria-label={`Message ${freelancer.name}`}
          className="px-2.5 text-brand-primary hover:text-brand-deep"
        >
          <MessageSquare className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};
