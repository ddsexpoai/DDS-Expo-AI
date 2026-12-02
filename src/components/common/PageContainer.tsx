import React from 'react';

export interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
  size?: 'md' | 'lg' | 'xl';
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  className = '',
  size = 'xl',
}) => {
  const maxW = {
    md: 'max-w-4xl',
    lg: 'max-w-6xl',
    xl: 'max-w-7xl',
  };

  return (
    <div className={`${maxW[size]} mx-auto px-4 sm:px-6 lg:px-8 ${className}`}>
      {children}
    </div>
  );
};
