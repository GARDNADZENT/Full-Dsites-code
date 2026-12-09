import {
  LayoutGrid,
  LogOut,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { usePrimarySite } from "@/hooks/usePrimarySite";
import { NAV_ITEMS, resolveNavPath, type NavItem } from "@/lib/nav-items";

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { toast } = useToast();
  // Every per-site editor resolves against the one site this panel administers.
  const { site } = usePrimarySite();

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: "Signed out",
      description: "You have been signed out successfully."
    });
    navigate('/auth');
  };

  const primaryItems = NAV_ITEMS.filter(item => item.primary);
  const secondaryItems = NAV_ITEMS.filter(item => !item.primary);

  const renderItems = (items: NavItem[]) =>
    items.map((item) => {
      // A config tab is part of the active state: Branding and Bots both live on
      // /sites/:id/config and would otherwise light up together.
      const to = resolveNavPath(item, site?.id ?? null);
      const [pathname, search] = to.split("?");
      const isActive = location.pathname === pathname && (!search || location.search.includes(search));
      return (
        <Link key={item.label} to={to} className={cn("nav-item relative", isActive && "nav-item-active")}>
          <div className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center",
            isActive ? "gradient-purple glow-purple-subtle" : "bg-muted/50"
          )}>
            <item.icon className={cn("w-4 h-4", isActive ? "text-foreground" : "text-muted-foreground")} />
          </div>
          <span className={cn(
            "text-sm font-medium",
            isActive ? "text-foreground" : "text-muted-foreground"
          )}>
            {item.label}
          </span>
          {isActive && <Sparkles className="w-3.5 h-3.5 text-primary ml-auto" />}
        </Link>
      );
    });

  return (
    <aside className="hidden lg:flex w-[260px] h-screen sidebar-bg border-r border-sidebar-border flex-col fixed left-0 top-0">
      {/* Logo */}
      <div className="px-5 py-6 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg gradient-purple flex items-center justify-center glow-purple-subtle">
          <LayoutGrid className="w-4 h-4 text-foreground" />
        </div>
        <div>
          <h1 className="text-foreground font-semibold text-base leading-tight">DerivSites</h1>
          <p className="text-muted-foreground text-xs uppercase tracking-wide">Trading Platform</p>
        </div>
      </div>

      {/* User info */}
      {user && (
        <div className="px-5 pb-4">
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {renderItems(primaryItems)}

        {secondaryItems.length > 0 && (
          <>
            {/* Platform surfaces: only worth a visit when there is more than one
                site, but not removed -- a second site still needs them. */}
            <p className="px-2 pt-4 pb-1 text-[11px] uppercase tracking-wide text-muted-foreground/70">
              Platform
            </p>
            {renderItems(secondaryItems)}
          </>
        )}
      </nav>

      {/* Bottom section */}
      <div className="px-3 py-4 border-t border-sidebar-border space-y-3">
        {/* Theme toggle */}
        <div className="nav-item justify-between">
          <span className="text-sm text-muted-foreground">Theme</span>
          <div className="w-11 h-6 rounded-full bg-primary/20 relative cursor-pointer">
            <div className="absolute right-0.5 top-0.5 w-5 h-5 rounded-full gradient-purple glow-purple-subtle transition-all duration-200" />
          </div>
        </div>

        {/* Sign Out */}
        <button onClick={handleSignOut} className="nav-item w-full">
          <LogOut className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Sign Out</span>
        </button>

        {/* Copyright */}
        <p className="text-xs text-muted-foreground/60 px-4 pt-2">
          © 2025 DerivSites
        </p>
      </div>
    </aside>
  );
};

export default Sidebar;
