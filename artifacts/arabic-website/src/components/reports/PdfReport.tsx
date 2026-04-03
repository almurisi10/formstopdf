import React from "react";
import { ClassComparison, ReportTemplate } from "@workspace/api-client-react";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";

interface PdfReportProps {
  comparison: ClassComparison;
  template: ReportTemplate;
}

export default function PdfReport({ comparison, template }: PdfReportProps) {
  const stats = comparison.stats;
  
  const distributionData = [
    { name: 'تحسن', value: stats.improvedCount || 0, color: '#16a34a' },
    { name: 'تراجع', value: stats.declinedCount || 0, color: '#dc2626' },
    { name: 'مستقر', value: stats.stableCount || 0, color: '#6b7280' },
  ];

  const barData = [
    { name: 'المتوسط', القبلي: stats.preAverage, البعدي: stats.postAverage },
    { name: 'الوسيط', القبلي: stats.preMedian, البعدي: stats.postMedian },
  ];

  return (
    <div className="p-8 bg-white text-black font-sans" style={{ fontFamily: 'Cairo, sans-serif' }}>
      {/* Header */}
      <div className="flex justify-between items-start border-b-2 border-primary pb-4 mb-6">
        <div className="text-right">
          <p className="font-bold text-lg">{template.academicYear || 'العام الدراسي'}</p>
          <p>{template.semester || 'الفصل الدراسي'}</p>
        </div>
        <div className="text-center flex-1">
          <h2 className="text-xl font-bold">{template.schoolName || 'اسم المدرسة'}</h2>
          {template.logoUrl && <img src={template.logoUrl} alt="شعار" className="h-16 mx-auto mt-2" />}
        </div>
        <div className="text-left text-sm leading-tight">
          <p>المملكة العربية السعودية</p>
          <p>وزارة التعليم</p>
          <p>{template.educationAdmin || 'الإدارة العامة للتعليم'}</p>
        </div>
      </div>

      {/* Title */}
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold text-primary mb-2" style={{ color: template.primaryColor || '#0d4f4f' }}>
          {template.title || `تحليل نتائج الاختبار القبلي والبعدي - مادة ${template.subject || ''}`}
        </h1>
        {template.subtitle && <p className="text-lg text-gray-600">{template.subtitle}</p>}
      </div>

      {/* Info Row */}
      <div className="grid grid-cols-3 gap-4 mb-6 text-center">
        <div className="bg-gray-50 p-3 rounded border">
          <p className="text-sm text-gray-500">الفصل</p>
          <p className="font-bold text-lg">{comparison.className}</p>
        </div>
        <div className="bg-gray-50 p-3 rounded border">
          <p className="text-sm text-gray-500">المادة</p>
          <p className="font-bold text-lg">{template.subject || '-'}</p>
        </div>
        <div className="bg-gray-50 p-3 rounded border">
          <p className="text-sm text-gray-500">الدرجة الكلية للاختبار</p>
          <p className="font-bold text-lg">{template.testScore || 10}</p>
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-5 gap-3 mb-6 text-center">
        <StatBox label="عدد الطلاب" value={stats.studentCount} />
        <StatBox label="متوسط القبلي" value={stats.preAverage?.toFixed(2)} />
        <StatBox label="متوسط البعدي" value={stats.postAverage?.toFixed(2)} />
        <StatBox label="نسبة التحسن" value={`${stats.improvementRate?.toFixed(1)}%`} color="#16a34a" />
        <StatBox label="نسبة المستفيدين" value={`${stats.beneficiaryPercentage?.toFixed(1)}%`} color="#0d4f4f" />
      </div>

      {/* Additional Stats */}
      {template.showAnalysis && (
        <div className="grid grid-cols-5 gap-3 mb-8 text-center">
          <StatBox label="أعلى تحسن" value={`+${stats.highestImprovement}`} color="#16a34a" />
          <StatBox label="أكبر تراجع" value={`${stats.biggestDecline}`} color="#dc2626" />
          <StatBox label="وسيط القبلي" value={stats.preMedian} />
          <StatBox label="وسيط البعدي" value={stats.postMedian} />
          <StatBox label="الانحراف المعياري" value={stats.stdDeviation?.toFixed(2)} />
        </div>
      )}

      {/* Charts */}
      {template.showAnalysis && (
        <div className="grid grid-cols-2 gap-8 mb-8 h-64">
          <div className="border rounded-lg p-4">
            <h3 className="text-center font-bold mb-2">توزيع الحالات</h3>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, value }) => `${name} (${value})`}
                >
                  {distributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="border rounded-lg p-4">
            <h3 className="text-center font-bold mb-2">مقارنة المتوسط والوسيط</h3>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="القبلي" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="البعدي" fill={template.primaryColor || "#0d4f4f"} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Students Table */}
      <div className="mb-8">
        <h3 className="font-bold text-lg mb-3">تفاصيل نتائج الطلاب</h3>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-gray-100" style={{ backgroundColor: `${template.primaryColor}20` }}>
              <th className="border p-2 w-10 text-center">م</th>
              <th className="border p-2 text-right">اسم الطالب</th>
              <th className="border p-2 text-center">الدرجة القبلية</th>
              <th className="border p-2 text-center">الدرجة البعدية</th>
              <th className="border p-2 text-center">الفرق</th>
              <th className="border p-2 text-center">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {comparison.students.map((student, idx) => (
              <tr key={student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className="border p-2 text-center">{idx + 1}</td>
                <td className="border p-2 font-medium">{student.name}</td>
                <td className="border p-2 text-center text-gray-600">{student.preScore ?? '-'}</td>
                <td className="border p-2 text-center font-bold">{student.postScore ?? '-'}</td>
                <td className="border p-2 text-center" dir="ltr">
                  <span className={student.difference > 0 ? 'text-green-600' : student.difference < 0 ? 'text-red-600' : ''}>
                    {student.difference > 0 ? '+' : ''}{student.difference}
                  </span>
                </td>
                <td className="border p-2 text-center">
                  <div className="flex items-center justify-center gap-1">
                    {student.status === 'improved' || student.status === 'تحسن' ? <span className="text-green-600 flex items-center gap-1"><ArrowUp className="w-3 h-3" /> تحسن</span> :
                     student.status === 'declined' || student.status === 'تراجع' ? <span className="text-red-600 flex items-center gap-1"><ArrowDown className="w-3 h-3" /> تراجع</span> :
                     <span className="text-gray-500 flex items-center gap-1"><Minus className="w-3 h-3" /> مستقر</span>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="mt-12 pt-4 border-t flex justify-between items-end text-sm">
        <div className="text-right">
          <p className="font-bold mb-1">معلم المادة:</p>
          <p>{template.teacherName || '....................'}</p>
        </div>
        <div className="text-center text-gray-500 text-xs">
          {template.confidentialityNote && <p>{template.confidentialityNote}</p>}
          {template.footer && <p className="mt-1">{template.footer}</p>}
        </div>
        <div className="text-left">
          <p className="font-bold mb-1">مدير المدرسة:</p>
          <p>{template.directorName || '....................'}</p>
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value, color }: { label: string, value: any, color?: string }) {
  return (
    <div className="border rounded bg-gray-50 p-2 flex flex-col justify-center h-full">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="font-bold text-lg" style={color ? { color } : {}} dir="ltr">{value ?? '-'}</p>
    </div>
  );
}
