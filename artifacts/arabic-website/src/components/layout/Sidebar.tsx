import React from "react";
import { Link, useLocation } from "wouter";
import { useAuthContext } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  Upload,
  Users,
  School,
  Settings,
  Download,
  Database,
  Building2,
  ShieldCheck,
  ClipboardList,
  LogIn,
  LogOut,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

const mainNav = [
  { name: "الرئيسية", href: "/", icon: LayoutDashboard },
  { name: "مصادر البيانات", href: "/sources", icon: Database },
  { name: "استيراد البيانات", href: "/import", icon: Upload },
  { name: "الطلاب", href: "/students", icon: Users },
  { name: "الفصول", href: "/classrooms", icon: School },
  { name: "تصدير التقارير", href: "/export", icon: Download },
];

const adminNav = [
  { name: "إعداد المؤسسة", href: "/onboarding", icon: Building2 },
  { name: "تشخيص الصلاحيات", href: "/diagnostics", icon: ShieldCheck },
  { name: "سجل العمليات", href: "/audit-logs", icon: ClipboardList },
  { name: "الإعدادات", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const [location] = useLocation();
  const { authenticated, user, login, logout } = useAuthContext();

  const renderNavItems = (items: typeof mainNav) =>
    items.map((item) => {
      const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
      return (
        <Link
          key={item.name}
          href={item.href}
          className={cn(
            isActive
              ? "bg-sidebar-primary text-sidebar-primary-foreground"
              : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            "group flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium transition-all duration-200"
          )}
        >
          <item.icon
            className={cn(
              isActive
                ? "text-sidebar-primary-foreground"
                : "text-sidebar-foreground group-hover:text-sidebar-accent-foreground",
              "h-5 w-5 shrink-0 transition-colors"
            )}
            aria-hidden="true"
          />
          {item.name}
        </Link>
      );
    });

  return (
    <div className="flex h-full w-64 flex-col bg-sidebar border-l border-sidebar-border shadow-lg">
      <div className="flex h-16 shrink-0 items-center px-6 bg-sidebar-accent/50 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="bg-primary text-primary-foreground p-2 rounded-lg">
            <School className="w-6 h-6" />
          </div>
          <span className="font-bold text-lg text-sidebar-foreground tracking-wide">
            تحليل النتائج
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col overflow-y-auto pt-4 px-4">
        <nav className="flex-1 space-y-1">
          {renderNavItems(mainNav)}

          <div className="pt-4 pb-2">
            <p className="px-3 text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider">
              الإدارة
            </p>
          </div>
          {renderNavItems(adminNav)}
        </nav>
      </div>

      <div className="p-4 border-t border-sidebar-border">
        {authenticated && user ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 px-2">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                <User className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-sidebar-foreground truncate">
                  {user.displayName || user.email}
                </p>
                <p className="text-[10px] text-sidebar-foreground/50 truncate">
                  {user.tenantName || "Microsoft 365"}
                </p>
              </div>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-2 w-full px-3 py-2 text-xs text-sidebar-foreground/70 hover:text-red-500 hover:bg-red-50/10 rounded-md transition-colors"
            >
              <LogOut className="w-4 h-4" />
              تسجيل الخروج
            </button>
          </div>
        ) : (
          <button
            onClick={login}
            className="flex items-center gap-2 w-full px-3 py-2.5 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent rounded-md transition-colors"
          >
            <LogIn className="w-4 h-4" />
            تسجيل الدخول
          </button>
        )}
      </div>
    </div>
  );
}
