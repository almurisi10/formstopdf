import React from "react";
import { ClassComparison, ReportTemplate } from "@workspace/api-client-react";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { ArrowUp, ArrowDown, Minus, TrendingUp, TrendingDown, Award, AlertTriangle } from "lucide-react";

interface PdfReportProps {
  comparison: ClassComparison;
  template: ReportTemplate;
}

function ReportHeader({ template }: { template: ReportTemplate }) {
  return (
    <div className="flex justify-between items-start border-b-2 pb-4 mb-6" style={{ borderColor: template.primaryColor || '#0d4f4f' }}>
      <div className="text-right">
        <p className="font-bold text-lg">{template.academicYear || 'العام الدراسي'}</p>
        <p className="text-sm text-gray-600">{template.semester || 'الفصل الدراسي'}</p>
        {template.stage && <p className="text-sm text-gray-600">{template.stage}</p>}
      </div>
      <div className="text-center flex-1">
        <h2 className="text-xl font-bold">{template.schoolName || 'اسم المدرسة'}</h2>
        {template.logoUrl && <img src={template.logoUrl} alt="شعار" className="h-16 mx-auto mt-2" />}
      </div>
      <div className="text-left text-sm leading-relaxed">
        <p className="font-semibold">المملكة العربية السعودية</p>
        <p>وزارة التعليم</p>
        <p>{template.educationAdmin || 'الإدارة العامة للتعليم'}</p>
        {template.region && <p>{template.region}</p>}
      </div>
    </div>
  );
}

function ReportFooter({ template }: { template: ReportTemplate }) {
  return (
    <div className="mt-12 pt-4 border-t-2" style={{ borderColor: template.primaryColor || '#0d4f4f' }}>
      <div className="grid grid-cols-3 gap-4 text-sm">
        <div className="text-right">
          <p className="font-bold mb-2">معلم المادة:</p>
          <p className="border-b border-dashed border-gray-400 pb-1">
            {template.teacherName || '....................'}
          </p>
          <p className="text-xs text-gray-500 mt-1">التوقيع:</p>
        </div>
        <div className="text-center">
          {template.confidentialityNote && (
            <p className="text-xs text-gray-500 italic">{template.confidentialityNote}</p>
          )}
          {template.footer && (
            <p className="text-xs text-gray-400 mt-2">{template.footer}</p>
          )}
        </div>
        <div className="text-left">
          <p className="font-bold mb-2">مدير المدرسة:</p>
          <p className="border-b border-dashed border-gray-400 pb-1">
            {template.directorName || '....................'}
          </p>
          <p className="text-xs text-gray-500 mt-1">التوقيع:</p>
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value, color, small }: { label: string; value: any; color?: string; small?: boolean }) {
  return (
    <div className="border rounded-lg bg-gray-50 p-3 flex flex-col justify-center items-center text-center">
      <p className={`text-gray-500 mb-1 ${small ? 'text-[10px]' : 'text-xs'}`}>{label}</p>
      <p className={`font-bold ${small ? 'text-sm' : 'text-lg'}`} style={color ? { color } : {}} dir="ltr">
        {value ?? '-'}
      </p>
    </div>
  );
}

function getPerformanceLevel(score: number, total: number) {
  const pct = (score / total) * 100;
  if (pct >= 90) return { label: "متفوق", color: "#16a34a", bg: "#f0fdf4" };
  if (pct >= 75) return { label: "متقدم", color: "#0d4f4f", bg: "#f0fdfa" };
  if (pct >= 60) return { label: "متمكن", color: "#2563eb", bg: "#eff6ff" };
  if (pct >= 50) return { label: "مقبول", color: "#d97706", bg: "#fffbeb" };
  return { label: "يحتاج دعم", color: "#dc2626", bg: "#fef2f2" };
}

export default function PdfReport({ comparison, template }: PdfReportProps) {
  const stats = comparison.stats;
  const primaryColor = template.primaryColor || '#0d4f4f';
  const testScore = template.testScore || 10;

  const distributionData = [
    { name: 'تحسن', value: stats.improvedCount || 0, color: '#16a34a' },
    { name: 'تراجع', value: stats.declinedCount || 0, color: '#dc2626' },
    { name: 'مستقر', value: stats.stableCount || 0, color: '#6b7280' },
  ];

  const barData = [
    { name: 'المتوسط', القبلي: stats.preAverage, البعدي: stats.postAverage },
    { name: 'الوسيط', القبلي: stats.preMedian, البعدي: stats.postMedian },
  ];

  const sortedStudents = [...comparison.students].sort((a, b) => b.difference - a.difference);
  const topImproved = sortedStudents.filter(s => s.difference > 0).slice(0, 3);
  const needsSupport = sortedStudents.filter(s => s.difference < 0).slice(-3).reverse();

  return (
    <div className="p-8 bg-white text-black font-sans" style={{ fontFamily: 'Cairo, sans-serif' }}>
      <ReportHeader template={template} />

      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold mb-2" style={{ color: primaryColor }}>
          {template.title || `تقرير تحليل الاختبار القبلي والبعدي`}
        </h1>
        <p className="text-lg text-gray-600">
          {template.subtitle || `مادة ${template.subject || ''} - ${comparison.className}`}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-3 mb-6 text-center">
        <div className="p-3 rounded-lg border-2" style={{ borderColor: primaryColor, backgroundColor: `${primaryColor}08` }}>
          <p className="text-xs text-gray-500">الفصل</p>
          <p className="font-bold text-lg">{comparison.className}</p>
        </div>
        <div className="p-3 rounded-lg border-2" style={{ borderColor: primaryColor, backgroundColor: `${primaryColor}08` }}>
          <p className="text-xs text-gray-500">المادة</p>
          <p className="font-bold text-lg">{template.subject || '-'}</p>
        </div>
        <div className="p-3 rounded-lg border-2" style={{ borderColor: primaryColor, backgroundColor: `${primaryColor}08` }}>
          <p className="text-xs text-gray-500">عدد الطلاب</p>
          <p className="font-bold text-lg">{stats.studentCount}</p>
        </div>
        <div className="p-3 rounded-lg border-2" style={{ borderColor: primaryColor, backgroundColor: `${primaryColor}08` }}>
          <p className="text-xs text-gray-500">الدرجة الكلية</p>
          <p className="font-bold text-lg">{testScore}</p>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-3 mb-6">
        <StatBox label="متوسط القبلي" value={stats.preAverage?.toFixed(2)} />
        <StatBox label="متوسط البعدي" value={stats.postAverage?.toFixed(2)} />
        <StatBox label="نسبة التحسن العام" value={`${stats.improvementRate?.toFixed(1)}%`} color="#16a34a" />
        <StatBox label="نسبة المستفيدين" value={`${stats.beneficiaryPercentage?.toFixed(1)}%`} color={primaryColor} />
        <StatBox label="الانحراف المعياري" value={stats.stdDeviation?.toFixed(2)} />
      </div>

      {template.showAnalysis && (
        <>
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="border rounded-lg p-3 flex items-center gap-3" style={{ backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }}>
              <TrendingUp className="w-8 h-8 text-green-600 shrink-0" />
              <div>
                <p className="text-xs text-gray-500">أعلى تحسن</p>
                <p className="font-bold text-green-600 text-lg">+{stats.highestImprovement}</p>
                <p className="text-xs text-gray-600">{stats.highestImprovementStudent}</p>
              </div>
            </div>
            <div className="border rounded-lg p-3 flex items-center gap-3" style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca' }}>
              <TrendingDown className="w-8 h-8 text-red-600 shrink-0" />
              <div>
                <p className="text-xs text-gray-500">أكبر تراجع</p>
                <p className="font-bold text-red-600 text-lg">{stats.biggestDecline}</p>
                <p className="text-xs text-gray-600">{stats.biggestDeclineStudent}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="border rounded-lg p-3 text-center bg-green-50">
              <p className="text-xs text-gray-500 mb-1">تحسنوا</p>
              <p className="text-2xl font-bold text-green-600">{stats.improvedCount}</p>
              <p className="text-xs text-gray-500">
                {stats.studentCount ? `${((stats.improvedCount || 0) / stats.studentCount * 100).toFixed(0)}%` : '-'}
              </p>
            </div>
            <div className="border rounded-lg p-3 text-center bg-gray-50">
              <p className="text-xs text-gray-500 mb-1">مستقرون</p>
              <p className="text-2xl font-bold text-gray-500">{stats.stableCount}</p>
              <p className="text-xs text-gray-500">
                {stats.studentCount ? `${((stats.stableCount || 0) / stats.studentCount * 100).toFixed(0)}%` : '-'}
              </p>
            </div>
            <div className="border rounded-lg p-3 text-center bg-red-50">
              <p className="text-xs text-gray-500 mb-1">تراجعوا</p>
              <p className="text-2xl font-bold text-red-600">{stats.declinedCount}</p>
              <p className="text-xs text-gray-500">
                {stats.studentCount ? `${((stats.declinedCount || 0) / stats.studentCount * 100).toFixed(0)}%` : '-'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 mb-8" style={{ height: '250px' }}>
            <div className="border rounded-lg p-4">
              <h3 className="text-center font-bold mb-2 text-sm" style={{ color: primaryColor }}>توزيع الحالات</h3>
              <ResponsiveContainer width="100%" height="85%">
                <PieChart>
                  <Pie
                    data={distributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={35}
                    outerRadius={70}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name} (${value})`}
                    labelLine={false}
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
              <h3 className="text-center font-bold mb-2 text-sm" style={{ color: primaryColor }}>مقارنة المتوسطات</h3>
              <ResponsiveContainer width="100%" height="85%">
                <BarChart data={barData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, testScore]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="القبلي" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="البعدي" fill={primaryColor} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      <div className="mb-8">
        <h3 className="font-bold text-lg mb-3 flex items-center gap-2" style={{ color: primaryColor }}>
          <span className="w-1 h-6 rounded-full inline-block" style={{ backgroundColor: primaryColor }}></span>
          جدول تفاصيل نتائج الطلاب
        </h3>
        <table className="w-full text-sm border-collapse border border-gray-300">
          <thead>
            <tr style={{ backgroundColor: `${primaryColor}15` }}>
              <th className="border border-gray-300 p-2 w-10 text-center font-bold">م</th>
              <th className="border border-gray-300 p-2 text-right font-bold">اسم الطالب</th>
              {comparison.students[0]?.studentNumber != null && (
                <th className="border border-gray-300 p-2 text-center font-bold">رقم الطالب</th>
              )}
              <th className="border border-gray-300 p-2 text-center font-bold">القبلي</th>
              <th className="border border-gray-300 p-2 text-center font-bold">البعدي</th>
              <th className="border border-gray-300 p-2 text-center font-bold">الفرق</th>
              <th className="border border-gray-300 p-2 text-center font-bold">النسبة المئوية</th>
              <th className="border border-gray-300 p-2 text-center font-bold">المستوى</th>
              <th className="border border-gray-300 p-2 text-center font-bold">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {comparison.students.map((student, idx) => {
              const postPct = student.postScore != null ? ((student.postScore / testScore) * 100) : null;
              const level = student.postScore != null ? getPerformanceLevel(student.postScore, testScore) : null;

              return (
                <tr key={student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <td className="border border-gray-300 p-2 text-center text-gray-500">{idx + 1}</td>
                  <td className="border border-gray-300 p-2 font-medium">{student.name}</td>
                  {comparison.students[0]?.studentNumber != null && (
                    <td className="border border-gray-300 p-2 text-center text-gray-500">{student.studentNumber || '-'}</td>
                  )}
                  <td className="border border-gray-300 p-2 text-center text-gray-600">{student.preScore ?? '-'}</td>
                  <td className="border border-gray-300 p-2 text-center font-bold">{student.postScore ?? '-'}</td>
                  <td className="border border-gray-300 p-2 text-center" dir="ltr">
                    <span className={student.difference > 0 ? 'text-green-600 font-semibold' : student.difference < 0 ? 'text-red-600 font-semibold' : 'text-gray-500'}>
                      {student.difference > 0 ? '+' : ''}{student.difference}
                    </span>
                  </td>
                  <td className="border border-gray-300 p-2 text-center" dir="ltr">
                    {postPct != null ? `${postPct.toFixed(0)}%` : '-'}
                  </td>
                  <td className="border border-gray-300 p-2 text-center">
                    {level && (
                      <span
                        className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold"
                        style={{ color: level.color, backgroundColor: level.bg }}
                      >
                        {level.label}
                      </span>
                    )}
                  </td>
                  <td className="border border-gray-300 p-2 text-center">
                    <div className="flex items-center justify-center gap-1 text-xs">
                      {student.status === 'improved' || student.status === 'تحسن' ? (
                        <span className="text-green-600 flex items-center gap-1"><ArrowUp className="w-3 h-3" /> تحسن</span>
                      ) : student.status === 'declined' || student.status === 'تراجع' ? (
                        <span className="text-red-600 flex items-center gap-1"><ArrowDown className="w-3 h-3" /> تراجع</span>
                      ) : (
                        <span className="text-gray-500 flex items-center gap-1"><Minus className="w-3 h-3" /> مستقر</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {template.showAnalysis && (topImproved.length > 0 || needsSupport.length > 0) && (
        <div className="grid grid-cols-2 gap-6 mb-8">
          {topImproved.length > 0 && (
            <div className="border rounded-lg p-4 bg-green-50/50">
              <h4 className="font-bold text-sm mb-3 flex items-center gap-2 text-green-700">
                <Award className="w-4 h-4" />
                أفضل الطلاب تحسناً
              </h4>
              <div className="space-y-2">
                {topImproved.map((s, i) => (
                  <div key={s.id} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-green-600 text-white text-xs flex items-center justify-center">{i + 1}</span>
                      {s.name}
                    </span>
                    <span className="text-green-600 font-bold" dir="ltr">+{s.difference}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {needsSupport.length > 0 && (
            <div className="border rounded-lg p-4 bg-red-50/50">
              <h4 className="font-bold text-sm mb-3 flex items-center gap-2 text-red-700">
                <AlertTriangle className="w-4 h-4" />
                طلاب يحتاجون متابعة
              </h4>
              <div className="space-y-2">
                {needsSupport.map((s, i) => (
                  <div key={s.id} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center">{i + 1}</span>
                      {s.name}
                    </span>
                    <span className="text-red-600 font-bold" dir="ltr">{s.difference}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {template.showAnalysis && (
        <div className="mb-8 border rounded-lg p-4">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2" style={{ color: primaryColor }}>
            <span className="w-1 h-5 rounded-full inline-block" style={{ backgroundColor: primaryColor }}></span>
            التوصيات والملاحظات
          </h3>
          <div className="space-y-2 text-sm text-gray-700">
            {(stats.improvementRate ?? 0) >= 70 && (
              <p className="flex items-start gap-2">
                <span className="text-green-600 mt-0.5">●</span>
                نسبة التحسن العام ممتازة ({stats.improvementRate?.toFixed(1)}%). يُنصح بتعزيز الأساليب التعليمية المتبعة.
              </p>
            )}
            {(stats.improvementRate ?? 0) < 50 && (
              <p className="flex items-start gap-2">
                <span className="text-amber-600 mt-0.5">●</span>
                نسبة التحسن العام ({stats.improvementRate?.toFixed(1)}%) تحتاج مراجعة. يُنصح بتنويع أساليب التدريس واستخدام التعلم النشط.
              </p>
            )}
            {(stats.declinedCount ?? 0) > 0 && (
              <p className="flex items-start gap-2">
                <span className="text-red-600 mt-0.5">●</span>
                يوجد {stats.declinedCount} طالب(ة) تراجع أداؤهم. يُنصح بعمل خطط علاجية فردية.
              </p>
            )}
            {(stats.beneficiaryPercentage ?? 0) >= 80 && (
              <p className="flex items-start gap-2">
                <span className="text-green-600 mt-0.5">●</span>
                نسبة المستفيدين مرتفعة ({stats.beneficiaryPercentage?.toFixed(1)}%) مما يدل على فعالية البرنامج التعليمي.
              </p>
            )}
            <p className="flex items-start gap-2">
              <span className="mt-0.5" style={{ color: primaryColor }}>●</span>
              تم إعداد هذا التقرير آلياً بناءً على نتائج الاختبار القبلي والبعدي. للاطلاع على التقارير الفردية للطلاب، يرجى الرجوع لصفحة كل طالب.
            </p>
          </div>
        </div>
      )}

      <ReportFooter template={template} />
    </div>
  );
}

export { ReportHeader, ReportFooter, StatBox, getPerformanceLevel };
