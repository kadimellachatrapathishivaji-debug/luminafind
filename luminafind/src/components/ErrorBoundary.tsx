import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('LuminaFind ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen liquid-ambient-bg flex items-center justify-center p-6 text-slate-900 dark:text-slate-100">
          <div className="liquid-glass max-w-lg w-full rounded-2xl p-8 space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="text-lg font-semibold">Application State Recovery</h1>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              LuminaFind encountered a runtime or permission constraint and safely isolated the state.
            </p>
            <pre className="text-xs font-mono bg-slate-900/5 dark:bg-slate-950/60 p-3 rounded-lg overflow-x-auto text-slate-700 dark:text-slate-300">
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Resume Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
