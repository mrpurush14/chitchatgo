import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        readable = `Sync error (${parsed.operationType || 'read'}): ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, errorMessage: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#EAF3FF] via-[#EEF0FF] to-[#E6FAF5] dark:from-[#162038] dark:to-[#132C33] p-6">
          <div className="max-w-md w-full bg-white/90 dark:bg-[#1E2944]/90 backdrop-blur-md border border-indigo-200/80 dark:border-indigo-700/50 rounded-3xl p-6 shadow-xl">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">
              Connection Interrupted
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5 break-words">
              {this.state.errorMessage}
            </p>
            <button
              onClick={this.handleReload}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:brightness-110 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-blue-500/25 transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload ChitChat Go
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
