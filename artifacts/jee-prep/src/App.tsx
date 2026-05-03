import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppProvider, useAppContext } from "@/context/AppContext";
import { MusicProvider } from "@/context/MusicContext";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/LoginPage";
import { Sidebar } from "@/components/Sidebar";
import HomePage from "@/pages/HomePage";
import CalendarPage from "@/pages/CalendarPage";
import MusicPage from "@/pages/MusicPage";
import PDFPage from "@/pages/PDFPage";
import { MiniPlayer } from "@/components/MiniPlayer";
import { AnimatePresence } from "framer-motion";

const queryClient = new QueryClient();

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAppContext();
  
  if (!user) return <LoginPage />;
  
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <main className="flex-1 overflow-y-auto relative">
        <AnimatePresence mode="wait">
          {children}
        </AnimatePresence>
        <MiniPlayer />
      </main>
    </div>
  );
}

function Router() {
  return (
    <ProtectedLayout>
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/calendar" component={CalendarPage} />
        <Route path="/music" component={MusicPage} />
        <Route path="/pdf" component={PDFPage} />
        <Route component={NotFound} />
      </Switch>
    </ProtectedLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <MusicProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </MusicProvider>
      </AppProvider>
    </QueryClientProvider>
  );
}

export default App;