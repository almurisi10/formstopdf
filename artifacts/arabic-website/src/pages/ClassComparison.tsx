import React, { useState } from "react";
import { Link, useParams } from "wouter";
import { useGetClassComparison, useGetReportTemplate, ComparisonStudent } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronRight, Download, Printer, Users, User, X, FileText } from "lucide-react";
import PdfReport from "@/components/reports/PdfReport";
import StudentPdfReport from "@/components/reports/StudentPdfReport";

export default function ClassComparison() {
  const { classId } = useParams();
  const id = parseInt(classId || "0");
  const [selectedStudent, setSelectedStudent] = useState<ComparisonStudent | null>(null);
  const [exportingAll, setExportingAll] = useState(false);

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
        margin: 10,
        filename: selectedStudent
          ? `تقرير_${selectedStudent.name}.pdf`
          : `تقرير_${comparison?.className || 'فصل'}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error('PDF export failed', err);
    }
  };

  const handleExportAllStudents = async () => {
    if (!comparison || !template) return;
    setExportingAll(true);

    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const sortedStudents = [...comparison.students].sort((a, b) => (b.postScore ?? 0) - (a.postScore ?? 0));

      for (let i = 0; i < sortedStudents.length; i++) {
        const student = sortedStudents[i];
        setSelectedStudent(student);
        await new Promise(r => setTimeout(r, 500));

        const element = document.getElementById('pdf-report-content');
        if (!element) continue;

        const opt = {
          margin: 10,
          filename: `تقرير_${student.name}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        await html2pdf().set(opt).from(element).save();
        await new Promise(r => setTimeout(r, 300));
      }
    } catch (err) {
      console.error('Export all failed', err);
    }

    setSelectedStudent(null);
    setExportingAll(false);
  };

  const getStudentRank = (student: ComparisonStudent) => {
    if (!comparison) return undefined;
    const sorted = [...comparison.students].sort((a, b) => (b.postScore ?? 0) - (a.postScore ?? 0));
    return sorted.findIndex(s => s.id === student.id) + 1;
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

  const classStats = {
    preAverage: comparison.stats.preAverage ?? 0,
    postAverage: comparison.stats.postAverage ?? 0,
    studentCount: comparison.stats.studentCount,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Link href="/classrooms" className="hover:text-primary transition-colors">الفصول</Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-foreground font-semibold">{comparison.className}</span>
          {selectedStudent && (
            <>
              <ChevronRight className="w-4 h-4" />
              <span className="text-foreground font-semibold">{selectedStudent.name}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {selectedStudent ? (
            <Button variant="ghost" size="sm" onClick={() => setSelectedStudent(null)} className="gap-2 text-muted-foreground">
              <X className="w-4 h-4" />
              العودة لتقرير الفصل
            </Button>
          ) : (
            <div className="relative group">
              <Button variant="outline" size="sm" className="gap-2">
                <User className="w-4 h-4" />
                تقرير طالب
              </Button>
              <div className="absolute top-full left-0 right-0 mt-1 bg-popover border rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto hidden group-hover:block min-w-[200px]">
                {comparison.students.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedStudent(s)}
                    className="w-full text-right px-3 py-2 text-sm hover:bg-muted transition-colors border-b last:border-0"
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!selectedStudent && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportAllStudents}
              disabled={exportingAll}
              className="gap-2"
            >
              <FileText className="w-4 h-4" />
              {exportingAll ? 'جاري التصدير...' : 'تصدير كل التقارير الفردية'}
            </Button>
          )}

          <Button variant="outline" size="sm" onClick={handlePrint} className="gap-2">
            <Printer className="w-4 h-4" />
            طباعة
          </Button>
          <Button size="sm" onClick={handleExportPDF} className="gap-2">
            <Download className="w-4 h-4" />
            تصدير PDF
          </Button>
        </div>
      </div>

      <div className="bg-white p-4 md:p-8 rounded-xl shadow-sm border overflow-x-auto">
        <div id="pdf-report-content" className="min-w-[800px] mx-auto bg-white text-black" style={{ direction: 'rtl' }}>
          {selectedStudent ? (
            <StudentPdfReport
              student={selectedStudent}
              className={comparison.className}
              template={template}
              classStats={classStats}
              rank={getStudentRank(selectedStudent)}
            />
          ) : (
            <PdfReport comparison={comparison} template={template} />
          )}
        </div>
      </div>
    </div>
  );
}
