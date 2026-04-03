import React, { useState } from "react";
import { Link } from "wouter";
import { useListClassrooms } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Users, BarChart3, ChevronLeft, School } from "lucide-react";

export default function Classrooms() {
  const [searchTerm, setSearchTerm] = useState("");
  const { data: classrooms, isLoading } = useListClassrooms();

  const filteredClassrooms = classrooms?.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">الفصول الدراسية</h1>
          <p className="text-muted-foreground mt-1">عرض وتحليل نتائج الفصول المقارنة</p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 bg-card p-4 border rounded-xl shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="بحث عن فصل..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-4 pr-10"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Card key={i} className="overflow-hidden">
              <CardHeader className="pb-2">
                <Skeleton className="h-6 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredClassrooms && filteredClassrooms.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredClassrooms.map(classroom => (
            <Card key={classroom.id} className="overflow-hidden border-border/50 hover:shadow-md hover:border-primary/30 transition-all group">
              <CardHeader className="bg-muted/30 border-b pb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-xl flex items-center gap-2">
                      <School className="w-5 h-5 text-primary" />
                      {classroom.name}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {classroom.studentCount} طالب
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="p-4 bg-background">
                  <div className="flex gap-2">
                    <Link href={`/classrooms/${classroom.id}`} className="flex-1">
                      <Button variant="default" className="w-full gap-2 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                        <BarChart3 className="w-4 h-4" />
                        التحليل والتقارير
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-card border rounded-xl shadow-sm">
          <School className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-foreground mb-2">لا توجد فصول</h3>
          <p className="text-muted-foreground max-w-md mx-auto">
            لم يتم العثور على فصول دراسية تطابق بحثك. قم باستيراد بيانات لإنشاء فصول جديدة.
          </p>
          {searchTerm && (
            <Button variant="link" onClick={() => setSearchTerm("")} className="mt-4">
              مسح البحث
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
