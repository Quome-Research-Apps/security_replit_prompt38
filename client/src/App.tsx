import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import Dashboard from "@/pages/dashboard";
import ClientsPage from "@/pages/clients";
import InvoicesPage from "@/pages/invoices";
import InvoiceFormPage from "@/pages/invoice-form";
import InvoiceViewPage from "@/pages/invoice-view";
import PaymentsPage from "@/pages/payments";
import RecurringPage from "@/pages/recurring";
import ReportsPage from "@/pages/reports";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/clients" component={ClientsPage} />
      <Route path="/invoices" component={InvoicesPage} />
      <Route path="/invoices/new" component={InvoiceFormPage} />
      <Route path="/invoices/:id" component={InvoiceViewPage} />
      <Route path="/invoices/:id/edit" component={InvoiceFormPage} />
      <Route path="/payments" component={PaymentsPage} />
      <Route path="/recurring" component={RecurringPage} />
      <Route path="/reports" component={ReportsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SidebarProvider style={style as React.CSSProperties}>
          <div className="flex h-screen w-full">
            <AppSidebar />
            <SidebarInset className="flex flex-col flex-1 overflow-hidden">
              <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
                <SidebarTrigger data-testid="button-sidebar-toggle" />
                <ThemeToggle />
              </header>
              <main className="flex-1 overflow-auto p-6">
                <Router />
              </main>
            </SidebarInset>
          </div>
        </SidebarProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
