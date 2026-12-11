import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import Sites from "./pages/Sites";
import SiteOverview from "./pages/SiteOverview";
import Deployments from "./pages/Deployments";
import SiteDeployments from "./pages/SiteDeployments";
import Commissions from "./pages/Commissions";
import Payouts from "./pages/Payouts";
import Domains from "./pages/Domains";
import PlatformUpdates from "./pages/PlatformUpdates";
import XMLBots from "./pages/XMLBots";
import Settings from "./pages/Settings";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import Admin from "./pages/Admin";
import Support from "./pages/Support";
import ApiPlatforms from "./pages/ApiPlatforms";
import SiteRuntimeConfig from "./pages/SiteRuntimeConfig";
import SiteWizard from "./pages/SiteWizard";
import TradePulseContent from "./pages/TradePulseContent";
import Sidebar from "./components/Sidebar";
import MobileNav from "./components/MobileNav";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/auth/reset-password" element={<ResetPassword />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <div className="min-h-screen flex flex-col lg:flex-row">
                    <MobileNav />
                    <Sidebar />
                    <main className="flex-1 lg:ml-[260px] flex flex-col pt-14 lg:pt-0">
                      <Routes>
                        <Route path="/" element={<SiteOverview />} />
                        {/* The list survives at /sites: one site today, but a second
                            one will need somewhere to live. */}
                        <Route path="/sites" element={<Sites />} />
                        <Route path="/welcome" element={<Index />} />
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/domains" element={<Domains />} />
                        <Route path="/deployments" element={<Deployments />} />
                        <Route path="/commissions" element={<Commissions />} />
                        <Route path="/payouts" element={<Payouts />} />
                        <Route path="/platform-updates" element={<PlatformUpdates />} />
                        <Route path="/xml-bots" element={<XMLBots />} />
                        <Route path="/tradepulse-content" element={<TradePulseContent />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="/support" element={<Support />} />
                        <Route path="/api-platforms" element={<ApiPlatforms />} />
                        <Route path="/setup/*" element={<Navigate to="/domains" replace />} />
                        <Route path="/admin" element={<Admin />} />
                        <Route path="/sites/:siteId/config" element={<SiteRuntimeConfig />} />
                        <Route path="/sites/:siteId/deployments" element={<SiteDeployments />} />
                        <Route path="/sites/:siteId/wizard" element={<SiteWizard />} />
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </main>
                  </div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
