import { Component, type ReactNode } from "react";

// Error boundary (white-page fix): a render crash anywhere in the app used to
// white-screen the whole page with no message, because there was no boundary
// and React unmounts the tree on an uncaught render error. This renders an
// honest error with a Reload button instead. It also catches lazy chunk load
// failures (a route chunk 404 after a rebuild surfaces as a render error),
// so a stale shell degrades to this message rather than a blank page.
type Props = { children: ReactNode };
type State = { hasError: boolean; message: string };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown, info: { componentStack?: string }) {
    // Keep the failure visible in the console for debugging; never throw here.
    console.error("[Momentum India] App crashed:", error, info?.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          background: "#0a0f1e",
          color: "#f4f6fb",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          textAlign: "center",
          padding: 24,
          boxSizing: "border-box",
        }}
      >
        <p style={{ margin: 0, fontSize: 13, fontWeight: 800, letterSpacing: ".28em", color: "#ff9933" }}>
          MOMENTUM INDIA
        </p>
        <p style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Something went wrong on this page</p>
        <p style={{ margin: 0, fontSize: 14, color: "#a8b1c7", maxWidth: 420 }}>
          The app hit an error and couldn&rsquo;t show this page. Reloading usually fixes it.
        </p>
        {this.state.message ? (
          <p style={{ margin: 0, fontSize: 12, color: "#78839f", maxWidth: 520, wordBreak: "break-word" }}>
            {this.state.message}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            marginTop: 6,
            padding: "12px 28px",
            border: 0,
            borderRadius: 99,
            background: "#ff9933",
            color: "#0a0f1e",
            fontSize: 15,
            fontWeight: 700,
            fontFamily: "inherit",
            cursor: "pointer",
          }}
        >
          Reload the page
        </button>
        <p style={{ margin: 0, fontSize: 12 }}>
          <a href="/" style={{ color: "#78839f" }}>
            Back to the homepage
          </a>
        </p>
      </div>
    );
  }
}
