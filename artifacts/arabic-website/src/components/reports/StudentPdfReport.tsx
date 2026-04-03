import React from "react";
import { ComparisonStudent, ReportTemplate } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { ArrowUp, ArrowDown, Minus, TrendingUp, TrendingDown, User } from "lucide-react";
import { ReportHeader, ReportFooter, getPerformanceLevel } from "./PdfReport";

interface StudentPdfReportProps {
  student: ComparisonStudent;
  className: string;
  template: ReportTemplate;
  classStats: {
    preAverage: number;
    postAverage: number;
    studentCount: number;
  };
  rank?: number;
}

export default function StudentPdfReport({ student, className, template, classStats, rank }: StudentPdfReportProps) {
  const primaryColor = template.primaryColor || '#0d4f4f';
  const testScore = template.testScore || 10;
  const preScore = student.preScore ?? 0;
  const postScore = student.postScore ?? 0;
  const difference = student.difference;
  const prePct = (preScore / testScore) * 100;
  const postPct = (postScore / testScore) * 100;
  const preLevel = getPerformanceLevel(preScore, testScore);
  const postLevel = getPerformanceLevel(postScore, testScore);
  const improvementPct = preScore > 0 ? ((difference / preScore) * 100) : 0;

  const comparisonData = [
    {
      name: 'الطالب',
      القبلي: preScore,
      البعدي: postScore,
    },
    {
      name: 'متوسط الفصل',
      القبلي: classStats.preAverage,
      البعدي: classStats.postAverage,
    },
  ];

  const scoreBreakdownData = [
    { name: 'القبلي', value: preScore, fill: '#94a3b8' },
    { name: 'البعدي', value: postScore, fill: primaryColor },
  ];

  return (
    <div className="p-8 bg-white text-black font-sans" style={{ fontFamily: 'Cairo, sans-serif' }}>
      <ReportHeader template={template} />

      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold mb-1" style={{ color: primaryColor }}>
          تقرير الطالب الفردي
        </h1>
        <p className="text-gray-600">تحليل نتائج الاختبار القبلي والبعدي</p>
      </div>

      <div className="border-2 rounded-xl p-5 mb-6" style={{ borderColor: primaryColor, backgroundColor: `${primaryColor}05` }}>
        <div className="flex items-center gap-4 mb-4">
          <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ backgroundColor: `${primaryColor}15` }}>
            <User className="w-7 h-7" style={{ color: primaryColor }} />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold">{student.name}</h2>
            <p className="text-sm text-gray-500">
              {student.studentNumber && `رقم الطالب: ${student.studentNumber} | `}
              الفصل: {className}
              {rank && ` | الترتيب: ${rank} من ${classStats.studentCount}`}
            </p>
          </div>
          <div className="text-center px-4 py-2 rounded-lg" style={{ backgroundColor: postLevel.bg }}>
            <p className="text-xs text-gray-500">المستوى الحالي</p>
            <p className="font-bold text-lg" style={{ color: postLevel.color }}>{postLevel.label}</p>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-3">
          <InfoBox label="المادة" value={template.subject || '-'} />
          <InfoBox label="الفصل الدراسي" value={template.semester || '-'} />
          <InfoBox label="العام الدراسي" value={template.academicYear || '-'} />
          <InfoBox label="المرحلة" value={template.stage || '-'} />
          <InfoBox label="الدرجة الكلية" value={testScore.toString()} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="border rounded-xl overflow-hidden">
          <div className="p-3 text-center font-bold text-sm" style={{ backgroundColor: '#94a3b820' }}>
            الاختبار القبلي
          </div>
          <div className="p-4 text-center">
            <div className="relative w-24 h-24 mx-auto mb-3">
              <svg viewBox="0 0 36 36" className="w-24 h-24 transform -rotate-90">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke="#e5e7eb" strokeWidth="3"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke="#94a3b8" strokeWidth="3"
                  strokeDasharray={`${prePct}, 100`}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-bold text-gray-600">{preScore}</span>
              </div>
            </div>
            <p className="text-sm text-gray-500">{prePct.toFixed(0)}% من الدرجة الكلية</p>
            <span
              className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold"
              style={{ color: preLevel.color, backgroundColor: preLevel.bg }}
            >
              {preLevel.label}
            </span>
          </div>
        </div>

        <div className="border rounded-xl overflow-hidden">
          <div className="p-3 text-center font-bold text-sm" style={{ backgroundColor: `${primaryColor}15` }}>
            الاختبار البعدي
          </div>
          <div className="p-4 text-center">
            <div className="relative w-24 h-24 mx-auto mb-3">
              <svg viewBox="0 0 36 36" className="w-24 h-24 transform -rotate-90">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke="#e5e7eb" strokeWidth="3"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke={primaryColor} strokeWidth="3"
                  strokeDasharray={`${postPct}, 100`}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-bold" style={{ color: primaryColor }}>{postScore}</span>
              </div>
            </div>
            <p className="text-sm text-gray-500">{postPct.toFixed(0)}% من الدرجة الكلية</p>
            <span
              className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold"
              style={{ color: postLevel.color, backgroundColor: postLevel.bg }}
            >
              {postLevel.label}
            </span>
          </div>
        </div>
      </div>

      <div className="border-2 rounded-xl p-5 mb-6 text-center" style={{
        borderColor: difference > 0 ? '#16a34a' : difference < 0 ? '#dc2626' : '#6b7280',
        backgroundColor: difference > 0 ? '#f0fdf4' : difference < 0 ? '#fef2f2' : '#f9fafb',
      }}>
        <div className="flex items-center justify-center gap-3 mb-2">
          {difference > 0 ? (
            <TrendingUp className="w-8 h-8 text-green-600" />
          ) : difference < 0 ? (
            <TrendingDown className="w-8 h-8 text-red-600" />
          ) : (
            <Minus className="w-8 h-8 text-gray-500" />
          )}
          <span className="text-3xl font-bold" style={{
            color: difference > 0 ? '#16a34a' : difference < 0 ? '#dc2626' : '#6b7280',
          }}>
            {difference > 0 ? '+' : ''}{difference}
          </span>
        </div>
        <p className="text-sm font-semibold" style={{
          color: difference > 0 ? '#16a34a' : difference < 0 ? '#dc2626' : '#6b7280',
        }}>
          {difference > 0 ? 'تحسن في الأداء' : difference < 0 ? 'تراجع في الأداء' : 'أداء مستقر'}
        </p>
        {preScore > 0 && (
          <p className="text-xs text-gray-500 mt-1">
            نسبة التغير: {improvementPct > 0 ? '+' : ''}{improvementPct.toFixed(1)}%
          </p>
        )}
      </div>

      <div className="border rounded-xl p-4 mb-6" style={{ height: '220px' }}>
        <h3 className="font-bold text-sm mb-2 text-center" style={{ color: primaryColor }}>
          مقارنة مع متوسط الفصل
        </h3>
        <ResponsiveContainer width="100%" height="85%">
          <BarChart data={comparisonData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis domain={[0, testScore]} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Bar dataKey="القبلي" fill="#94a3b8" radius={[4, 4, 0, 0]} />
            <Bar dataKey="البعدي" fill={primaryColor} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="border rounded-xl p-5 mb-6">
        <h3 className="font-bold text-sm mb-4 flex items-center gap-2" style={{ color: primaryColor }}>
          <span className="w-1 h-5 rounded-full inline-block" style={{ backgroundColor: primaryColor }}></span>
          ملخص الأداء
        </h3>
        <table className="w-full text-sm border-collapse">
          <tbody>
            <SummaryRow label="الدرجة القبلية" value={`${preScore} من ${testScore}`} />
            <SummaryRow label="الدرجة البعدية" value={`${postScore} من ${testScore}`} />
            <SummaryRow label="الفرق" value={`${difference > 0 ? '+' : ''}${difference}`}
              valueColor={difference > 0 ? '#16a34a' : difference < 0 ? '#dc2626' : undefined} />
            <SummaryRow label="النسبة المئوية (البعدي)" value={`${postPct.toFixed(1)}%`} />
            <SummaryRow label="المستوى قبل" value={preLevel.label} valueColor={preLevel.color} />
            <SummaryRow label="المستوى بعد" value={postLevel.label} valueColor={postLevel.color} />
            <SummaryRow label="متوسط الفصل (القبلي)" value={classStats.preAverage?.toFixed(2)} />
            <SummaryRow label="متوسط الفصل (البعدي)" value={classStats.postAverage?.toFixed(2)} />
            <SummaryRow
              label="مقارنة بالمتوسط"
              value={
                postScore > classStats.postAverage
                  ? `أعلى من المتوسط بـ ${(postScore - classStats.postAverage).toFixed(1)}`
                  : postScore < classStats.postAverage
                  ? `أقل من المتوسط بـ ${(classStats.postAverage - postScore).toFixed(1)}`
                  : 'يساوي المتوسط'
              }
              valueColor={
                postScore > classStats.postAverage ? '#16a34a' : postScore < classStats.postAverage ? '#dc2626' : undefined
              }
            />
            {rank && <SummaryRow label="الترتيب في الفصل" value={`${rank} من ${classStats.studentCount}`} />}
          </tbody>
        </table>
      </div>

      <div className="border rounded-xl p-5 mb-6">
        <h3 className="font-bold text-sm mb-3 flex items-center gap-2" style={{ color: primaryColor }}>
          <span className="w-1 h-5 rounded-full inline-block" style={{ backgroundColor: primaryColor }}></span>
          التوصيات
        </h3>
        <div className="space-y-2 text-sm text-gray-700">
          {difference > 0 && postPct >= 90 && (
            <RecommendationItem color="#16a34a" text="أداء متميز. يُنصح بتقديم أنشطة إثرائية لتعزيز مهاراته المتفوقة." />
          )}
          {difference > 0 && postPct < 90 && (
            <RecommendationItem color="#16a34a" text="تحسن ملحوظ. يُنصح بالاستمرار في نفس أسلوب التعلم مع التركيز على نقاط الضعف المتبقية." />
          )}
          {difference === 0 && (
            <RecommendationItem color="#d97706" text="الأداء مستقر. يُنصح بتنويع أساليب التدريس وتقديم أنشطة تحفيزية إضافية." />
          )}
          {difference < 0 && (
            <RecommendationItem color="#dc2626" text="تراجع في الأداء. يُنصح بوضع خطة علاجية فردية تشمل دروس تقوية ومتابعة مستمرة." />
          )}
          {postScore < classStats.postAverage && (
            <RecommendationItem color="#d97706" text="الأداء أقل من متوسط الفصل. يُنصح بمتابعة فردية وتقديم دعم إضافي." />
          )}
          {postPct < 50 && (
            <RecommendationItem color="#dc2626" text="يحتاج الطالب إلى خطة علاجية عاجلة مع التنسيق مع ولي الأمر والمرشد الطلابي." />
          )}
          {postPct >= 75 && difference >= 0 && (
            <RecommendationItem color="#16a34a" text="مستوى جيد. يُنصح بتقديم تحديات أكاديمية إضافية للحفاظ على الدافعية." />
          )}
        </div>
      </div>

      <div className="border rounded-xl p-4 mb-6 bg-gray-50">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="font-bold mb-1">ملاحظات المعلم:</p>
            <div className="border border-dashed border-gray-300 rounded p-3 min-h-[60px] bg-white">
            </div>
          </div>
          <div>
            <p className="font-bold mb-1">ملاحظات ولي الأمر:</p>
            <div className="border border-dashed border-gray-300 rounded p-3 min-h-[60px] bg-white">
            </div>
          </div>
        </div>
      </div>

      <ReportFooter template={template} />
    </div>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center bg-white border rounded-lg p-2">
      <p className="text-[10px] text-gray-500">{label}</p>
      <p className="font-semibold text-sm">{value}</p>
    </div>
  );
}

function SummaryRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <tr className="border-b border-gray-100">
      <td className="py-2 pr-3 text-gray-500 font-medium w-1/2">{label}</td>
      <td className="py-2 font-bold" style={valueColor ? { color: valueColor } : {}}>{value}</td>
    </tr>
  );
}

function RecommendationItem({ color, text }: { color: string; text: string }) {
  return (
    <p className="flex items-start gap-2">
      <span className="mt-1 shrink-0" style={{ color }}>●</span>
      {text}
    </p>
  );
}
