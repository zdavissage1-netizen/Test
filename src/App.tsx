import { Component, useEffect, type ErrorInfo, type ReactNode } from "react";
import { RouterProvider, usePathname } from "@/lib/router";
import { ToastProvider } from "@/components/ui/Toast";
import LandingPage from "@/components/landing/LandingPage";
import ChatWorkspace from "@/components/chat/ChatWorkspace";
import LegalPage from "@/components/legal/LegalPage";
import { PRIVACY, TERMS } from "@/lib/legal";
import NotFound from "@/pages/NotFound";
import ErrorPage from "@/pages/ErrorPage";

interface ErrorBoundaryState {
  error: (Error & { digest?: string }) | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AppErrorBoundary caught error:", error, info);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return <ErrorPage error={this.state.error} reset={this.reset} />;
    }
    return this.props.children;
  }
}

function getTitleForPath(pathname: string): string {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (clean === "/") return "Aurora — a calmer place to think with AI";
  if (clean === "/new") return "New conversation · Aurora";
  if (clean.startsWith("/c/")) return "Conversation · Aurora";
  if (clean === "/privacy") return "Privacy Policy · Aurora";
  if (clean === "/terms") return "Terms of Service · Aurora";
  return "Page not found · Aurora";
}

function RouteView() {
  const pathname = usePathname();
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  useEffect(() => {
    document.title = getTitleForPath(clean);
  }, [clean]);

  if (clean === "/") return <LandingPage />;
  if (clean === "/new") return <ChatWorkspace />;
  if (clean.startsWith("/c/")) {
    const id = decodeURIComponent(clean.slice(3).split("/")[0] || "");
    if (!id) return <NotFound />;
    return <ChatWorkspace key={id} conversationId={id} />;
  }
  if (clean === "/privacy") return <LegalPage document={PRIVACY} />;
  if (clean === "/terms") return <LegalPage document={TERMS} />;
  return <NotFound />;
}

export default function App() {
  return (
    <RouterProvider>
      <ToastProvider>
        <AppErrorBoundary>
          <RouteView />
        </AppErrorBoundary>
      </ToastProvider>
    </RouterProvider>
  );
}
