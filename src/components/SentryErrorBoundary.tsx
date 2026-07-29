import { Component, type ErrorInfo, type ReactNode } from "react";
import * as Sentry from "@sentry/astro";

interface SentryErrorBoundaryProps {
  children: ReactNode;
}

interface SentryErrorBoundaryState {
  hasError: boolean;
}

export class SentryErrorBoundary extends Component<SentryErrorBoundaryProps, SentryErrorBoundaryState> {
  state: SentryErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SentryErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    Sentry.captureException(error, {
      contexts: {
        react: {
          componentStack: errorInfo.componentStack,
        },
      },
    });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-white/10 bg-white/10 px-6 py-8 text-center text-white backdrop-blur-xl">
          <p className="mb-4 text-base text-blue-100/90">Something went wrong. Please reload the page.</p>
          <button
            type="button"
            className="rounded-lg bg-white/15 px-4 py-2 text-sm font-medium text-white hover:bg-white/25"
            onClick={() => {
              window.location.reload();
            }}
          >
            Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
