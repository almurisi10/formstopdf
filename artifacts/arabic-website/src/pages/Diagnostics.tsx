import { useState, useEffect } from "react";
import { useAuthContext } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Shield,
  User,
  Building2,
  HardDrive,
  FileSpreadsheet,
  Users,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  ExternalLink,
  Loader2,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL || "/";
const apiBase = `${BASE}api`;

interface DiagnosticItem {
  id: string;
  label: string;
  icon: any;
  status: "success" | "warning" | "error" | "info" | "not_checked";
  message: string;
  remediation?: string[];
}

export default function Diagnostics() {
  const { authenticated, user } = useAuthContext();
  const [diagnostics, setDiagnostics] = useState<DiagnosticItem[]>([]);
  const [loading, setLoading] = useState(false);

  const runDiagnostics = async () => {
    if (!authenticated) return;
    setLoading(true);

    const items: DiagnosticItem[] = [];

    items.push({
      id: "signin",
      label: "حالة تسجيل الدخول",
      icon: Shield,
      status: "success",
      message: `تم تسجيل الدخول كـ ${user?.displayName || user?.email || "مستخدم"}`,
    });

    items.push({
      id: "account_type",
      label: "نوع الحساب",
      icon: User,
      status: user?.accountType === "work_school" ? "success" : "warning",
      message: user?.accountType === "work_school" ? "حساب عمل/مدرسة (مدعوم)" : "حساب شخصي (دعم محدود)",
      remediation: user?.accountType !== "work_school" ? [
        "استخدم حساب Microsoft 365 للعمل أو المدرسة",
        "تواصل مع مسؤول تقنية المعلومات في المدرسة",
      ] : undefined,
    });

    items.push({
      id: "tenant",
      label: "المؤسسة (Tenant)",
      icon: Building2,
      status: user?.tenantId ? "success" : "error",
      message: user?.tenantName ? `${user.tenantName}` : user?.tenantId ? `Tenant: ${user.tenantId}` : "لم يتم اكتشاف مؤسسة",
    });

    try {
      const tenantRes = await fetch(`${apiBase}/auth/tenant-info`, { credentials: "include" });
      const tenantData = await tenantRes.json();

      const oneDriveCheck = tenantData.checks?.oneDrive;
      items.push({
        id: "onedrive",
        label: "الوصول إلى OneDrive",
        icon: HardDrive,
        status: oneDriveCheck?.status || "not_checked",
        message: oneDriveCheck?.message || "لم يتم الفحص",
        remediation: oneDriveCheck?.status === "error" ? [
          "تأكد من تفعيل OneDrive لحسابك",
          "تحقق من صلاحيات التطبيق في Azure AD",
          "اطلب من المسؤول منح صلاحية Files.Read",
        ] : undefined,
      });

      const spCheck = tenantData.checks?.sharePoint;
      items.push({
        id: "sharepoint",
        label: "الوصول إلى SharePoint",
        icon: FileSpreadsheet,
        status: spCheck?.status || "not_checked",
        message: spCheck?.message || "لم يتم الفحص",
        remediation: spCheck?.status !== "success" ? [
          "تأكد من أن لديك صلاحية الوصول لمواقع SharePoint",
          "اطلب من المسؤول منح صلاحية Sites.Read.All",
        ] : undefined,
      });
    } catch {
      items.push({
        id: "onedrive",
        label: "الوصول إلى OneDrive",
        icon: HardDrive,
        status: "error",
        message: "فشل فحص OneDrive",
      });
    }

    items.push({
      id: "forms_data",
      label: "الوصول لبيانات Forms",
      icon: FileSpreadsheet,
      status: "info",
      message: "Microsoft Forms لا توفر API مباشر. استخدم ملف Excel المرتبط أو ارفع نسخة.",
      remediation: [
        "افتح النموذج في Microsoft Forms",
        "اضغط علامة 'الاستجابات'",
        "اضغط 'فتح في Excel' لإنشاء ملف Excel مرتبط في OneDrive",
        "ارجع هنا واستخدم مسار OneDrive لاختيار الملف",
      ],
    });

    items.push({
      id: "workbook_sync",
      label: "مزامنة ملف Excel",
      icon: RefreshCw,
      status: "info",
      message: "اختر ملف Excel المرتبط من OneDrive أو SharePoint للمزامنة",
    });

    items.push({
      id: "identity_mapping",
      label: "هوية الطلاب",
      icon: Users,
      status: "info",
      message: "إذا كان النموذج مجهول الهوية، ستحتاج لربط الاستجابات بالطلاب يدوياً",
      remediation: [
        "تأكد من تفعيل 'تسجيل الاسم' في إعدادات النموذج",
        "أو أضف حقل اسم الطالب والصف في النموذج",
        "استخدم أداة المطابقة اليدوية إذا لزم الأمر",
      ],
    });

    items.push({
      id: "excel_upload",
      label: "رفع Excel يدوياً",
      icon: Upload,
      status: "success",
      message: "يمكنك دائماً رفع نسخة Excel من الاستجابات مباشرة",
    });

    setDiagnostics(items);
    setLoading(false);
  };

  useEffect(() => {
    if (authenticated) {
      runDiagnostics();
    }
  }, [authenticated]);

  const statusIcon = (status: string) => {
    switch (status) {
      case "success": return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
      case "warning": return <AlertTriangle className="w-5 h-5 text-amber-600" />;
      case "error": return <XCircle className="w-5 h-5 text-red-600" />;
      case "info": return <Info className="w-5 h-5 text-blue-600" />;
      default: return <Info className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const statusBg = (status: string) => {
    switch (status) {
      case "success": return "bg-emerald-50 border-emerald-200";
      case "warning": return "bg-amber-50 border-amber-200";
      case "error": return "bg-red-50 border-red-200";
      case "info": return "bg-blue-50 border-blue-200";
      default: return "bg-muted border-border";
    }
  };

  if (!authenticated) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">تشخيص الصلاحيات</h1>
        <Card>
          <CardContent className="p-12 text-center">
            <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium mb-2">يجب تسجيل الدخول أولاً</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">تشخيص الصلاحيات</h1>
          <p className="text-muted-foreground mt-1">فحص شامل لحالة الاتصال والصلاحيات</p>
        </div>
        <Button onClick={runDiagnostics} disabled={loading} variant="outline" className="gap-2">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          إعادة الفحص
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12 gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <span>جاري فحص الصلاحيات...</span>
        </div>
      ) : (
        <div className="space-y-3">
          {diagnostics.map((item) => (
            <Card key={item.id} className={`border ${statusBg(item.status)}`}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  {statusIcon(item.status)}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <item.icon className="w-4 h-4 text-muted-foreground" />
                      <span className="font-semibold text-sm">{item.label}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{item.message}</p>

                    {item.remediation && item.remediation.length > 0 && (
                      <div className="mt-3 p-3 bg-background/60 rounded-lg">
                        <p className="text-xs font-semibold mb-1.5">خطوات الإصلاح:</p>
                        <ol className="list-decimal pr-5 space-y-1 text-xs text-muted-foreground">
                          {item.remediation.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">ملخص المسارات المدعومة</CardTitle>
          <CardDescription>المسارات الرسمية للوصول لبيانات Microsoft Forms</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-right p-2 font-semibold">المسار</th>
                  <th className="text-right p-2 font-semibold">الوصف</th>
                  <th className="text-right p-2 font-semibold">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { name: "OneDrive Workbook", desc: "ملف Excel المرتبط من OneDrive", status: "متاح" },
                  { name: "SharePoint Workbook", desc: "ملف Excel من موقع SharePoint", status: "متاح" },
                  { name: "Group Forms", desc: "نماذج المجموعات المشتركة", status: "متاح" },
                  { name: "Collaborator Access", desc: "نماذج تم مشاركتها معك", status: "متاح" },
                  { name: "Excel Upload", desc: "رفع نسخة Excel يدوياً", status: "متاح دائماً" },
                  { name: "Power Automate", desc: "مزامنة تلقائية عبر Flow", status: "يحتاج إعداد" },
                  { name: "Forms Link", desc: "التحقق من رابط النموذج", status: "للتوجيه فقط" },
                ].map((row) => (
                  <tr key={row.name} className="border-b hover:bg-muted/20">
                    <td className="p-2 font-medium">{row.name}</td>
                    <td className="p-2 text-muted-foreground">{row.desc}</td>
                    <td className="p-2">
                      <Badge variant="outline" className="text-xs">{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
