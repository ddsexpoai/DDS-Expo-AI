import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MapPin, CheckCircle2, Building, ArrowLeft } from 'lucide-react';
import { Avatar } from '../../components/common/Avatar';
import { Rating } from '../../components/common/Rating';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState } from '../../components/common/EmptyState';
import { ProjectCard } from '../../components/marketplace/ProjectCard';
import { marketplaceApi } from '../../services/marketplaceApi';
import { Project } from '../../types';

export const SellerProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [seller, setSeller] = useState<any>(null);
  const [sellerProjects, setSellerProjects] = useState<Project[]>([]);
  const [sellerReviews, setSellerReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    setLoading(true);
    marketplaceApi
      .getSellerById(id)
      .then((res) => {
        if (!mounted) return;
        setSeller(res.seller);
        setSellerProjects(Array.isArray(res.projects) ? res.projects : []);
        setSellerReviews(Array.isArray(res.reviews) ? res.reviews : []);
      })
      .catch(() => {
        if (!mounted) return;
        setSeller(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-brand-muted">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm">Loading client organization profile...</p>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Find Work', href: '/find-work' },
            { label: 'Client Not Found' },
          ]}
        />
        <EmptyState
          icon={<ArrowLeft className="w-6 h-6" />}
          title="Client profile not found"
          description="This client organization profile does not exist or has no public records."
          actionLabel="Browse Open Projects"
          onAction={() => navigate('/find-work')}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Breadcrumbs
        items={[
          { label: 'Clients & Sellers' },
          { label: seller.company || seller.name },
        ]}
      />

      <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <Avatar name={seller.company || seller.name} size="xl" />
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-brand-ink tracking-tight">
                  {seller.company || seller.name}
                </h1>
                {seller.isVerified && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-brand-deep bg-brand-lavender border border-brand-border px-2 py-0.5 rounded-md">
                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-primary" />
                    <span>Verified Account</span>
                  </span>
                )}
              </div>

              <p className="text-sm text-brand-muted font-medium">
                {seller.name} · {seller.title || 'Project Sponsor'}
              </p>

              <div className="flex items-center gap-3 text-xs text-brand-muted flex-wrap pt-1">
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-brand-subtle" />
                  <span>{seller.industry || 'Technology'}</span>
                </span>
                <span className="text-brand-lilac">·</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-brand-subtle" />
                  <span>{seller.location || 'India'}</span>
                </span>
                <span className="text-brand-lilac">·</span>
                <span>Member since {seller.memberSince}</span>
              </div>

              <div className="pt-2">
                {Number(seller.reviewCount ?? 0) > 0 && Number(seller.rating) > 0 ? (
                  <Rating rating={Number(seller.rating)} reviewCount={Number(seller.reviewCount)} size="md" />
                ) : (
                  <span className="text-xs text-brand-subtle">No reviews yet</span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 p-4 bg-brand-surface rounded-xl border border-brand-border text-center shrink-0">
            <div>
              <span className="text-brand-subtle text-xs block">Posted</span>
              <span className="font-bold text-brand-ink text-base tabular-nums">
                {seller.projectsPosted ?? 0}
              </span>
            </div>
            <div>
              <span className="text-brand-subtle text-xs block">Completed</span>
              <span className="font-bold text-brand-ink text-base tabular-nums">
                {seller.projectsCompleted ?? 0}
              </span>
            </div>
            <div>
              <span className="text-brand-subtle text-xs block">Total Spent</span>
              <span className="font-bold text-brand-ink text-base tabular-nums">
                ₹{Number(seller.totalSpent || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-4">
            <h2 className="text-base font-bold text-brand-ink">
              Open Projects by {seller.company || seller.name} ({sellerProjects.length})
            </h2>

            {sellerProjects.length === 0 ? (
              <div className="bg-white p-6 rounded-2xl border border-brand-border text-center text-xs text-brand-muted">
                No open projects currently available from this client.
              </div>
            ) : (
              <div className="space-y-4">
                {sellerProjects.map((proj) => (
                  <ProjectCard key={proj.id} project={proj} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep">
              About the Organization
            </h3>
            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
              {seller.bio}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep">
              Feedback from Developers ({sellerReviews.length})
            </h3>

            {sellerReviews.length === 0 ? (
              <p className="text-xs text-brand-muted">No verified developer reviews recorded yet.</p>
            ) : (
              <div className="divide-y divide-brand-lavender">
                {sellerReviews.map((rev) => (
                  <div key={rev.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-brand-ink">{rev.authorName}</span>
                      <Rating rating={rev.rating} showText={false} size="sm" />
                    </div>
                    <p className="text-xs text-brand-muted italic">"{rev.comment}"</p>
                    <p className="text-[11px] text-brand-subtle">{rev.date}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
