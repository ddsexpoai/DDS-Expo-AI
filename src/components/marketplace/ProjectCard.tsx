import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Clock, Users, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { Project } from '../../types';
import { Button } from '../common/Button';

export interface ProjectCardProps {
  project: Project;
  isSaved?: boolean;
  onSaveToggle?: (projectId: string, isSaved: boolean) => void;
  className?: string;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  isSaved: controlledSaved = false,
  onSaveToggle,
  className = '',
}) => {
  const [isSaved, setIsSaved] = useState(controlledSaved);

  React.useEffect(() => {
    setIsSaved(controlledSaved);
  }, [controlledSaved]);

  const handleBookmark = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nextSaved = !isSaved;
    setIsSaved(nextSaved);
    if (onSaveToggle) onSaveToggle(project.id, nextSaved);
  };

  const budgetMin = Number(project.budgetMin || 0);
  const budgetMax = Number(project.budgetMax || 0);
  const formattedBudget =
    project.budgetType === 'fixed'
      ? `₹${budgetMin.toLocaleString('en-IN')} – ₹${budgetMax.toLocaleString('en-IN')}`
      : `₹${budgetMin.toLocaleString('en-IN')} – ₹${budgetMax.toLocaleString('en-IN')}/hr`;

  const skills = Array.isArray(project.skills) ? project.skills : [];
  const postedLabel =
    project.postedTime ||
    ((project as any).createdAt
      ? new Date((project as any).createdAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'Recently');

  return (
    <div
      className={`bg-white rounded-2xl border border-brand-border p-5 hover:border-brand-secondary hover:shadow-sm transition-all duration-150 flex flex-col justify-between ${className}`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 text-xs text-brand-muted mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-brand-deep">
              {project.subcategoryName || project.subcategory || project.categoryName || project.category}
            </span>
            <span className="text-brand-lilac" aria-hidden="true">·</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-brand-subtle" />
              <span>Posted {postedLabel}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={handleBookmark}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isSaved
                ? 'text-brand-primary bg-brand-lavender'
                : 'text-brand-subtle hover:text-brand-deep hover:bg-brand-surface'
            }`}
            title={isSaved ? 'Remove from saved' : 'Save project'}
            aria-label={isSaved ? 'Saved project' : 'Save project'}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-brand-primary' : ''}`} />
          </button>
        </div>

        <Link
          to={`/projects/${project.id}`}
          className="text-base font-bold text-brand-ink hover:text-brand-primary transition-colors line-clamp-2 block leading-snug mb-2"
        >
          {project.title}
        </Link>

        <p className="text-xs text-brand-muted line-clamp-2 leading-relaxed mb-4">
          {project.description}
        </p>

        <div className="flex items-center gap-4 py-2.5 border-y border-brand-lavender text-xs mb-3.5 flex-wrap">
          <div>
            <span className="text-brand-subtle text-[11px] block">Budget</span>
            <span className="font-semibold text-brand-ink tabular-nums">{formattedBudget}</span>
          </div>
          <div className="h-6 w-px bg-brand-border" />
          <div>
            <span className="text-brand-subtle text-[11px] block">Experience</span>
            <span className="font-medium text-brand-ink">{project.experienceLevel || 'Intermediate'}</span>
          </div>
          <div className="h-6 w-px bg-brand-border" />
          <div>
            <span className="text-brand-subtle text-[11px] block">Timeline</span>
            <span className="font-medium text-brand-ink">{project.deadline || project.duration || 'Flexible'}</span>
          </div>
          <div className="h-6 w-px bg-brand-border" />
          <div className="flex items-center gap-1 text-brand-muted mt-auto">
            <Users className="w-3.5 h-3.5 text-brand-subtle" />
            <span className="font-medium text-brand-ink tabular-nums">{project.proposalCount ?? 0}</span>
            <span className="text-brand-muted">proposals</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-4">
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

      <div className="flex items-center justify-between pt-3 border-t border-brand-lavender gap-2">
        <div className="flex items-center gap-1.5 text-xs text-brand-muted truncate">
          <span className="truncate font-semibold text-brand-ink">
            {project.sellerCompany || project.sellerName || 'Verified Client'}
          </span>
          {project.isVerifiedClient && (
            <span title="Verified Client" className="text-brand-primary shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 fill-brand-lavender" />
            </span>
          )}
        </div>

        <Button to={`/projects/${project.id}`} variant="outline" size="sm" rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}>
            View Project
        </Button>
      </div>
    </div>
  );
};
