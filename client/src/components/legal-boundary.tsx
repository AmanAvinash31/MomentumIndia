/* LegalBoundary (v1.4.184 §17): an error boundary for the legal
 * pages only — /privacy, /contact and /about/legal. When nothing is
 * wrong it renders its children untouched, so the visual design of
 * those pages does not change. When a legal page crashes, the reader
 * gets an honest message with links back to the legal pages instead
 * of a white screen (the app-wide ErrorBoundary would unmount the
 * whole page with a generic splash). */
import { Component, type ReactNode } from "react";
import { Link } from "wouter";

type Props = { children: ReactNode };
type State = { hasError: boolean };

export class LegalBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: { componentStack?: string }) {
    console.error("[Momentum India] Legal page crashed:", error, info?.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        data-testid="legal-boundary-fallback"
        style={{
          minHeight: "60vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          textAlign: "center",
          padding: 24,
          boxSizing: "border-box",
          background: "var(--surface)",
          color: "var(--text)",
        }}
      >
        <p style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>This page couldn&apos;t load</p>
        <p style={{ margin: 0, fontSize: 14, maxWidth: 420 }}>
          The legal page hit an error. The privacy policy and contact form are also available below — reloading usually fixes it.
        </p>
        <p style={{ margin: 0, display: "flex", gap: 16, fontSize: 14, fontWeight: 700 }}>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/contact">Contact us</Link>
          <Link href="/">Home</Link>
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            padding: "10px 22px",
            borderRadius: 999,
            border: "none",
            background: "var(--mi-saffron-ui)",
            color: "var(--mi-ink-on-dark)",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Reload
        </button>
      </div>
    );
  }
}
