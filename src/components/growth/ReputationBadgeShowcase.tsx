import React, { useState, useEffect } from 'react';
import {
  Crown,
  ShieldCheck,
  Zap,
  Clock,
  Star,
  Sparkles,
  Award,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import { growthApi, ReputationBreakdownData } from '../../services/growthApi';
import { useAuth } from '../../context/AuthContext';

interface ReputationBadgeShowcaseProps {
  userId?: string;
}

export const ReputationBadgeShowcase: React.FC<ReputationBadgeShowcaseProps> = ({ userId }) => {
  const { user } = useAuth();
  const targetId = userId || user?.id;
  const [rep, setRep] = useState<ReputationBreakdownData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (targetId) {
      growthApi
        .getUserReputation(targetId)
        .then((data) => setRep(data))
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [targetId]);

  if (loading) {
    return <div className="py-8 text-center text-brand-subtle text-xs">Calculating reputation metrics...</div>;
  }

  if (!rep) return null;

  const hasHistory = rep.score !== null;
  const statusLabel = !hasHistory
    ? 'New on DDS Expo AI'
    : (rep.score as number) >= 90
    ? 'Exceptional Talent'
    : (rep.score as number) >= 75
    ? 'Top Performer'
    : 'Building Reputation';

  return (
    <div className="bg-white rounded-2xl border border-brand-border shadow-xs p-6 space-y-6">
      {/* Top Header & Score Gauge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-brand-border/60">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold uppercase tracking-wider mb-2">
            <Award className="w-3.5 h-3.5" /> Professional Reputation Index
          </div>
          <h3 className="text-xl font-bold text-brand-ink">Reputation & Trust Score</h3>
          <p className="text-xs text-brand-muted mt-0.5">
            Calculated across verified contracts, milestone completion speed, client feedback, and dispute history.
          </p>
        </div>

        <div className="flex items-center gap-4 dds-gradient-dark text-white p-4 rounded-2xl shadow-md shrink-0">
          <div className="w-14 h-14 rounded-xl bg-white/15 border border-white/25 flex flex-col items-center justify-center">
            <span className="text-2xl font-extrabold text-white leading-none">{hasHistory ? rep.score : '—'}</span>
            <span className="text-[9px] uppercase tracking-wider text-brand-haze font-bold">/ 100</span>
          </div>
          <div>
            <div className="text-xs font-bold text-brand-haze uppercase tracking-wider">Overall Status</div>
            <div className="text-sm font-bold text-white">
              {statusLabel}
            </div>
            <div className="text-[11px] text-brand-mist/80">
              {hasHistory ? 'Based on completed contracts and reviews' : 'Score appears after your first completed contract'}
            </div>
          </div>
        </div>
      </div>

      {/* Key Performance Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-brand-surface border border-brand-border">
          <div className="flex items-center gap-1.5 text-xs text-brand-muted mb-1">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> Average Rating
          </div>
          <p className="text-xl font-extrabold text-brand-ink">
            {rep.averageRating !== null ? `${rep.averageRating} ★` : '—'}
          </p>
          <span className="text-[10px] text-brand-subtle font-medium">
            {rep.averageRating !== null ? `${rep.reviewCount ?? 0} published reviews` : 'No ratings yet'}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-brand-surface border border-brand-border">
          <div className="flex items-center gap-1.5 text-xs text-brand-muted mb-1">
            <Clock className="w-3.5 h-3.5 text-brand-primary" /> On-Time Delivery
          </div>
          <p className="text-xl font-extrabold text-brand-ink">
            {rep.onTimeDeliveryRate !== null ? `${rep.onTimeDeliveryRate}%` : '—'}
          </p>
          <span className="text-[10px] text-brand-subtle font-medium">
            {rep.onTimeDeliveryRate !== null ? 'Milestones delivered by due date' : 'No delivered milestones yet'}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-brand-surface border border-brand-border">
          <div className="flex items-center gap-1.5 text-xs text-brand-muted mb-1">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-700" /> Repeat Client Rate
          </div>
          <p className="text-xl font-extrabold text-brand-ink">
            {rep.repeatClientRate !== null ? `${rep.repeatClientRate}%` : '—'}
          </p>
          <span className="text-[10px] text-brand-subtle font-medium">
            {rep.repeatClientRate !== null ? 'Clients who hired again' : 'Needs 2+ completed contracts'}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-brand-surface border border-brand-border">
          <div className="flex items-center gap-1.5 text-xs text-brand-muted mb-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-brand-primary" /> Completed Jobs
          </div>
          <p className="text-xl font-extrabold text-brand-ink">{rep.totalCompletedProjects}</p>
          <span className="text-[10px] text-brand-subtle font-medium">Completed on DDS Expo AI</span>
        </div>
      </div>

      {/* Verified Badges Showcase */}
      <div>
        <h4 className="text-xs font-bold text-brand-ink uppercase tracking-wider mb-3 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-brand-primary" />
          Accredited Badges ({rep.badges.length})
        </h4>

        {rep.badges.length === 0 ? (
          <div className="p-4 rounded-xl bg-brand-surface border border-brand-border text-xs text-brand-muted text-center">
            Complete contracts and verify identity to unlock Top Rated and Rising Talent badges.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rep.badges.map((badge) => (
              <div
                key={badge.id}
                className="p-3.5 rounded-xl border border-brand-border bg-brand-lavender/60 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-brand-primary text-white flex items-center justify-center shrink-0 shadow-xs">
                  {badge.badgeType === 'TOP_RATED' ? (
                    <Crown className="w-5 h-5 text-amber-300" />
                  ) : (
                    <ShieldCheck className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h5 className="font-bold text-brand-ink text-xs">{badge.name}</h5>
                  <p className="text-[11px] text-brand-muted leading-snug mt-0.5">{badge.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Skill Endorsements */}
      {Object.keys(rep.skillReputation).length > 0 && (
        <div className="pt-4 border-t border-brand-border/60">
          <h4 className="text-xs font-bold text-brand-ink uppercase tracking-wider mb-3">
            Skill Competency Ratings
          </h4>
          <div className="flex flex-wrap gap-2">
            {Object.entries(rep.skillReputation).map(([skill, tier]) => (
              <div
                key={skill}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-brand-surface border border-brand-border text-xs font-medium text-brand-ink"
              >
                <span>{skill}</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-brand-lavender text-brand-primary uppercase">
                  {tier}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
