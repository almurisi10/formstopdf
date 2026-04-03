import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ClipboardList, Shield, Upload, FileSpreadsheet, Settings, LogOut, LogIn } from "lucide-react";

const BASE = import.meta.env.BASE_URL || "/";
const apiBase = `${BASE}api`;

interface AuditLogEntry {
  id: number;
  identityId: number | null;
  action: string;
  category: string;
  details: string | null;
  severity: string | null;
  createdAt: string;
}

const categoryIcons: Record<string, any> = {
  auth: Shield,
  data: FileSpreadsheet,
  import: Upload,
  settings: Settings,
};

const actionLabels: Record<string, string> = {
  login: "تسجيل دخول",
  logout: "تسجيل خروج",
  import_workbook: "استيراد ملف",
  process_batch: "معالجة دفعة",
  update_template: "تحديث قالب",
};

const severityColors: Record<string, string> = {
  info: "bg-blue-50 text-blue-700 border-blue-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  error: "bg-red-50 text-red-700 border-red-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function AuditLogs() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${apiBase}/audit-logs`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) return [];
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data)) {
          setLogs(data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">سجل العمليات</h1>
        <p className="text-muted-foreground mt-1">تتبع جميع العمليات والأنشطة في النظام</p>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center">
              <ClipboardList className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
              <p className="font-medium text-muted-foreground">لا توجد عمليات مسجلة</p>
            </div>
          ) : (
            <div className="divide-y">
              {logs.map((log) => {
                const Icon = categoryIcons[log.category] || ClipboardList;
                const label = actionLabels[log.action] || log.action;

                return (
                  <div key={log.id} className="flex items-center justify-between p-4 hover:bg-muted/20 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-muted">
                        <Icon className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{label}</span>
                          <Badge
                            variant="outline"
                            className={`text-xs ${severityColors[log.severity || "info"]}`}
                          >
                            {log.severity || "info"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{log.details}</p>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString("ar-SA")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
