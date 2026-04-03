import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Import from "@/pages/Import";
import Students from "@/pages/Students";
import Classrooms from "@/pages/Classrooms";
import ClassComparison from "@/pages/ClassComparison";
import Settings from "@/pages/Settings";
import Export from "@/pages/Export";
import { Layout } from "@/components/layout/Layout";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/import" component={Import} />
        <Route path="/students" component={Students} />
        <Route path="/classrooms" component={Classrooms} />
        <Route path="/classrooms/:classId" component={ClassComparison} />
        <Route path="/settings" component={Settings} />
        <Route path="/export" component={Export} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
