import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mic, UserPlus } from 'lucide-react';
import { categories as defaultCategories } from '../../data/categories';
import { FreelancerCard } from '../../components/marketplace/FreelancerCard';
import { ProjectCard } from '../../components/marketplace/ProjectCard';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { marketplaceApi } from '../../services/marketplaceApi';
import { Category, Freelancer, Project } from '../../types';

export const CategoryDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [activeSubcategory, setActiveSubcategory] = useState<string>('all');
  const [category, setCategory] = useState<Category>(
    () => defaultCategories.find((c) => c.slug === slug) || defaultCategories[0]
  );
  const [categoryFreelancers, setCategoryFreelancers] = useState<Freelancer[]>([]);
  const [categoryProjects, setCategoryProjects] = useState<Project[]>([]);

  useEffect(() => {
    if (!slug) return;
    const found = defaultCategories.find((c) => c.slug === slug);
    if (found) setCategory(found);

    marketplaceApi
      .getCategoryBySlug(slug)
      .then((res) => {
        if (res.category) setCategory(res.category);
        if (Array.isArray(res.projects)) setCategoryProjects(res.projects);
      })
      .catch(() => {});

    marketplaceApi
      .getFreelancers({ category: slug })
      .then((res) => {
        if (Array.isArray(res)) setCategoryFreelancers(res);
      })
      .catch(() => {});
  }, [slug]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <Breadcrumbs
        items={[
          { label: 'Categories', href: '/categories' },
          { label: category.name },
        ]}
      />

      <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-10 space-y-4">
        <div className="max-w-3xl space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
            Service Category · {(category.projectCount ?? 0).toLocaleString('en-IN')} Active Projects
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-brand-ink tracking-tight">
            Find {category.name} professionals
          </h1>
          <p className="text-sm text-brand-muted leading-relaxed">
            {category.description} Connect with verified talent specializing in {category.name.toLowerCase()} and modern industry workflows.
          </p>
        </div>

        <div className="pt-4 border-t border-brand-lavender">
          <p className="text-xs font-semibold text-brand-subtle uppercase tracking-wider mb-2.5">
            Popular Subcategories
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveSubcategory('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeSubcategory === 'all'
                  ? 'bg-brand-primary text-white'
                  : 'bg-brand-surface border border-brand-border text-brand-ink hover:bg-brand-lavender'
              }`}
            >
              All {category.name}
            </button>
            {(category.subcategories || []).map((sub, idx) => {
              const subName = typeof sub === 'string' ? sub : sub.name;
              const subKey = typeof sub === 'string' ? sub : sub.id || `${sub.name}-${idx}`;
              return (
                <button
                  key={subKey}
                  onClick={() => setActiveSubcategory(subName)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    activeSubcategory === subName
                      ? 'bg-brand-primary text-white'
                      : 'bg-brand-surface border border-brand-border text-brand-ink hover:bg-brand-lavender'
                  }`}
                >
                  {subName}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-brand-ink tracking-tight">
              Featured {category.name} Specialists ({categoryFreelancers.length})
            </h2>
            <p className="text-xs text-brand-muted">
              Vetted professionals with verified profiles in this discipline
            </p>
          </div>
          <Button to={`/find-freelancers?cat=${category.slug}`} variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
              See All
          </Button>
        </div>

        {categoryFreelancers.length === 0 ? (
          <EmptyState
            icon={<UserPlus className="w-6 h-6" />}
            title={`No public ${category.name} specialists listed yet`}
            description="Start a Voice AI project brief to match with internal DDS Expo engineers or register as a verified specialist."
            actionLabel="Start Voice Project Brief"
            onAction={() => navigate('/start-project')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {categoryFreelancers.slice(0, 6).map((fl) => (
              <FreelancerCard key={fl.id} freelancer={fl} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-brand-ink tracking-tight">
              Open {category.name} Projects ({categoryProjects.length})
            </h2>
            <p className="text-xs text-brand-muted">
              Published client scopes seeking experienced talent
            </p>
          </div>
          <Button to={`/find-work?cat=${category.slug}`} variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
              View All Projects
          </Button>
        </div>

        {categoryProjects.length === 0 ? (
          <EmptyState
            icon={<Mic className="w-6 h-6" />}
            title={`No open ${category.name} projects right now`}
            description="Have a requirement in this domain? Describe your idea by voice and generate a structured brief in seconds."
            actionLabel="Start Your Project"
            onAction={() => navigate('/start-project')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {categoryProjects.slice(0, 4).map((proj) => (
              <ProjectCard key={proj.id} project={proj} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
