import React from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Upload, 
  Users, 
  School, 
  Settings, 
  Download 
} from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "الرئيسية", href: "/", icon: LayoutDashboard },
  { name: "استيراد البيانات", href: "/import", icon: Upload },
  { name: "الطلاب", href: "/students", icon: Users },
  { name: "الفصول", href: "/classrooms", icon: School },
  { name: "تصدير التقارير", href: "/export", icon: Download },
  { name: "الإعدادات", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const [location] = useLocation();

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
      <div className="flex flex-1 flex-col overflow-y-auto pt-6 px-4">
        <nav className="flex-1 space-y-1">
          {navigation.map((item) => {
            const isActive = location === item.href || (item.href !== '/' && location.startsWith(item.href));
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
                    isActive ? "text-sidebar-primary-foreground" : "text-sidebar-foreground group-hover:text-sidebar-accent-foreground",
                    "h-5 w-5 shrink-0 transition-colors"
                  )}
                  aria-hidden="true"
                />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
