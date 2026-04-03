import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Login from "@/pages/Login";
import Import from "@/pages/Import";
import Students from "@/pages/Students";
import Classrooms from "@/pages/Classrooms";
import ClassComparison from "@/pages/ClassComparison";
import Settings from "@/pages/Settings";
import Export from "@/pages/Export";
import DataSources from "@/pages/DataSources";
import Onboarding from "@/pages/Onboarding";
import Diagnostics from "@/pages/Diagnostics";
import AuditLogs from "@/pages/AuditLogs";
import { Layout } from "@/components/layout/Layout";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function AppRouter() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route>
        <Layout>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/sources" component={DataSources} />
            <Route path="/import" component={Import} />
            <Route path="/students" component={Students} />
            <Route path="/classrooms" component={Classrooms} />
            <Route path="/classrooms/:classId" component={ClassComparison} />
            <Route path="/export" component={Export} />
            <Route path="/onboarding" component={Onboarding} />
            <Route path="/diagnostics" component={Diagnostics} />
            <Route path="/audit-logs" component={AuditLogs} />
            <Route path="/settings" component={Settings} />
            <Route component={NotFound} />
          </Switch>
        </Layout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AppRouter />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
