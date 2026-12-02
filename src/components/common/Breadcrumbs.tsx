import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items, className = '' }) => {
  return (
    <nav aria-label="Breadcrumb" className={`flex items-center text-xs text-brand-muted ${className}`}>
      <ol className="flex items-center space-x-1.5 overflow-x-auto whitespace-nowrap">
        <li>
          <Link
            to="/"
            className="flex items-center text-brand-subtle hover:text-brand-primary transition-colors"
            title="Home"
          >
            <Home className="w-3.5 h-3.5" />
          </Link>
        </li>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={index} className="flex items-center">
              <ChevronRight className="w-3 h-3 text-brand-lilac mx-1 shrink-0" aria-hidden="true" />
              {item.href && !isLast ? (
                <Link to={item.href} className="hover:text-brand-primary transition-colors">
                  {item.label}
                </Link>
              ) : (
                <span className="font-semibold text-brand-ink" aria-current="page">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
