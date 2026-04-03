import React, { useState } from "react";
import { useLocation } from "wouter";
import { 
  useListBatches, 
  useGetBatch, 
  useSaveBatchMapping, 
  useProcessBatch,
  getGetBatchQueryKey,
  getListBatchesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Upload, ArrowRight, ArrowLeft, FileSpreadsheet, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const steps = [
  { id: 1, name: "رفع الملف" },
  { id: 2, name: "تعيين الحقول" },
  { id: 3, name: "معالجة البيانات" }
];

export default function Import() {
  const [currentStep, setCurrentStep] = useState(1);
  const [batchId, setBatchId] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">استيراد البيانات</h1>
        <p className="text-muted-foreground mt-1">استيراد بيانات الطلاب من ملفات Excel الخاصة بنماذج Microsoft Forms</p>
      </div>

      <div className="mb-8">
        <div className="flex items-center justify-between relative">
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-muted -z-10 rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
            />
          </div>
          {steps.map((step) => (
            <div key={step.id} className="flex flex-col items-center gap-2 bg-background p-2">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg border-2 transition-colors ${
                currentStep > step.id 
                  ? "bg-primary border-primary text-primary-foreground" 
                  : currentStep === step.id 
                    ? "bg-background border-primary text-primary" 
                    : "bg-background border-muted text-muted-foreground"
              }`}>
                {currentStep > step.id ? <CheckCircle2 className="w-6 h-6" /> : step.id}
              </div>
              <span className={`text-sm font-medium ${currentStep >= step.id ? "text-foreground" : "text-muted-foreground"}`}>
                {step.name}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="min-h-[400px]">
        {currentStep === 1 && <UploadStep onNext={(id) => { setBatchId(id); setCurrentStep(2); }} />}
        {currentStep === 2 && batchId && <MappingStep batchId={batchId} onNext={() => setCurrentStep(3)} onBack={() => setCurrentStep(1)} />}
        {currentStep === 3 && batchId && <ProcessingStep batchId={batchId} onComplete={() => setCurrentStep(1)} />}
      </div>
    </div>
  );
}

function UploadStep({ onNext }: { onNext: (batchId: number) => void }) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const { toast } = useToast();

  const handleUpload = async (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast({
        title: "خطأ في نوع الملف",
        description: "يرجى رفع ملف Excel (.xlsx أو .xls)",
        variant: "destructive"
      });
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);
    
    const formData = new FormData();
    formData.append("file", file);

    try {
      // Fake progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch(`${import.meta.env.BASE_URL}api/upload`, {
        method: "POST",
        body: formData,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!response.ok) {
        throw new Error("فشل رفع الملف");
      }

      const data = await response.json();
      
      setTimeout(() => {
        toast({
          title: "تم رفع الملف بنجاح",
          description: "جاري الانتقال للخطوة التالية",
        });
        onNext(data.id);
      }, 500);

    } catch (error) {
      toast({
        title: "حدث خطأ",
        description: "فشل رفع الملف، يرجى المحاولة مرة أخرى",
        variant: "destructive"
      });
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUpload(e.dataTransfer.files[0]);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>رفع ملف Excel</CardTitle>
        <CardDescription>قم بسحب وإفلات ملف Excel المُصدّر من نماذج Microsoft، أو اضغط لاختيار ملف</CardDescription>
      </CardHeader>
      <CardContent>
        <div 
          className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${
            isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/50"
          }`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {isUploading ? (
            <div className="flex flex-col items-center max-w-md mx-auto space-y-4">
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
              <p className="font-medium text-lg">جاري رفع الملف...</p>
              <Progress value={uploadProgress} className="h-2 w-full" />
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-primary/10 p-4 rounded-full">
                <FileSpreadsheet className="w-10 h-10 text-primary" />
              </div>
              <div>
                <p className="text-lg font-semibold text-foreground">اسحب الملف هنا أو اضغط للاختيار</p>
                <p className="text-sm text-muted-foreground mt-1">يدعم ملفات .xlsx و .xls فقط</p>
              </div>
              <Input 
                type="file" 
                accept=".xlsx, .xls" 
                className="hidden" 
                id="file-upload" 
                onChange={(e) => e.target.files && handleUpload(e.target.files[0])}
              />
              <Button asChild variant="outline" className="mt-4">
                <label htmlFor="file-upload" className="cursor-pointer">
                  اختر ملفاً
                </label>
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function MappingStep({ batchId, onNext, onBack }: { batchId: number, onNext: () => void, onBack: () => void }) {
  const { data: batch, isLoading } = useGetBatch(batchId, { query: { enabled: !!batchId } });
  const saveMapping = useSaveBatchMapping();
  const { toast } = useToast();
  
  const [mapping, setMapping] = useState<Record<string, string>>({
    studentName: "",
    className: "",
    studentNumber: "",
    email: "",
    testType: "",
    score: "",
    totalScore: "",
    responseDate: "",
    preTestValue: "",
    postTestValue: ""
  });

  // Auto-map if possible based on column names
  React.useEffect(() => {
    if (batch?.columns && batch.columns.length > 0) {
      const initialMapping: Record<string, string> = {};
      const cols = batch.columns;
      
      const findCol = (keywords: string[]) => {
        return cols.find(c => keywords.some(k => c.toLowerCase().includes(k))) || "";
      };

      initialMapping.studentName = findCol(["اسم", "الاسم", "name"]);
      initialMapping.className = findCol(["فصل", "الفصل", "class", "صف"]);
      initialMapping.studentNumber = findCol(["رقم", "أكاديمي", "number", "id"]);
      initialMapping.email = findCol(["بريد", "ايميل", "email"]);
      initialMapping.testType = findCol(["نوع", "الاختبار", "قبلي", "بعدي", "type"]);
      initialMapping.score = findCol(["درجة", "الدرجة", "نتيجة", "score", "points"]);
      initialMapping.totalScore = findCol(["إجمالي", "كلي", "total"]);
      initialMapping.responseDate = findCol(["وقت", "تاريخ", "time", "date"]);

      setMapping(prev => ({ ...prev, ...initialMapping }));
    }
  }, [batch?.columns]);

  const handleSave = () => {
    if (!mapping.studentName || !mapping.className || !mapping.score) {
      toast({
        title: "حقول مطلوبة مفقودة",
        description: "يجب تعيين اسم الطالب، الفصل، والدرجة على الأقل.",
        variant: "destructive"
      });
      return;
    }

    saveMapping.mutate(
      { batchId, data: mapping as any },
      {
        onSuccess: () => {
          toast({ title: "تم حفظ التعيينات بنجاح" });
          onNext();
        },
        onError: () => {
          toast({
            title: "خطأ",
            description: "فشل حفظ تعيينات الحقول",
            variant: "destructive"
          });
        }
      }
    );
  };

  if (isLoading) return <div className="py-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const requiredFields = [
    { id: "studentName", label: "اسم الطالب (مطلوب)" },
    { id: "className", label: "الفصل (مطلوب)" },
    { id: "score", label: "الدرجة (مطلوب)" },
  ];

  const optionalFields = [
    { id: "studentNumber", label: "الرقم الأكاديمي" },
    { id: "email", label: "البريد الإلكتروني" },
    { id: "testType", label: "نوع الاختبار (قبلي/بعدي)" },
    { id: "totalScore", label: "الدرجة الكلية" },
    { id: "responseDate", label: "تاريخ الاستجابة" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>تعيين الحقول</CardTitle>
        <CardDescription>قم بربط حقول النظام بأعمدة ملف Excel</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
          <div className="space-y-6">
            <h3 className="text-lg font-semibold border-b pb-2">الحقول الأساسية</h3>
            <div className="space-y-4">
              {requiredFields.map(field => (
                <div key={field.id} className="grid grid-cols-3 items-center gap-4">
                  <label className="text-sm font-medium col-span-1">{field.label}</label>
                  <Select 
                    value={mapping[field.id] || "unmapped"} 
                    onValueChange={(val) => setMapping(prev => ({ ...prev, [field.id]: val === "unmapped" ? "" : val }))}
                  >
                    <SelectTrigger className="col-span-2">
                      <SelectValue placeholder="اختر عموداً" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unmapped" className="text-muted-foreground">-- غير معين --</SelectItem>
                      {batch?.columns?.map(col => (
                        <SelectItem key={col} value={col}>{col}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <h3 className="text-lg font-semibold border-b pb-2">حقول إضافية</h3>
            <div className="space-y-4">
              {optionalFields.map(field => (
                <div key={field.id} className="grid grid-cols-3 items-center gap-4">
                  <label className="text-sm font-medium col-span-1 text-muted-foreground">{field.label}</label>
                  <Select 
                    value={mapping[field.id] || "unmapped"} 
                    onValueChange={(val) => setMapping(prev => ({ ...prev, [field.id]: val === "unmapped" ? "" : val }))}
                  >
                    <SelectTrigger className="col-span-2">
                      <SelectValue placeholder="اختر عموداً" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unmapped" className="text-muted-foreground">-- غير معين --</SelectItem>
                      {batch?.columns?.map(col => (
                        <SelectItem key={col} value={col}>{col}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-between mt-8 pt-6 border-t">
          <Button variant="outline" onClick={onBack} className="gap-2">
            <ArrowRight className="w-4 h-4" />
            السابق
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={saveMapping.isPending}
            className="gap-2"
          >
            {saveMapping.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            التالي
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ProcessingStep({ batchId, onComplete }: { batchId: number, onComplete: () => void }) {
  const processBatch = useProcessBatch();
  const queryClient = useQueryClient();
  const [result, setResult] = useState<any>(null);
  const [, setLocation] = useLocation();

  React.useEffect(() => {
    processBatch.mutate(
      { batchId },
      {
        onSuccess: (data) => {
          setResult(data);
          queryClient.invalidateQueries({ queryKey: getListBatchesQueryKey() });
        }
      }
    );
  }, [batchId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>معالجة البيانات</CardTitle>
        <CardDescription>جاري قراءة البيانات وتحليلها وإضافتها لقاعدة البيانات</CardDescription>
      </CardHeader>
      <CardContent>
        {!result ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-4">
            <Loader2 className="w-16 h-16 text-primary animate-spin" />
            <h3 className="text-xl font-semibold">جاري المعالجة...</h3>
            <p className="text-muted-foreground">قد تستغرق هذه العملية بعض الوقت حسب حجم الملف</p>
          </div>
        ) : (
          <div className="space-y-8">
            {result.success ? (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-6 text-center">
                <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-800/50 text-green-600 dark:text-green-400 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-bold text-green-800 dark:text-green-400 mb-2">تمت المعالجة بنجاح</h3>
                <p className="text-green-700 dark:text-green-500">تم استيراد البيانات وتحليلها وإضافتها للنظام</p>
              </div>
            ) : (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-6 text-center">
                <div className="mx-auto w-16 h-16 bg-red-100 dark:bg-red-800/50 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mb-4">
                  <AlertTriangle className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-bold text-red-800 dark:text-red-400 mb-2">حدثت مشكلة أثناء المعالجة</h3>
                <p className="text-red-700 dark:text-red-500">يرجى التحقق من التنبيهات أدناه ومراجعة الملف</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-background border rounded-lg p-4 text-center">
                <p className="text-sm text-muted-foreground mb-1">الطلاب الجدد</p>
                <p className="text-3xl font-bold">{result.studentsCreated}</p>
              </div>
              <div className="bg-background border rounded-lg p-4 text-center">
                <p className="text-sm text-muted-foreground mb-1">الاستجابات</p>
                <p className="text-3xl font-bold">{result.responsesCreated}</p>
              </div>
              <div className="bg-background border rounded-lg p-4 text-center">
                <p className="text-sm text-muted-foreground mb-1">الفصول الجديدة</p>
                <p className="text-3xl font-bold">{result.classroomsCreated}</p>
              </div>
            </div>

            {result.warnings && result.warnings.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                <h4 className="font-semibold text-amber-800 dark:text-amber-400 flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-5 h-5" />
                  تنبيهات المراجعة
                </h4>
                <ul className="list-disc list-inside space-y-1 text-sm text-amber-700 dark:text-amber-500 mr-5">
                  {result.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}
                </ul>
              </div>
            )}

            <div className="flex justify-center gap-4 pt-4">
              <Button variant="outline" onClick={onComplete}>استيراد ملف آخر</Button>
              <Button onClick={() => setLocation('/classrooms')} className="gap-2">
                عرض الفصول
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
