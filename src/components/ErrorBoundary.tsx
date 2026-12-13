import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedMessage = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(parsedMessage) as { error?: string; operationType?: string };
      if (parsed?.error) {
        parsedMessage = `Database ${parsed.operationType ?? 'operation'} notice: ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return {
      hasError: true,
      message: parsedMessage,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('STORE FLOW ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F3EE] px-6 text-center text-[#1A1917]">
          <div className="w-full max-w-md border border-[#D4CBB9] bg-[#FAF8F4] p-8">
            <p className="text-xs tracking-wide text-[#6B655D]">STORE FLOW</p>
            <h1 className="font-display mt-2 text-3xl font-normal">
              Session Interrupted
            </h1>
            <p className="mt-3 text-xs leading-relaxed text-[#524C44]">
              {this.state.message}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.history.pushState({}, '', '/');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="bg-[#1A1917] px-5 py-2.5 text-xs font-medium text-[#F6F3EE] hover:bg-[#33302B]"
              >
                Return to Wardrobe
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="border border-[#D4CBB9] bg-white px-5 py-2.5 text-xs font-medium text-[#1A1917] hover:bg-[#EFEAE0]"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
