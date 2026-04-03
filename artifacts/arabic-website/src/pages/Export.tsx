import React, { useState } from "react";
import { useListClassrooms, useGetReportTemplate, useGetAllComparison } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { FileDown, Loader2, FolderArchive, FileText, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import PdfReport from "@/components/reports/PdfReport";
import { createRoot } from "react-dom/client";

export default function Export() {
  const { data: classrooms, isLoading: isClassesLoading } = useListClassrooms();
  const { data: allComparisons } = useGetAllComparison();
  const { data: template } = useGetReportTemplate();
  const { toast } = useToast();

  const [selectedClasses, setSelectedClasses] = useState<number[]>([]);
  const [exportType, setExportType] = useState<string>("merged-pdf");
  const [isExporting, setIsExporting] = useState(false);

  const handleSelectAll = () => {
    if (selectedClasses.length === classrooms?.length) {
      setSelectedClasses([]);
    } else {
      setSelectedClasses(classrooms?.map(c => c.id) || []);
    }
  };

  const toggleClass = (id: number) => {
    setSelectedClasses(prev => 
      prev.includes(id) ? prev.filter(cId => cId !== id) : [...prev, id]
    );
  };

  const generatePDFForClass = async (comparison: any, html2pdf: any) => {
    const tempDiv = document.createElement("div");
    tempDiv.style.width = "800px";
    tempDiv.style.direction = "rtl";
    tempDiv.style.background = "white";
    document.body.appendChild(tempDiv);
    
    const root = createRoot(tempDiv);
    
    // Render the component to DOM synchronously
    await new Promise<void>((resolve) => {
      root.render(<PdfReport comparison={comparison} template={template!} />);
      // Give React time to render
      setTimeout(resolve, 500);
    });

    const opt = {
      margin:       10,
      filename:     `تقرير_${comparison.className}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true, logging: false },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    
    const pdfBlob = await html2pdf().set(opt).from(tempDiv).output('blob');
    
    // Cleanup
    root.unmount();
    document.body.removeChild(tempDiv);
    
    return pdfBlob;
  };

  const handleExport = async () => {
    if (selectedClasses.length === 0) {
      toast({ title: "تنبيه", description: "الرجاء اختيار فصل واحد على الأقل", variant: "destructive" });
      return;
    }
    
    if (!allComparisons || !template) return;

    setIsExporting(true);
    
    try {
      const classesToExport = allComparisons.filter(c => selectedClasses.includes(c.classId));
      const html2pdf = (await import('html2pdf.js')).default;
      
      if (exportType === "merged-pdf" && classesToExport.length === 1) {
        // Just one PDF
        const blob = await generatePDFForClass(classesToExport[0], html2pdf);
        const { saveAs } = await import('file-saver');
        saveAs(blob, `تقرير_${classesToExport[0].className}.pdf`);
      } else {
        // Zip generation
        const JSZip = (await import('jszip')).default;
        const { saveAs } = await import('file-saver');
        const zip = new JSZip();
        
        const folder = exportType === 'class-folders' ? zip.folder("تقارير_الفصول") : zip;
        
        for (const comparison of classesToExport) {
          const blob = await generatePDFForClass(comparison, html2pdf);
          if (folder) {
            folder.file(`تقرير_${comparison.className}.pdf`, blob);
          }
        }
        
        const zipBlob = await zip.generateAsync({ type: "blob" });
        saveAs(zipBlob, "تقارير_النتائج.zip");
      }
      
      toast({ title: "تم التصدير بنجاح" });
    } catch (error) {
      console.error(error);
      toast({ title: "خطأ", description: "فشل التصدير", variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">تصدير التقارير</h1>
        <p className="text-muted-foreground mt-1">تصدير تقارير الفصول بصيغة PDF أو ملفات مضغوطة</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle>اختر الفصول</CardTitle>
            <CardDescription>حدد الفصول التي تريد تصدير تقاريرها</CardDescription>
          </CardHeader>
          <CardContent>
            {isClassesLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center space-x-2 space-x-reverse border-b pb-4">
                  <Checkbox 
                    id="select-all" 
                    checked={selectedClasses.length === classrooms?.length && classrooms?.length > 0}
                    onCheckedChange={handleSelectAll}
                  />
                  <Label htmlFor="select-all" className="font-bold cursor-pointer">تحديد الكل</Label>
                </div>
                
                <ScrollArea className="h-[300px] pr-4">
                  <div className="space-y-3">
                    {classrooms?.map(c => (
                      <div key={c.id} className="flex items-center space-x-2 space-x-reverse">
                        <Checkbox 
                          id={`class-${c.id}`} 
                          checked={selectedClasses.includes(c.id)}
                          onCheckedChange={() => toggleClass(c.id)}
                        />
                        <Label htmlFor={`class-${c.id}`} className="cursor-pointer">{c.name}</Label>
                      </div>
                    ))}
                    {(!classrooms || classrooms.length === 0) && (
                      <p className="text-muted-foreground text-sm">لا توجد فصول متاحة</p>
                    )}
                  </div>
                </ScrollArea>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>خيارات التصدير</CardTitle>
            <CardDescription>اختر طريقة تنظيم الملفات المصدرة</CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            <RadioGroup value={exportType} onValueChange={setExportType} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Label 
                htmlFor="merged" 
                className={`flex flex-col items-center justify-between rounded-md border-2 p-4 hover:bg-accent hover:text-accent-foreground [&:has([data-state=checked])]:border-primary cursor-pointer transition-all`}
              >
                <RadioGroupItem value="merged-pdf" id="merged" className="sr-only" />
                <FileText className="mb-3 h-8 w-8 text-primary" />
                <span className="font-semibold mb-1">ملفات PDF مستقلة</span>
                <span className="text-xs text-center text-muted-foreground">تنزيل تقرير لكل فصل في ملف منفصل (مضغوط إذا كان أكثر من واحد)</span>
              </Label>
              
              <Label 
                htmlFor="folder" 
                className={`flex flex-col items-center justify-between rounded-md border-2 p-4 hover:bg-accent hover:text-accent-foreground [&:has([data-state=checked])]:border-primary cursor-pointer transition-all`}
              >
                <RadioGroupItem value="class-folders" id="folder" className="sr-only" />
                <FolderArchive className="mb-3 h-8 w-8 text-primary" />
                <span className="font-semibold mb-1">مجلد لكل فصل</span>
                <span className="text-xs text-center text-muted-foreground">تجميع التقارير في مجلد مضغوط ZIP مقسم حسب الفصول</span>
              </Label>
            </RadioGroup>

            <div className="bg-muted/30 p-4 rounded-lg border border-border/50">
              <h4 className="font-semibold mb-2">ملخص العملية</h4>
              <ul className="space-y-1 text-sm text-muted-foreground list-disc list-inside">
                <li>عدد الفصول المحددة: <span className="font-bold text-foreground">{selectedClasses.length}</span></li>
                <li>نوع التصدير: <span className="font-bold text-foreground">{exportType === 'merged-pdf' ? 'ملفات مستقلة' : 'مجلد مضغوط'}</span></li>
              </ul>
            </div>

            <Button 
              className="w-full gap-2 h-12 text-lg" 
              onClick={handleExport}
              disabled={isExporting || selectedClasses.length === 0}
            >
              {isExporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              {isExporting ? "جاري التصدير..." : "تصدير وبدء التحميل"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
