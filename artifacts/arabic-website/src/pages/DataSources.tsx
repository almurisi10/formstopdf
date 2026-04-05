import { useState } from "react";
import { useLocation } from "wouter";
import { useAuthContext } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  HardDrive,
  Globe,
  Upload,
  Users,
  Handshake,
  RefreshCw,
  Link2,
  FolderOpen,
  ArrowLeft,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  ChevronLeft,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL || "/";
const apiBase = `${BASE}api`;

interface FileItem {
  id: string;
  name: string;
  size: number;
  lastModified: string;
  webUrl: string;
  isFolder: boolean;
  isExcel: boolean;
  driveId?: string;
  parentPath?: string;
}

const accessPaths = [
  {
    id: "onedrive",
    icon: HardDrive,
    title: "ملف Excel من OneDrive",
    subtitle: "المسار الموصى به",
    description: "اختر ملف Excel المرتبط بالنموذج من OneDrive الخاص بك",
    recommended: true,
  },
  {
    id: "sharepoint",
    icon: Globe,
    title: "ملف من SharePoint",
    subtitle: "مواقع المدرسة",
    description: "اختر ملف Excel من موقع SharePoint المدرسي",
    recommended: false,
  },
  {
    id: "group",
    icon: Users,
    title: "نماذج المجموعة",
    subtitle: "النماذج المشتركة",
    description: "الوصول إلى نماذج Forms المشتركة بين فريق المدرسة",
    recommended: false,
  },
  {
    id: "collaborator",
    icon: Handshake,
    title: "المتعاونون",
    subtitle: "صلاحية مشتركة",
    description: "الوصول لنماذج تم مشاركتها معك للتعاون",
    recommended: false,
  },
  {
    id: "upload",
    icon: Upload,
    title: "رفع ملف Excel",
    subtitle: "نسخة محلية",
    description: "رفع نسخة Excel من الاستجابات مباشرة",
    recommended: false,
  },
  {
    id: "power-automate",
    icon: RefreshCw,
    title: "Power Automate",
    subtitle: "مزامنة تلقائية",
    description: "استقبال الاستجابات تلقائياً عبر Power Automate",
    recommended: false,
  },
  {
    id: "link",
    icon: Link2,
    title: "رابط النموذج",
    subtitle: "استيراد مباشر",
    description: "الصق رابط Microsoft Forms لاستيراد الاستجابات مباشرة وتحليلها",
    recommended: true,
  },
];

export default function DataSources() {
  const { authenticated } = useAuthContext();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [currentPath, setCurrentPath] = useState("/");
  const [formLink, setFormLink] = useState("");
  const [linkValidation, setLinkValidation] = useState<any>(null);

  const loadOneDriveFiles = async (path = "/", search = "") => {
    setFilesLoading(true);
    try {
      const params = new URLSearchParams();
      if (path !== "/") params.set("path", path);
      if (search) params.set("search", search);

      const res = await fetch(`${apiBase}/graph/files?${params}`, { credentials: "include" });
      const data = await res.json();
      if (data.files) setFiles(data.files);
    } catch {
      toast({ title: "خطأ", description: "فشل تحميل الملفات", variant: "destructive" });
    }
    setFilesLoading(false);
  };

  const loadSharePointSites = async () => {
    setFilesLoading(true);
    try {
      const res = await fetch(`${apiBase}/graph/sharepoint-sites`, { credentials: "include" });
      const data = await res.json();
      setFiles((data.sites || []).map((s: any) => ({
        id: s.id,
        name: s.name,
        size: 0,
        lastModified: "",
        webUrl: s.webUrl,
        isFolder: true,
        isExcel: false,
        description: s.description,
      })));
    } catch {
      toast({ title: "خطأ", description: "فشل تحميل مواقع SharePoint", variant: "destructive" });
    }
    setFilesLoading(false);
  };

  const handlePathSelect = (pathId: string) => {
    setSelectedPath(pathId);
    setFiles([]);

    if (pathId === "onedrive") {
      loadOneDriveFiles();
    } else if (pathId === "sharepoint") {
      loadSharePointSites();
    } else if (pathId === "upload") {
      navigate("/import");
    }
  };

  const handleFileClick = async (file: FileItem) => {
    if (file.isFolder && selectedPath === "onedrive") {
      setCurrentPath(file.name);
      await loadOneDriveFiles(file.name);
      return;
    }

    if (file.isFolder && selectedPath === "sharepoint") {
      setFilesLoading(true);
      try {
        const res = await fetch(`${apiBase}/graph/site-files/${file.id}`, { credentials: "include" });
        const data = await res.json();
        setFiles((data.files || []).map((f: any) => ({ ...f, driveId: data.driveId })));
      } catch {
        toast({ title: "خطأ", description: "فشل تحميل ملفات الموقع", variant: "destructive" });
      }
      setFilesLoading(false);
      return;
    }

    if (file.isExcel) {
      await importFile(file);
    }
  };

  const importFile = async (file: FileItem) => {
    setImporting(true);
    try {
      const res = await fetch(`${apiBase}/graph/import-workbook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          driveId: file.driveId,
          itemId: file.id,
          fileName: file.name,
          webUrl: file.webUrl,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        toast({ title: "تم الاستيراد", description: `تم استيراد ${data.totalRows} سجل من ${file.name}` });
        navigate("/import");
      } else {
        toast({ title: "خطأ", description: data.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "خطأ", description: "فشل استيراد الملف", variant: "destructive" });
    }
    setImporting(false);
  };

  const [formsFiles, setFormsFiles] = useState<any[]>([]);
  const [formsList, setFormsList] = useState<any[]>([]);
  const [formsImporting, setFormsImporting] = useState(false);

  const validateLink = async () => {
    if (!formLink) return;
    const isFormsLink = formLink.includes("forms.office.com") || formLink.includes("forms.microsoft.com");
    const isSharePointLink = formLink.includes("sharepoint.com");
    const isOneDriveLink = formLink.includes("onedrive.com") || formLink.includes("1drv.ms");

    if (isFormsLink) {
      setLinkValidation({
        type: "forms",
        valid: true,
        loading: true,
        message: "تم التعرف على رابط Microsoft Forms",
        recommendation: "جاري الاتصال بـ Microsoft Forms والبحث عن الاستجابات...",
      });
      setFormsFiles([]);
      setFormsList([]);

      try {
        const res = await fetch(`${apiBase}/graph/import-forms-link`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ formsUrl: formLink }),
        });
        const data = await res.json();

        if (data.status === "imported") {
          const methodLabel = data.method === "direct_api" ? "مباشرة من Forms" : "من ملف Excel";
          toast({
            title: "تم الاستيراد بنجاح",
            description: `تم استيراد ${data.batch.totalRows} استجابة ${methodLabel}${data.questionsCount ? ` (${data.questionsCount} سؤال)` : ""}`,
          });
          navigate("/import");
          return;
        }

        if (data.status === "select_form") {
          setFormsList(data.forms);
          setLinkValidation({
            type: "forms",
            valid: true,
            loading: false,
            message: "تم العثور على نماذجك",
            recommendation: data.message,
          });
          return;
        }

        if (data.status === "multiple_files") {
          setFormsFiles(data.files);
          setLinkValidation({
            type: "forms",
            valid: true,
            loading: false,
            message: "تم العثور على ملفات الاستجابات",
            recommendation: data.message,
          });
          return;
        }

        if (data.status === "no_responses" || data.status === "no_files") {
          const errorDetails = data.errors?.length ? `\n\nتفاصيل تقنية:\n${data.errors.join("\n")}` : "";
          setLinkValidation({
            type: "forms",
            valid: true,
            loading: false,
            message: "لم يتم العثور على استجابات",
            recommendation: (data.suggestion || data.message || "تأكد أنك منشئ النموذج وأن هناك استجابات مسجلة"),
            errorDetails: data.errors || [],
          });
          return;
        }

        if (data.error) {
          setLinkValidation({
            type: "forms",
            valid: false,
            loading: false,
            message: "خطأ",
            recommendation: data.error,
            alternatives: ["onedrive", "upload"],
          });
        }
      } catch {
        setLinkValidation({
          type: "forms",
          valid: false,
          loading: false,
          message: "فشل الاتصال",
          recommendation: "تعذر الاتصال بالخادم. تأكد من تسجيل الدخول وحاول مرة أخرى.",
          alternatives: ["onedrive", "upload"],
        });
      }
    } else if (isSharePointLink) {
      setLinkValidation({
        type: "sharepoint",
        valid: true,
        message: "تم التعرف على رابط SharePoint",
        recommendation: "يمكنك استخدام مسار SharePoint للوصول للملف",
        alternatives: ["sharepoint"],
      });
    } else if (isOneDriveLink) {
      setLinkValidation({
        type: "onedrive",
        valid: true,
        message: "تم التعرف على رابط OneDrive",
        recommendation: "يمكنك استخدام مسار OneDrive للوصول للملف",
        alternatives: ["onedrive"],
      });
    } else {
      setLinkValidation({
        type: "unknown",
        valid: false,
        message: "رابط غير معروف",
        recommendation: "يرجى استخدام رابط Microsoft Forms أو OneDrive أو SharePoint",
        alternatives: ["upload"],
      });
    }
  };

  const importFormsById = async (form: any) => {
    setFormsImporting(true);
    try {
      const res = await fetch(`${apiBase}/graph/import-forms-by-id`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          formId: form.id,
          formTitle: form.title,
          formsUrl: formLink,
          source: form.source || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.status === "imported") {
        toast({ title: "تم الاستيراد", description: `تم استيراد ${data.batch.totalRows} استجابة مباشرة من "${form.title}"` });
        navigate("/import");
      } else if (data.status === "no_responses") {
        toast({ title: "لا توجد استجابات", description: data.message, variant: "destructive" });
      } else {
        toast({ title: "خطأ", description: data.error || "فشل الاستيراد", variant: "destructive" });
      }
    } catch {
      toast({ title: "خطأ", description: "فشل استيراد الاستجابات", variant: "destructive" });
    }
    setFormsImporting(false);
  };

  const importFormsFile = async (file: any) => {
    setFormsImporting(true);
    try {
      const res = await fetch(`${apiBase}/graph/import-forms-file`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          fileId: file.id,
          fileName: file.name,
          formName: file.formName,
          webUrl: file.webUrl,
          formsUrl: formLink,
        }),
      });
      const data = await res.json();
      if (res.ok && data.status === "imported") {
        toast({ title: "تم الاستيراد", description: `تم استيراد ${data.batch.totalRows} استجابة بنجاح` });
        navigate("/import");
      } else {
        toast({ title: "خطأ", description: data.error || "فشل الاستيراد", variant: "destructive" });
      }
    } catch {
      toast({ title: "خطأ", description: "فشل استيراد الملف", variant: "destructive" });
    }
    setFormsImporting(false);
  };

  if (!authenticated) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">مصادر البيانات</h1>
        <Card>
          <CardContent className="p-12 text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium mb-2">يجب تسجيل الدخول أولاً</p>
            <p className="text-muted-foreground mb-4">سجّل دخولك بحساب Microsoft للوصول لمصادر البيانات</p>
            <Button onClick={() => navigate("/login")}>تسجيل الدخول</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">مصادر البيانات</h1>
        <p className="text-muted-foreground mt-1">اختر مصدر البيانات لاستيراد استجابات الطلاب</p>
      </div>

      {!selectedPath ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accessPaths.map((path) => (
            <Card
              key={path.id}
              className="cursor-pointer hover:shadow-lg hover:border-primary/30 transition-all duration-200 relative overflow-hidden"
              onClick={() => handlePathSelect(path.id)}
            >
              {path.recommended && (
                <div className="absolute top-3 left-3">
                  <Badge className="bg-secondary text-secondary-foreground text-xs">الموصى به</Badge>
                </div>
              )}
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-primary/10">
                    <path.icon className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-foreground">{path.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{path.subtitle}</p>
                    <p className="text-sm text-muted-foreground mt-2">{path.description}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : selectedPath === "link" ? (
        <div className="space-y-4">
          <Button variant="ghost" onClick={() => { setSelectedPath(null); setLinkValidation(null); }} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            العودة لاختيار المسار
          </Button>

          <Card>
            <CardHeader>
              <CardTitle>التحقق من الرابط</CardTitle>
              <CardDescription>الصق رابط Microsoft Forms أو OneDrive أو SharePoint</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-3">
                <Input
                  value={formLink}
                  onChange={(e) => setFormLink(e.target.value)}
                  placeholder="https://forms.office.com/..."
                  className="flex-1"
                  dir="ltr"
                />
                <Button onClick={validateLink} disabled={!formLink}>تحقق</Button>
              </div>

              {linkValidation && (
                <div className={`p-4 rounded-lg border ${linkValidation.valid ? "bg-blue-50 border-blue-200" : "bg-amber-50 border-amber-200"}`}>
                  <div className="flex items-center gap-2 mb-2">
                    {linkValidation.loading ? (
                      <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                    ) : linkValidation.valid ? (
                      <CheckCircle2 className="w-5 h-5 text-blue-600" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-amber-600" />
                    )}
                    <span className="font-semibold">{linkValidation.message}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{linkValidation.recommendation}</p>

                  {linkValidation.errorDetails?.length > 0 && (
                    <details className="mb-3">
                      <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">عرض التفاصيل التقنية</summary>
                      <div className="mt-2 p-2 bg-muted rounded text-xs font-mono" dir="ltr">
                        {linkValidation.errorDetails.map((err: string, i: number) => (
                          <div key={i} className="mb-1 break-all">{err}</div>
                        ))}
                      </div>
                    </details>
                  )}

                  {formsList.length > 0 && (
                    <div className="space-y-2 mb-3">
                      <p className="text-xs font-semibold text-primary mb-1">نماذجك في Microsoft Forms:</p>
                      {formsList.map((form: any) => (
                        <div
                          key={form.id}
                          className="flex items-center justify-between p-3 bg-white rounded-lg border cursor-pointer hover:border-primary/40 transition-colors"
                          onClick={() => !formsImporting && importFormsById(form)}
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-primary/10">
                              <Link2 className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <p className="font-medium text-sm">{form.title}</p>
                              <p className="text-xs text-muted-foreground">
                                {form.description && `${form.description.slice(0, 60)} • `}
                                {form.responseCount !== undefined && `${form.responseCount} استجابة • `}
                                {form.lastModifiedDateTime && new Date(form.lastModifiedDateTime).toLocaleDateString("ar-SA")}
                              </p>
                            </div>
                          </div>
                          {formsImporting ? (
                            <Loader2 className="w-4 h-4 animate-spin text-primary" />
                          ) : (
                            <Badge className="bg-primary/10 text-primary hover:bg-primary/20">استيراد مباشر</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {formsFiles.length > 0 && (
                    <div className="space-y-2 mb-3">
                      <p className="text-xs font-semibold text-emerald-700 mb-1">ملفات Excel من Forms:</p>
                      {formsFiles.map((file: any) => (
                        <div
                          key={file.id}
                          className="flex items-center justify-between p-3 bg-white rounded-lg border cursor-pointer hover:border-primary/40 transition-colors"
                          onClick={() => !formsImporting && importFormsFile(file)}
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-emerald-50">
                              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                            </div>
                            <div>
                              <p className="font-medium text-sm">{file.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {file.parentFolder && `📁 ${file.parentFolder}`}
                                {file.lastModified && ` • ${new Date(file.lastModified).toLocaleDateString("ar-SA")}`}
                              </p>
                            </div>
                          </div>
                          {formsImporting ? (
                            <Loader2 className="w-4 h-4 animate-spin text-primary" />
                          ) : (
                            <Badge variant="outline" className="text-emerald-600 border-emerald-200">استيراد Excel</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {linkValidation.alternatives && (
                    <div className="flex gap-2 flex-wrap">
                      {linkValidation.alternatives.map((alt: string) => {
                        const pathInfo = accessPaths.find((p) => p.id === alt);
                        return pathInfo ? (
                          <Button
                            key={alt}
                            variant="outline"
                            size="sm"
                            onClick={() => handlePathSelect(alt)}
                            className="gap-2"
                          >
                            <pathInfo.icon className="w-4 h-4" />
                            {pathInfo.title}
                          </Button>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : selectedPath === "power-automate" ? (
        <div className="space-y-4">
          <Button variant="ghost" onClick={() => setSelectedPath(null)} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            العودة لاختيار المسار
          </Button>

          <Card>
            <CardHeader>
              <CardTitle>Power Automate</CardTitle>
              <CardDescription>إعداد المزامنة التلقائية عبر Power Automate</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
                <h4 className="font-semibold mb-2">خطوات الإعداد:</h4>
                <ol className="list-decimal pr-5 space-y-2 text-sm">
                  <li>افتح Power Automate من حسابك المؤسسي</li>
                  <li>أنشئ Flow جديد يُفعّل عند تقديم استجابة جديدة في Forms</li>
                  <li>أضف إجراء HTTP POST لإرسال البيانات إلى هذا النظام</li>
                  <li>استخدم عنوان الـ webhook التالي</li>
                </ol>
              </div>
              <div className="p-3 bg-muted rounded-lg" dir="ltr">
                <code className="text-sm break-all">
                  {window.location.origin}{import.meta.env.BASE_URL}api/webhook/power-automate
                </code>
              </div>
              <a
                href="https://make.powerautomate.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" className="gap-2">
                  <RefreshCw className="w-4 h-4" />
                  فتح Power Automate
                </Button>
              </a>
            </CardContent>
          </Card>
        </div>
      ) : selectedPath === "group" || selectedPath === "collaborator" ? (
        <div className="space-y-4">
          <Button variant="ghost" onClick={() => setSelectedPath(null)} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            العودة لاختيار المسار
          </Button>

          <Card>
            <CardHeader>
              <CardTitle>{selectedPath === "group" ? "نماذج المجموعة" : "النماذج المشتركة"}</CardTitle>
              <CardDescription>
                {selectedPath === "group"
                  ? "اختر نموذجاً مشتركاً من مجموعات Microsoft 365"
                  : "الوصول لنماذج تم مشاركتها معك"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 text-sm">
                <p className="mb-2">للوصول لبيانات النماذج المشتركة:</p>
                <ol className="list-decimal pr-5 space-y-1">
                  <li>تأكد أن النموذج تم إنشاؤه كنموذج مجموعة أو تم مشاركته معك</li>
                  <li>افتح النموذج في Microsoft Forms وانتقل لعلامة "الاستجابات"</li>
                  <li>اضغط "فتح في Excel" لإنشاء ملف Excel مرتبط في SharePoint</li>
                  <li>ارجع هنا واستخدم مسار SharePoint أو OneDrive لاختيار الملف</li>
                </ol>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => handlePathSelect("sharepoint")} className="gap-2">
                  <Globe className="w-4 h-4" />
                  فتح SharePoint
                </Button>
                <Button variant="outline" onClick={() => handlePathSelect("onedrive")} className="gap-2">
                  <HardDrive className="w-4 h-4" />
                  فتح OneDrive
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={() => { setSelectedPath(null); setFiles([]); setCurrentPath("/"); }} className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              العودة لاختيار المسار
            </Button>
            <div className="flex items-center gap-2">
              <div className="relative w-64">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadOneDriveFiles("/", searchQuery)}
                  placeholder="بحث عن ملف Excel..."
                  className="pr-10"
                />
              </div>
              {selectedPath === "onedrive" && currentPath !== "/" && (
                <Button variant="outline" size="sm" onClick={() => { setCurrentPath("/"); loadOneDriveFiles("/"); }} className="gap-1">
                  <ChevronLeft className="w-3 h-3" />
                  الجذر
                </Button>
              )}
            </div>
          </div>

          {importing && (
            <div className="flex items-center justify-center p-8 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <span className="text-lg">جاري استيراد الملف...</span>
            </div>
          )}

          {filesLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : files.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <FolderOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
                <p className="font-medium text-muted-foreground">لا توجد ملفات</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {files.map((file) => (
                <Card
                  key={file.id}
                  className={`cursor-pointer hover:shadow-md transition-all ${file.isExcel ? "border-primary/20 hover:border-primary/40" : ""}`}
                  onClick={() => handleFileClick(file)}
                >
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${file.isExcel ? "bg-emerald-50" : file.isFolder ? "bg-amber-50" : "bg-muted"}`}>
                        {file.isFolder ? (
                          <FolderOpen className="w-5 h-5 text-amber-600" />
                        ) : file.isExcel ? (
                          <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <FileSpreadsheet className="w-5 h-5 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{file.name}</p>
                        {file.lastModified && (
                          <p className="text-xs text-muted-foreground">
                            آخر تعديل: {new Date(file.lastModified).toLocaleDateString("ar-SA")}
                          </p>
                        )}
                      </div>
                    </div>
                    {file.isExcel && (
                      <Badge variant="outline" className="text-emerald-600 border-emerald-200">
                        Excel
                      </Badge>
                    )}
                    {file.isFolder && (
                      <ChevronLeft className="w-4 h-4 text-muted-foreground" />
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
