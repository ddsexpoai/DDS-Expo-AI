import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  sectionName?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  referenceId: string;
}

export class DashboardErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      referenceId: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const ref = `ERR-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    return {
      hasError: true,
      error,
      referenceId: ref,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(
      `[DDS Expo AI Boundary] ${this.props.sectionName || 'Dashboard View'} (${this.state.referenceId}):`,
      error,
      info.componentStack
    );
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, referenceId: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-white rounded-2xl border border-brand-border p-8 text-center max-w-xl mx-auto my-6 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-brand-lavender border border-brand-haze text-brand-primary flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-brand-ink">
            Unable to load {this.props.sectionName || 'this workspace section'}
          </h3>
          <p className="text-xs text-brand-muted mt-1.5 max-w-md mx-auto">
            An unexpected display error occurred in this panel. Your session and other platform features remain active.
          </p>
          {this.state.referenceId && (
            <p className="text-[11px] font-mono text-brand-subtle mt-3 bg-brand-surface inline-block px-2.5 py-1 rounded-md border border-brand-border">
              Diagnostic Ref: {this.state.referenceId}
            </p>
          )}
          <div className="mt-5 flex items-center justify-center gap-3">
            <Button variant="primary" size="sm" onClick={this.handleReset}>
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Retry Panel
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
