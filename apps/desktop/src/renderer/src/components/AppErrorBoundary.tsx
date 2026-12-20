import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Errore imprevisto nell’interfaccia.',
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Krovex ErrorBoundary]', error, info.componentStack);
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#07080B] p-6 text-center text-[#F5F7FA]">
        <div className="max-w-md rounded-xl border border-white/10 bg-[#0F1218] p-6 shadow-2xl">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-[#FF4D1A]/15 text-lg font-bold text-[#FF4D1A]">
            K
          </div>
          <h1 className="text-base font-semibold">Si è verificato un errore imprevisto</h1>
          <p className="mt-2 break-words font-mono text-xs text-white/60">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#FF4D1A] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            Ricarica Krovex
          </button>
        </div>
      </div>
    );
  }
}
