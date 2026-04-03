import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, reportTemplatesTable } from "@workspace/db";
import { UpdateReportTemplateBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/report-template", async (_req, res): Promise<void> => {
  let [template] = await db.select().from(reportTemplatesTable).limit(1);

  if (!template) {
    [template] = await db
      .insert(reportTemplatesTable)
      .values({
        name: "default",
        schoolName: "المدرسة",
        directorName: "مدير المدرسة",
        teacherName: "المعلم",
        title: "تحليل نتائج الاختبار القبلي والبعدي",
        subtitle: null,
        academicYear: "١٤٤٧هـ",
        semester: "الفصل الدراسي الثاني",
        subject: "الرياضيات",
        stage: null,
        primaryColor: "#1a5276",
        secondaryColor: "#c8a951",
        footer: "موقع نماذج تعليمية",
        testScore: 100,
        showAnalysis: true,
        showRawText: true,
        fileNamePattern: "{studentName}",
        folderNamePattern: "{className}",
        educationAdmin: "الإدارة العامة للتعليم",
        region: "بالمنطقة الشرقية",
      })
      .returning();
  }

  res.json(template);
});

router.put("/report-template", async (req, res): Promise<void> => {
  const body = UpdateReportTemplateBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  let [existing] = await db.select().from(reportTemplatesTable).limit(1);

  if (!existing) {
    [existing] = await db
      .insert(reportTemplatesTable)
      .values({
        name: "default",
        ...body.data,
      } as typeof reportTemplatesTable.$inferInsert)
      .returning();
  } else {
    const updateData: Record<string, unknown> = {};
    const d = body.data;
    if (d.schoolName !== undefined) updateData.schoolName = d.schoolName;
    if (d.directorName !== undefined) updateData.directorName = d.directorName;
    if (d.teacherName !== undefined) updateData.teacherName = d.teacherName;
    if (d.title !== undefined) updateData.title = d.title;
    if (d.subtitle !== undefined) updateData.subtitle = d.subtitle;
    if (d.academicYear !== undefined) updateData.academicYear = d.academicYear;
    if (d.semester !== undefined) updateData.semester = d.semester;
    if (d.subject !== undefined) updateData.subject = d.subject;
    if (d.stage !== undefined) updateData.stage = d.stage;
    if (d.logoUrl !== undefined) updateData.logoUrl = d.logoUrl;
    if (d.primaryColor !== undefined) updateData.primaryColor = d.primaryColor;
    if (d.secondaryColor !== undefined) updateData.secondaryColor = d.secondaryColor;
    if (d.footer !== undefined) updateData.footer = d.footer;
    if (d.confidentialityNote !== undefined) updateData.confidentialityNote = d.confidentialityNote;
    if (d.testScore !== undefined) updateData.testScore = d.testScore;
    if (d.showAnalysis !== undefined) updateData.showAnalysis = d.showAnalysis;
    if (d.showRawText !== undefined) updateData.showRawText = d.showRawText;
    if (d.fileNamePattern !== undefined) updateData.fileNamePattern = d.fileNamePattern;
    if (d.folderNamePattern !== undefined) updateData.folderNamePattern = d.folderNamePattern;
    if (d.educationAdmin !== undefined) updateData.educationAdmin = d.educationAdmin;
    if (d.region !== undefined) updateData.region = d.region;

    [existing] = await db
      .update(reportTemplatesTable)
      .set(updateData)
      .where(eq(reportTemplatesTable.id, existing.id))
      .returning();
  }

  res.json(existing);
});

export default router;
