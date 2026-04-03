import React, { useState } from "react";
import { 
  useGetReportTemplate, 
  useUpdateReportTemplate, 
  getGetReportTemplateQueryKey 
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save } from "lucide-react";

const templateSchema = z.object({
  schoolName: z.string().optional(),
  directorName: z.string().optional(),
  teacherName: z.string().optional(),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  academicYear: z.string().optional(),
  semester: z.string().optional(),
  subject: z.string().optional(),
  stage: z.string().optional(),
  primaryColor: z.string(),
  testScore: z.coerce.number().min(1),
  showAnalysis: z.boolean(),
  educationAdmin: z.string().optional(),
  region: z.string().optional(),
  footer: z.string().optional(),
  confidentialityNote: z.string().optional(),
});

export default function Settings() {
  const { data: template, isLoading } = useGetReportTemplate();
  const updateTemplate = useUpdateReportTemplate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof templateSchema>>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      schoolName: "",
      directorName: "",
      teacherName: "",
      title: "",
      subtitle: "",
      academicYear: "",
      semester: "",
      subject: "",
      stage: "",
      primaryColor: "#0d4f4f",
      testScore: 10,
      showAnalysis: true,
      educationAdmin: "",
      region: "",
      footer: "",
      confidentialityNote: "",
    },
  });

  React.useEffect(() => {
    if (template) {
      form.reset({
        schoolName: template.schoolName || "",
        directorName: template.directorName || "",
        teacherName: template.teacherName || "",
        title: template.title || "",
        subtitle: template.subtitle || "",
        academicYear: template.academicYear || "",
        semester: template.semester || "",
        subject: template.subject || "",
        stage: template.stage || "",
        primaryColor: template.primaryColor || "#0d4f4f",
        testScore: template.testScore || 10,
        showAnalysis: template.showAnalysis ?? true,
        educationAdmin: template.educationAdmin || "",
        region: template.region || "",
        footer: template.footer || "",
        confidentialityNote: template.confidentialityNote || "",
      });
    }
  }, [template, form]);

  const onSubmit = (values: z.infer<typeof templateSchema>) => {
    updateTemplate.mutate(
      { data: values },
      {
        onSuccess: () => {
          toast({ title: "تم حفظ الإعدادات بنجاح" });
          queryClient.invalidateQueries({ queryKey: getGetReportTemplateQueryKey() });
        },
        onError: () => {
          toast({ title: "خطأ", description: "فشل حفظ الإعدادات", variant: "destructive" });
        }
      }
    );
  };

  if (isLoading) return <div className="flex justify-center p-12"><Loader2 className="w-8 h-8 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">الإعدادات</h1>
        <p className="text-muted-foreground mt-1">تخصيص قوالب التقارير وبيانات المدرسة</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>البيانات الأساسية</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="educationAdmin"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>الإدارة العامة للتعليم</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="schoolName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>اسم المدرسة</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="academicYear"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>العام الدراسي</FormLabel>
                        <FormControl><Input {...field} placeholder="مثال: ١٤٤٥ هـ" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="semester"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>الفصل الدراسي</FormLabel>
                        <FormControl><Input {...field} placeholder="مثال: الفصل الأول" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="directorName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>مدير المدرسة</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="teacherName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>معلم المادة</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>تخصيص التقرير</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>عنوان التقرير</FormLabel>
                      <FormControl><Input {...field} placeholder="تحليل نتائج الاختبار القبلي والبعدي" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="subject"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>المادة الافتراضية</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="testScore"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>الدرجة الكلية للاختبار</FormLabel>
                        <FormControl><Input type="number" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="primaryColor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>اللون الرئيسي للتقرير</FormLabel>
                      <div className="flex gap-2 items-center">
                        <FormControl>
                          <Input type="color" className="w-16 p-1 h-10" {...field} />
                        </FormControl>
                        <Input value={field.value} onChange={field.onChange} className="flex-1" dir="ltr" />
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="showAnalysis"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">عرض التحليل الإحصائي</FormLabel>
                        <FormDescription>عرض الرسوم البيانية والمقاييس المتقدمة</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="lg" className="gap-2" disabled={updateTemplate.isPending}>
              {updateTemplate.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              حفظ التعديلات
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}

function FormDescription({ children }: { children: React.ReactNode }) {
  return <p className="text-[0.8rem] text-muted-foreground">{children}</p>;
}
