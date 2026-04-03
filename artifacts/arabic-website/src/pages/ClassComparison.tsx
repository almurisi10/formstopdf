import React from "react";
import { Link, useParams } from "wouter";
import { useGetClassComparison, useGetReportTemplate } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronRight, Download, Printer } from "lucide-react";
import PdfReport from "@/components/reports/PdfReport";

export default function ClassComparison() {
  const { classId } = useParams();
  const id = parseInt(classId || "0");
  
  const { data: comparison, isLoading: isComparisonLoading } = useGetClassComparison(id, { 
    query: { enabled: !!id } 
  });
  
  const { data: template, isLoading: isTemplateLoading } = useGetReportTemplate();

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = async () => {
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const element = document.getElementById('pdf-report-content');
      
      const opt = {
        margin:       10,
        filename:     `تقرير_${comparison?.className || 'فصل'}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };
      
      html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error('PDF export failed', err);
    }
  };

  if (isComparisonLoading || isTemplateLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[800px] w-full" />
      </div>
    );
  }

  if (!comparison || !template) {
    return <div>لم يتم العثور على بيانات</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Link href="/classrooms" className="hover:text-primary transition-colors">الفصول</Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-foreground font-semibold">{comparison.className}</span>
        </div>
        
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={handlePrint} className="gap-2">
            <Printer className="w-4 h-4" />
            طباعة
          </Button>
          <Button onClick={handleExportPDF} className="gap-2">
            <Download className="w-4 h-4" />
            تصدير PDF
          </Button>
        </div>
      </div>

      <div className="bg-white p-4 md:p-8 rounded-xl shadow-sm border overflow-x-auto">
        <div id="pdf-report-content" className="min-w-[800px] mx-auto bg-white text-black" style={{ direction: 'rtl' }}>
          <PdfReport comparison={comparison} template={template} />
        </div>
      </div>
    </div>
  );
}
