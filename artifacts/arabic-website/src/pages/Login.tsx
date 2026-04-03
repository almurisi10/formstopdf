import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuthContext } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, School, Shield, FileSpreadsheet, BarChart3, AlertCircle } from "lucide-react";

export default function Login() {
  const { authenticated, loading, login } = useAuthContext();
  const [, navigate] = useLocation();
  const [authStatus, setAuthStatus] = useState<any>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authenticated && !loading) {
      navigate("/");
    }
  }, [authenticated, loading, navigate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errParam = params.get("error");
    if (errParam) {
      setError(decodeURIComponent(errParam));
    }
  }, []);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}api/auth/status`)
      .then((r) => r.json())
      .then(setAuthStatus)
      .catch(() => {});
  }, []);

  const handleLogin = async () => {
    setLoginLoading(true);
    setError(null);
    try {
      await login();
    } catch {
      setError("فشل الاتصال بخدمة Microsoft");
      setLoginLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background" dir="rtl">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[hsl(180,72%,12%)] to-[hsl(180,72%,22%)] p-4" dir="rtl">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-secondary/20 mb-4">
            <School className="w-10 h-10 text-secondary" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">نظام تحليل النتائج</h1>
          <p className="text-white/70">نظام تحليل استجابات الطلاب من Microsoft Forms</p>
        </div>

        <Card className="border-0 shadow-2xl">
          <CardContent className="p-8">
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-bold text-foreground mb-2">تسجيل الدخول</h2>
                <p className="text-muted-foreground text-sm">
                  سجّل دخولك بحساب Microsoft المدرسي للوصول إلى بيانات النماذج
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              {authStatus && !authStatus.configured && (
                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-amber-800">
                    <AlertCircle className="w-4 h-4" />
                    إعداد مطلوب
                  </div>
                  <p className="text-amber-700">
                    يجب إعداد تسجيل تطبيق Azure AD أولاً. تحتاج إلى:
                  </p>
                  <ul className="list-disc pr-5 text-amber-700 space-y-1">
                    <li>AZURE_CLIENT_ID</li>
                    <li>AZURE_CLIENT_SECRET</li>
                    <li>AZURE_TENANT_ID (اختياري)</li>
                  </ul>
                  <a
                    href="https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationsListBlade"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-amber-800 underline mt-1"
                  >
                    فتح Azure Portal لتسجيل التطبيق
                  </a>
                </div>
              )}

              <Button
                onClick={handleLogin}
                disabled={loginLoading || (authStatus && !authStatus.configured)}
                className="w-full h-12 text-base gap-3"
                size="lg"
              >
                {loginLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <svg viewBox="0 0 23 23" className="w-5 h-5" fill="currentColor">
                    <path d="M0 0h11v11H0z" />
                    <path d="M12 0h11v11H12z" />
                    <path d="M0 12h11v11H0z" />
                    <path d="M12 12h11v11H12z" />
                  </svg>
                )}
                تسجيل الدخول بحساب Microsoft
              </Button>

              <div className="pt-4 border-t">
                <h3 className="text-sm font-semibold text-foreground mb-3">مميزات النظام</h3>
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <Shield className="w-4 h-4 text-primary shrink-0" />
                    <span>تسجيل دخول آمن عبر Microsoft Entra ID</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <FileSpreadsheet className="w-4 h-4 text-primary shrink-0" />
                    <span>استيراد مباشر من OneDrive و SharePoint</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <BarChart3 className="w-4 h-4 text-primary shrink-0" />
                    <span>تحليل وتقارير PDF احترافية</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-white/40 text-xs mt-6">
          يتطلب حساب عمل أو مدرسة (Microsoft 365)
        </p>
      </div>
    </div>
  );
}
