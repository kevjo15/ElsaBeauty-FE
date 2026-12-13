import { Component, type ErrorInfo, type ReactNode } from "react";

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error("Unhandled application render error", error, info);
      return;
    }

    console.error("Unhandled application render error");
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="flex min-h-svh items-center justify-center bg-base-200 p-4">
        <section className="card w-full max-w-lg bg-base-100 shadow-xl">
          <div className="card-body items-center text-center">
            <div role="alert" aria-labelledby="fatal-error-title">
              <h1 id="fatal-error-title" className="card-title justify-center text-2xl">
                Något gick fel
              </h1>
              <p className="mt-3 text-base-content/70">
                Sidan kunde inte visas. Försök ladda om den eller gå tillbaka till startsidan.
              </p>
            </div>
            <div className="card-actions mt-6 justify-center">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                Ladda om sidan
              </button>
              <a href="/" className="btn btn-ghost">
                Till startsidan
              </a>
            </div>
          </div>
        </section>
      </main>
    );
  }
}

export default AppErrorBoundary;
