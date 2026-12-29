import { useState, type ReactNode } from "react";
import { Navbar } from "../components/layout/Navbar";
import { Sidebar } from "../components/layout/Sidebar";
import { useWorkspace } from "../context/WorkspaceDataContext";
import { cn } from "../utils/cn";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { profile } = useWorkspace();

  const surfaceBg =
    profile.appearance === "soft_gray" ? "bg-slate-100" : "bg-slate-50";

  return (
    <div className={cn("min-h-screen text-slate-900", surfaceBg)}>
      <Sidebar
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main
          className={cn(
            "mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8",
            profile.density === "compact" ? "py-5" : "py-7"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
