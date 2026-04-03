import { Link } from "wouter";
import {
  useGetDashboardStats,
  useGetRecentBatches,
  useGetDashboardWarnings,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  FileSpreadsheet,
  School,
  BarChart3,
  Upload,
  AlertTriangle,
  Info,
  Clock,
  CheckCircle2,
  ArrowLeft,
  TrendingUp,
} from "lucide-react";

export default function Home() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: recentBatches, isLoading: batchesLoading } = useGetRecentBatches();
  const { data: warnings, isLoading: warningsLoading } = useGetDashboardWarnings();

  const statCards = [
    {
      label: "عدد الطلاب",
      value: stats?.totalStudents ?? 0,
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "الاستجابات",
      value: stats?.totalResponses ?? 0,
      icon: FileSpreadsheet,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: "الفصول",
      value: stats?.totalClassrooms ?? 0,
      icon: School,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: "الدفعات المستوردة",
      value: stats?.totalBatches ?? 0,
      icon: BarChart3,
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      label: "نسبة الاكتمال",
      value: `${stats?.completionRate ?? 0}%`,
      icon: TrendingUp,
      color: "text-teal-600",
      bg: "bg-teal-50",
    },
  ];

  const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    parsed: { label: "تم التحليل", variant: "outline" },
    mapped: { label: "تم التعيين", variant: "secondary" },
    processed: { label: "تمت المعالجة", variant: "default" },
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">لوحة التحكم</h1>
          <p className="text-muted-foreground mt-1">
            نظرة عامة على بيانات الطلاب والتحليلات
          </p>
        </div>
        <Link href="/import">
          <Button className="gap-2">
            <Upload className="w-4 h-4" />
            استيراد بيانات جديدة
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {statsLoading
          ? Array.from({ length: 5 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-5">
                  <Skeleton className="h-4 w-20 mb-3" />
                  <Skeleton className="h-8 w-16" />
                </CardContent>
              </Card>
            ))
          : statCards.map((card) => (
              <Card key={card.label} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm text-muted-foreground font-medium">
                      {card.label}
                    </span>
                    <div className={`p-2 rounded-lg ${card.bg}`}>
                      <card.icon className={`w-4 h-4 ${card.color}`} />
                    </div>
                  </div>
                  <p className="text-2xl font-bold text-foreground">{card.value}</p>
                </CardContent>
              </Card>
            ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <CardTitle className="text-lg font-semibold">
                آخر الدفعات المستوردة
              </CardTitle>
              <Link href="/import">
                <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground">
                  عرض الكل
                  <ArrowLeft className="w-3 h-3" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {batchesLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : !recentBatches || recentBatches.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <FileSpreadsheet className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">لا توجد دفعات مستوردة بعد</p>
                  <p className="text-sm mt-1">ابدأ باستيراد ملف Excel</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentBatches.map((batch) => {
                    const status = statusMap[batch.status] || {
                      label: batch.status,
                      variant: "outline" as const,
                    };
                    return (
                      <div
                        key={batch.id}
                        className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-muted">
                            <FileSpreadsheet className="w-5 h-5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="font-medium text-sm">{batch.filename}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                              <Clock className="w-3 h-3" />
                              {new Date(batch.createdAt).toLocaleDateString("ar-SA")}
                              <span className="mx-1">-</span>
                              {batch.totalRows} سجل
                            </div>
                          </div>
                        </div>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg font-semibold">
                تنبيهات النظام
              </CardTitle>
            </CardHeader>
            <CardContent>
              {warningsLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : !warnings || warnings.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-emerald-500 opacity-60" />
                  <p className="text-sm font-medium">لا توجد تنبيهات</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {warnings.map((warning) => (
                    <div
                      key={warning.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border ${
                        warning.severity === "warning"
                          ? "bg-amber-50 border-amber-200"
                          : "bg-blue-50 border-blue-200"
                      }`}
                    >
                      {warning.severity === "warning" ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                      ) : (
                        <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                      )}
                      <p className="text-sm">{warning.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardContent className="p-5">
              <h3 className="font-semibold mb-4">إجراءات سريعة</h3>
              <div className="space-y-2">
                <Link href="/import">
                  <Button variant="outline" className="w-full justify-start gap-2">
                    <Upload className="w-4 h-4" />
                    استيراد ملف Excel
                  </Button>
                </Link>
                <Link href="/classrooms">
                  <Button variant="outline" className="w-full justify-start gap-2">
                    <School className="w-4 h-4" />
                    عرض الفصول
                  </Button>
                </Link>
                <Link href="/export">
                  <Button variant="outline" className="w-full justify-start gap-2">
                    <BarChart3 className="w-4 h-4" />
                    تصدير التقارير
                  </Button>
                </Link>
                <Link href="/settings">
                  <Button variant="outline" className="w-full justify-start gap-2">
                    <FileSpreadsheet className="w-4 h-4" />
                    إعدادات القالب
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
