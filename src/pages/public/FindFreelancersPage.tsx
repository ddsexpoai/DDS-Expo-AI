import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, X, Mic, UserPlus } from 'lucide-react';
import { categories as fallbackCategories } from '../../data/categories';
import { FreelancerCard } from '../../components/marketplace/FreelancerCard';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { CardSkeleton } from '../../components/common/Skeleton';
import { marketplaceApi } from '../../services/marketplaceApi';
import { Freelancer, Category } from '../../types';

export const FindFreelancersPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [allFreelancers, setAllFreelancers] = useState<Freelancer[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>(fallbackCategories);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('cat') || '');
  const [selectedAvailability, setSelectedAvailability] = useState('all');
  const [minRating, setMinRating] = useState('all');
  const [maxHourlyRate, setMaxHourlyRate] = useState<string>('10000');
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [messageTarget, setMessageTarget] = useState<Freelancer | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    Promise.all([
      marketplaceApi.getFreelancers().catch(() => []),
      marketplaceApi.getCategories().catch(() => fallbackCategories),
    ])
      .then(([flRes, cats]) => {
        if (!mounted) return;
        setAllFreelancers(Array.isArray(flRes) ? flRes : []);
        if (Array.isArray(cats) && cats.length > 0) {
          setCategoriesList(cats);
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredFreelancers = useMemo(() => {
    return allFreelancers.filter((fl) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = (fl.name || '').toLowerCase().includes(q);
        const matchesTitle = (fl.title || '').toLowerCase().includes(q);
        const matchesSkills = (fl.skills || []).some((s) => s.toLowerCase().includes(q));
        if (!matchesName && !matchesTitle && !matchesSkills) return false;
      }

      if (selectedCategory && fl.category !== selectedCategory) {
        return false;
      }

      if (selectedAvailability !== 'all' && fl.availability !== selectedAvailability) {
        return false;
      }

      if (minRating !== 'all' && Number(fl.rating ?? 0) < parseFloat(minRating)) {
        return false;
      }

      if (maxHourlyRate && (fl.hourlyRate || 0) > parseInt(maxHourlyRate, 10)) {
        return false;
      }

      return true;
    });
  }, [allFreelancers, searchQuery, selectedCategory, selectedAvailability, minRating, maxHourlyRate]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('');
    setSelectedAvailability('all');
    setMinRating('all');
    setMaxHourlyRate('10000');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Breadcrumbs items={[{ label: 'Find Freelancers' }]} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-brand-border pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink tracking-tight">
            Find skilled developers
          </h1>
          <p className="text-sm text-brand-muted mt-1">
            Explore vetted independent professionals and specialists with verified delivery track records.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/freelancer/register')}
            leftIcon={<UserPlus className="w-3.5 h-3.5" />}
          >
            Join as Developer
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/start-project')}
            leftIcon={<Mic className="w-3.5 h-3.5" />}
          >
            Start Your Project
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        <div className="lg:hidden flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-brand-border">
          <button
            onClick={() => setMobileFiltersOpen(true)}
            className="flex items-center gap-2 text-xs font-semibold text-brand-ink cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-brand-primary" />
            <span>Filter Developers</span>
          </button>
          <span className="text-xs text-brand-muted font-medium tabular-nums">
            {filteredFreelancers.length} talent found
          </span>
        </div>

        <aside
          className={`lg:block ${
            mobileFiltersOpen
              ? 'fixed inset-0 z-50 bg-white p-6 overflow-y-auto'
              : 'hidden bg-white p-5 rounded-2xl border border-brand-border space-y-6'
          }`}
        >
          {mobileFiltersOpen && (
            <div className="flex items-center justify-between pb-4 border-b border-brand-border mb-4">
              <h2 className="text-base font-bold text-brand-ink">Filters</h2>
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1 text-brand-subtle hover:text-brand-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-subtle">
              Filter Talent
            </h3>
            <button
              onClick={resetFilters}
              className="text-xs text-brand-primary hover:text-brand-deep font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          <div className="space-y-2">
            <label htmlFor="findfreelancerspage-discipline" className="text-xs font-semibold text-brand-ink block">Discipline</label>
            <select id="findfreelancerspage-discipline"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full text-xs bg-brand-surface border border-brand-border rounded-lg p-2 text-brand-ink focus:outline-none focus:border-brand-primary"
            >
              <option value="">All Disciplines</option>
              {categoriesList.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-brand-ink block">Availability</label>
            <div className="space-y-1.5 text-xs text-brand-ink">
              {[
                { id: 'all', label: 'Any Availability' },
                { id: 'Available Now', label: 'Available Now (Full-time)' },
                { id: 'Part-time', label: 'Part-time' },
              ].map((av) => (
                <label key={av.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="availability"
                    checked={selectedAvailability === av.id}
                    onChange={() => setSelectedAvailability(av.id)}
                    className="accent-brand-primary"
                  />
                  <span>{av.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-brand-ink">
              <span>Max Hourly Rate</span>
              <span className="tabular-nums text-brand-primary">
                ₹{Number(maxHourlyRate).toLocaleString('en-IN')}/hr
              </span>
            </div>
            <input
              type="range"
              aria-label="Maximum hourly rate in rupees"
              min="500"
              max="10000"
              step="250"
              value={maxHourlyRate}
              onChange={(e) => setMaxHourlyRate(e.target.value)}
              className="w-full accent-brand-primary cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="findfreelancerspage-minimum-rating" className="text-xs font-semibold text-brand-ink block">Minimum Rating</label>
            <select id="findfreelancerspage-minimum-rating"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="w-full text-xs bg-brand-surface border border-brand-border rounded-lg p-2 text-brand-ink focus:outline-none focus:border-brand-primary"
            >
              <option value="all">Any Rating</option>
              <option value="4.8">4.8 Stars and up</option>
              <option value="4.9">4.9 Stars and up</option>
            </select>
          </div>

          {mobileFiltersOpen && (
            <div className="pt-4">
              <Button
                variant="primary"
                size="md"
                className="w-full"
                onClick={() => setMobileFiltersOpen(false)}
              >
                Apply Filters ({filteredFreelancers.length})
              </Button>
            </div>
          )}
        </aside>

        <section className="lg:col-span-3 space-y-4">
          <div className="bg-white p-3 rounded-2xl border border-brand-border">
            <div className="relative">
              <Search className="w-4 h-4 text-brand-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by skill, role or service (e.g. React, UI/UX, Cloud)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs text-brand-ink placeholder:text-brand-subtle border border-brand-border rounded-lg focus:outline-none focus:border-brand-primary"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-brand-muted px-1">
            <span>
              Showing <strong className="text-brand-ink tabular-nums">{filteredFreelancers.length}</strong> verified professionals
            </span>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : allFreelancers.length === 0 ? (
            <EmptyState
              icon={<UserPlus className="w-6 h-6" />}
              title="No public developer profiles published yet"
              description="Verified independent developers and specialists appear here as soon as they complete onboarding. Need a developer right now? Submit a voice brief to match with internal DDS Expo engineers."
              actionLabel="Start Voice Project Brief"
              onAction={() => navigate('/start-project')}
            />
          ) : filteredFreelancers.length === 0 ? (
            <EmptyState
              icon={<Search className="w-6 h-6" />}
              title="No developers match your filters"
              description="Try broadening your criteria or resetting the search filters."
              actionLabel="Reset All Filters"
              onAction={resetFilters}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredFreelancers.map((fl) => (
                <FreelancerCard
                  key={fl.id}
                  freelancer={fl}
                  onMessage={(f) => setMessageTarget(f)}
                />
              ))}
            </div>
          )}

          {filteredFreelancers.length > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={1}
              onPageChange={(p) => setCurrentPage(p)}
            />
          )}
        </section>
      </div>

      <Modal
        isOpen={Boolean(messageTarget)}
        onClose={() => setMessageTarget(null)}
        title={messageTarget ? `Connect with ${messageTarget.name}` : 'Direct Contact'}
        description="Start a project brief to engage this specialist"
      >
        <div className="space-y-4">
          <p className="text-sm text-brand-muted">
            Use our Voice-First Project Intake to generate a structured technical brief and invite{' '}
            <strong>{messageTarget?.name}</strong> directly.
          </p>
          <div className="p-3 bg-brand-surface border border-brand-border rounded-xl text-xs text-brand-ink">
            <strong>{messageTarget?.name}</strong> · {messageTarget?.title} (₹
            {Number(messageTarget?.hourlyRate || 0).toLocaleString('en-IN')}/hr)
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => setMessageTarget(null)}
            >
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              onClick={() => {
                setMessageTarget(null);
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
