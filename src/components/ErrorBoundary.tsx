import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    if (readable.startsWith('{')) {
      try {
        const parsed = JSON.parse(readable);
        if (typeof parsed.error === 'string') {
          readable = parsed.error;
        }
      } catch {
        // leave readable string as-is
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      const isQuota = this.state.message.toLowerCase().includes('quota exceeded');
      return (
        <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4E7EC] rounded-xl p-8">
            <div className="flex items-center gap-2 text-[#B91C1C] mb-3">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-semibold text-[#0F172A]">Unable to complete action</h1>
            </div>
            <p className="text-sm text-[#475569] leading-relaxed mb-6">
              {isQuota
                ? 'Daily database quota has been reached. Quotas reset at midnight Pacific time. You can reload to continue exploring in preview mode.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
