import { useState, useEffect } from "react";
import { useAuthContext } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ExternalLink,
  Loader2,
  Shield,
  Building2,
  HardDrive,
  Globe,
  BarChart3,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL || "/";
const apiBase = `${BASE}api`;

interface CheckResult {
  status: "success" | "warning" | "error" | "checking";
  message: string;
  data?: any;
}

const statusIcons = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  checking: Loader2,
};

const statusColors = {
  success: "text-emerald-600",
  warning: "text-amber-600",
  error: "text-red-600",
  checking: "text-muted-foreground animate-spin",
};

const statusBg = {
  success: "bg-emerald-50 border-emerald-200",
  warning: "bg-amber-50 border-amber-200",
  error: "bg-red-50 border-red-200",
  checking: "bg-muted border-border",
};

const adminLinks = [
  {
    label: "مركز إدارة Microsoft 365",
    url: "https://admin.microsoft.com",
    description: "إعدادات المؤسسة العامة",
  },
  {
    label: "إعدادات Microsoft Forms",
    url: "https://admin.microsoft.com/Adminportal/Home#/Settings/Services/:/Settings/L1/OfficeForms",
    description: "تفعيل/تعطيل Forms وإعداداته",
  },
  {
    label: "Azure Active Directory",
    url: "https://portal.azure.com/#blade/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/Overview",
    description: "إدارة المستخدمين والمجموعات",
  },
  {
    label: "تسجيلات التطبيقات",
    url: "https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationsListBlade",
    description: "إدارة تطبيقات Azure AD المسجلة",
  },
  {
    label: "SharePoint Admin Center",
    url: "https://admin.microsoft.com/Adminportal/Home#/Settings/Services/:/Settings/L1/SharePoint",
    description: "إعدادات المشاركة والمواقع",
  },
];

export default function Onboarding() {
  const { authenticated, user } = useAuthContext();
  const [checks, setChecks] = useState<Record<string, CheckResult>>({});
  const [overallStatus, setOverallStatus] = useState<string>("checking");
  const [loading, setLoading] = useState(false);
  const [expandedCheck, setExpandedCheck] = useState<string | null>(null);

  const runDiagnostics = async () => {
    if (!authenticated) return;
    setLoading(true);

    try {
      const res = await fetch(`${apiBase}/auth/tenant-info`, { credentials: "include" });
      const data = await res.json();
      setChecks(data.checks || {});
      setOverallStatus(data.overallStatus || "action_needed");
    } catch {
      setOverallStatus("action_needed");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (authenticated) {
      runDiagnostics();
    }
  }, [authenticated]);

  const overallStatusConfig = {
    ready: { label: "جاهز للعمل", color: "bg-emerald-100 text-emerald-800", icon: CheckCircle2 },
    partially_ready: { label: "جاهز جزئياً", color: "bg-amber-100 text-amber-800", icon: AlertTriangle },
    action_needed: { label: "يتطلب إجراء", color: "bg-red-100 text-red-800", icon: XCircle },
    checking: { label: "جاري الفحص...", color: "bg-muted text-muted-foreground", icon: Loader2 },
  };

  const currentStatus = overallStatusConfig[overallStatus as keyof typeof overallStatusConfig] || overallStatusConfig.checking;

  const checkLabels: Record<string, { label: string; icon: any }> = {
    signIn: { label: "تسجيل الدخول", icon: Shield },
    organization: { label: "معلومات المؤسسة", icon: Building2 },
    oneDrive: { label: "OneDrive", icon: HardDrive },
    sharePoint: { label: "SharePoint", icon: Globe },
    graphAccess: { label: "Microsoft Graph API", icon: BarChart3 },
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">إعداد المؤسسة</h1>
          <p className="text-muted-foreground mt-1">فحص وإعداد التكامل مع Microsoft 365</p>
        </div>
        <Button onClick={runDiagnostics} disabled={loading || !authenticated} variant="outline" className="gap-2">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          إعادة الفحص
        </Button>
      </div>

      {!authenticated ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium mb-2">يجب تسجيل الدخول أولاً</p>
            <p className="text-muted-foreground">سجّل دخولك بحساب Microsoft المؤسسي لبدء فحص الإعدادات</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className={`border-2 ${currentStatus.color.includes("emerald") ? "border-emerald-200" : currentStatus.color.includes("amber") ? "border-amber-200" : "border-red-200"}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl ${currentStatus.color.split(" ")[0]}`}>
                    <currentStatus.icon className={`w-6 h-6 ${currentStatus.color.split(" ")[1]}`} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">{currentStatus.label}</h2>
                    {user && (
                      <p className="text-muted-foreground text-sm">
                        {user.displayName} - {user.tenantName || user.tenantId}
                      </p>
                    )}
                  </div>
                </div>
                <Badge className={currentStatus.color}>{overallStatus}</Badge>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {Object.entries(checks).map(([key, check]) => {
              const config = checkLabels[key] || { label: key, icon: Shield };
              const StatusIcon = statusIcons[check.status];
              const isExpanded = expandedCheck === key;

              return (
                <Card
                  key={key}
                  className={`border ${statusBg[check.status]} cursor-pointer`}
                  onClick={() => setExpandedCheck(isExpanded ? null : key)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <StatusIcon className={`w-5 h-5 ${statusColors[check.status]}`} />
                        <div>
                          <div className="flex items-center gap-2">
                            <config.icon className="w-4 h-4 text-muted-foreground" />
                            <span className="font-semibold text-sm">{config.label}</span>
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">{check.message}</p>
                        </div>
                      </div>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>

                    {isExpanded && check.status !== "success" && (
                      <div className="mt-4 pt-4 border-t space-y-2">
                        {check.status === "error" && (
                          <div className="text-sm">
                            <p className="font-medium mb-1">خطوات الإصلاح:</p>
                            <ul className="list-disc pr-5 space-y-1 text-muted-foreground">
                              <li>تأكد من أن الحساب هو حساب عمل/مدرسة (Microsoft 365)</li>
                              <li>تأكد من أن المسؤول منح التطبيق الصلاحيات المطلوبة</li>
                              <li>أعد تسجيل الدخول</li>
                            </ul>
                          </div>
                        )}
                        {check.status === "warning" && (
                          <p className="text-sm text-muted-foreground">
                            هذه الخدمة متاحة جزئياً. قد تحتاج لطلب صلاحيات إضافية من المسؤول.
                          </p>
                        )}
                      </div>
                    )}

                    {isExpanded && check.data && (
                      <div className="mt-3 p-3 bg-background/50 rounded-lg text-sm" dir="ltr">
                        <pre className="text-xs overflow-x-auto">{JSON.stringify(check.data, null, 2)}</pre>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">روابط الإدارة</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {adminLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/30 transition-colors"
                  >
                    <div>
                      <p className="font-medium text-sm">{link.label}</p>
                      <p className="text-xs text-muted-foreground">{link.description}</p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
