import { Component, useEffect, type ReactNode } from "react";
import { captureIncident } from "../lib/incidents";
export function GlobalErrors() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      void captureIncident(event.error, "unhandled");
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      void captureIncident(event.reason, "unhandled");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
export class AppErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean; reference: string | null }
> {
  state = { failed: false, reference: null as string | null };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    void captureIncident(error, "render").then((reference) =>
      this.setState({ reference }),
    );
  }
  render() {
    return this.state.failed ? (
      <main className="auth-card">
        <h1>No pudimos mostrar esta pantalla.</h1>
        <p>Vuelve a cargar para intentarlo de nuevo.</p>
        {this.state.reference && (
          <p>
            Código de incidencia: <code>{this.state.reference}</code>
          </p>
        )}
        <button onClick={() => window.location.reload()}>
          Volver a cargar
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
