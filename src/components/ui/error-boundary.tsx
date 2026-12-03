"use client";

import { Component, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";

interface Props {
  children: ReactNode;
  label?: string;
}

interface State {
  failed: boolean;
}

/**
 * Keeps one broken widget from taking down the whole admin page.
 * The retry button resets the boundary so the widget can render again.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("Widget failed to render", error);
  }

  reset = () => this.setState({ failed: false });

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        className="flex min-h-[140px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-5 py-8 text-center"
      >
        <AlertCircle className="size-5 text-[var(--danger)]" aria-hidden />
        <p className="mt-2 text-sm font-semibold text-[var(--foreground)]">
          {this.props.label ? `${this.props.label} could not load.` : "This section could not load."}
        </p>
        <p className="mt-1 text-xs text-[var(--muted)]">The rest of the page still works.</p>
        <button
          type="button"
          onClick={this.reset}
          className="mt-3 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold transition hover:border-teal-500"
        >
          Try again
        </button>
      </div>
    );
  }
}
