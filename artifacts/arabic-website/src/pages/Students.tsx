import React, { useState } from "react";
import { useListStudents, useListClassrooms } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, ArrowUp, ArrowDown, Minus } from "lucide-react";

export default function Students() {
  const [searchTerm, setSearchTerm] = useState("");
  const [classroomId, setClassroomId] = useState<string>("all");
  
  const { data: classrooms } = useListClassrooms();
  const { data: students, isLoading } = useListStudents({
    search: searchTerm || undefined,
    classroomId: classroomId !== "all" ? parseInt(classroomId) : undefined
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">سجل الطلاب</h1>
        <p className="text-muted-foreground mt-1">عرض وتحليل نتائج الطلاب بالتفصيل</p>
      </div>

      <Card className="border-border/50 shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input 
                placeholder="بحث باسم الطالب أو الرقم الأكاديمي..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-4 pr-10"
              />
            </div>
            <div className="w-full md:w-64">
              <Select value={classroomId} onValueChange={setClassroomId}>
                <SelectTrigger>
                  <SelectValue placeholder="كل الفصول" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الفصول</SelectItem>
                  {classrooms?.map(c => (
                    <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="font-bold">الطالب</TableHead>
                  <TableHead className="font-bold">الفصل</TableHead>
                  <TableHead className="font-bold text-center">الاختبار القبلي</TableHead>
                  <TableHead className="font-bold text-center">الاختبار البعدي</TableHead>
                  <TableHead className="font-bold text-center">الفرق</TableHead>
                  <TableHead className="font-bold">الحالة</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-12 mx-auto" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-12 mx-auto" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16 mx-auto" /></TableCell>
                      <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                    </TableRow>
                  ))
                ) : students && students.length > 0 ? (
                  students.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{student.name}</p>
                          {student.studentNumber && (
                            <p className="text-xs text-muted-foreground">{student.studentNumber}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{student.className}</TableCell>
                      <TableCell className="text-center font-medium text-muted-foreground">
                        {student.preScore !== null && student.preScore !== undefined ? student.preScore : '-'}
                      </TableCell>
                      <TableCell className="text-center font-medium">
                        {student.postScore !== null && student.postScore !== undefined ? student.postScore : '-'}
                      </TableCell>
                      <TableCell className="text-center">
                        {student.difference !== null && student.difference !== undefined ? (
                          <span className={`font-bold inline-flex items-center justify-center gap-1 ${
                            student.difference > 0 ? 'text-green-600' : 
                            student.difference < 0 ? 'text-red-600' : 'text-gray-500'
                          }`}>
                            {student.difference > 0 ? '+' : ''}{student.difference}
                          </span>
                        ) : '-'}
                      </TableCell>
                      <TableCell>
                        <StudentStatusBadge status={student.status} />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      لا توجد بيانات مطابقة
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StudentStatusBadge({ status }: { status?: string | null }) {
  if (!status) return <span className="text-muted-foreground">-</span>;
  
  if (status === 'improved' || status === 'تحسن') {
    return (
      <Badge className="bg-green-100 text-green-800 hover:bg-green-100 border-green-200 gap-1">
        <ArrowUp className="w-3 h-3" /> تحسن
      </Badge>
    );
  }
  
  if (status === 'declined' || status === 'تراجع') {
    return (
      <Badge className="bg-red-100 text-red-800 hover:bg-red-100 border-red-200 gap-1">
        <ArrowDown className="w-3 h-3" /> تراجع
      </Badge>
    );
  }
  
  return (
    <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100 border-gray-200 gap-1">
      <Minus className="w-3 h-3" /> مستقر
    </Badge>
  );
}
