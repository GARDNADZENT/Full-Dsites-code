import { useState } from "react";
import { Menu, LogOut, LayoutGrid } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { usePrimarySite } from "@/hooks/usePrimarySite";
import { NAV_ITEMS, resolveNavPath } from "@/lib/nav-items";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

const MobileNav = () => {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { toast } = useToast();
  const { site } = usePrimarySite();

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: "Signed out",
      description: "You have been signed out successfully."
    });
    navigate('/auth');
    setOpen(false);
  };

  const handleNavClick = () => {
    setOpen(false);
  };


  return (
    <div className="lg:hidden fixed top-0 left-0 right-0 z-50 sidebar-bg border-b border-sidebar-border">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg gradient-purple flex items-center justify-center glow-purple-subtle">
            <LayoutGrid className="w-4 h-4 text-foreground" />
          </div>
          <div>
            <h1 className="text-foreground font-semibold text-sm leading-tight">DerivSites</h1>
            <p className="text-muted-foreground text-xs">Trading Platform</p>
          </div>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button className="p-2 rounded-lg hover:bg-muted/30 transition-colors">
              <Menu className="w-6 h-6 text-foreground" />
            </button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[280px] sidebar-bg border-l border-sidebar-border p-0">
            <div className="flex flex-col h-full">
              {/* User info */}
              {user && (
                <div className="px-5 py-4 border-b border-sidebar-border">
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
              )}

              {/* Navigation */}
              <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const to = resolveNavPath(item, site?.id ?? null);
                  const [pathname, search] = to.split("?");
                  const isActive = location.pathname === pathname && (!search || location.search.includes(search));
                  return (
                    <Link
                      key={item.label}
                      to={to}
                      onClick={handleNavClick}
                      className={cn("nav-item relative", isActive && "nav-item-active")}
                    >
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
                    </Link>
                  );
                })}
              </nav>

              {/* Bottom section */}
              <div className="px-3 py-4 border-t border-sidebar-border space-y-3">
                <button onClick={handleSignOut} className="nav-item w-full">
                  <LogOut className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Sign Out</span>
                </button>

                <p className="text-xs text-muted-foreground/60 px-4 pt-2">
                  © 2025 DerivSites
                </p>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
};

export default MobileNav;
