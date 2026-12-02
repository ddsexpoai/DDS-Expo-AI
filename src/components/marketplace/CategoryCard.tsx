import React from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Briefcase,
  Cloud,
  Code,
  Cpu,
  Crown,
  Folder,
  Megaphone,
  Palette,
  PenTool,
  ShieldCheck,
  Smartphone,
  Video,
  FileText,
  type LucideIcon,
} from 'lucide-react';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Award,
  BarChart3,
  Briefcase,
  Cloud,
  Code,
  Cpu,
  Crown,
  Folder,
  Megaphone,
  Palette,
  PenTool,
  ShieldCheck,
  Smartphone,
  Video,
  FileText,
};
import { Category } from '../../types';

export interface CategoryCardProps {
  category: Category;
  className?: string;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ category, className = '' }) => {
  const iconKey = category.iconName || category.icon || 'Folder';
  const IconComponent = CATEGORY_ICONS[iconKey] || Folder;

  return (
    <Link
      to={`/categories/${category.slug}`}
      className={`group bg-white rounded-2xl border border-brand-border p-5 hover:border-brand-secondary hover:shadow-sm transition-all duration-150 flex flex-col justify-between ${className}`}
    >
      <div>
        <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center mb-3.5 group-hover:bg-brand-primary group-hover:text-white transition-colors duration-150">
          <IconComponent className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-bold text-brand-ink group-hover:text-brand-primary transition-colors mb-1">
          {category.name}
        </h3>
        <p className="text-xs text-brand-muted line-clamp-2 leading-relaxed mb-3">
          {category.description}
        </p>
      </div>

      <div className="pt-3 border-t border-brand-lavender flex items-center justify-between text-xs">
        <span className="font-semibold text-brand-ink tabular-nums">
          {(category.projectCount ?? 0).toLocaleString('en-IN')}
          <span className="font-normal text-brand-muted ml-1">projects</span>
          {typeof category.freelancerCount === 'number' && (
            <span className="font-normal text-brand-subtle ml-1.5">
              · {category.freelancerCount.toLocaleString('en-IN')} specialists
            </span>
          )}
        </span>
        <span className="text-brand-primary font-semibold group-hover:translate-x-0.5 transition-transform text-xs">
          Explore →
        </span>
      </div>
    </Link>
  );
};
