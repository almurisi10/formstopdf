import { Router, type IRouter } from "express";
import { sql, desc, isNull, eq } from "drizzle-orm";
import {
  db,
  studentsTable,
  responsesTable,
  classroomsTable,
  importBatchesTable,
} from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const [studentCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentsTable);
  const [responseCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(responsesTable);
  const [classroomCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(classroomsTable);
  const [batchCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(importBatchesTable);

  const totalStudents = studentCount?.count ?? 0;
  const totalResponses = responseCount?.count ?? 0;

  const studentsWithBothTests = await db
    .select({ count: sql<number>`count(DISTINCT r1.student_id)::int` })
    .from(
      sql`responses r1 INNER JOIN responses r2 ON r1.student_id = r2.student_id AND r1.test_type = 'pre' AND r2.test_type = 'post'`
    );

  const completionRate =
    totalStudents > 0
      ? Math.round(
          ((studentsWithBothTests[0]?.count ?? 0) / totalStudents) * 100 * 10
        ) / 10
      : 0;

  const [needsReview] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(isNull(studentsTable.classroomId));

  res.json({
    totalStudents,
    totalResponses,
    totalClassrooms: classroomCount?.count ?? 0,
    totalBatches: batchCount?.count ?? 0,
    completionRate,
    studentsNeedingReview: needsReview?.count ?? 0,
    duplicateStudents: 0,
  });
});

router.get("/dashboard/recent-batches", async (_req, res): Promise<void> => {
  const batches = await db
    .select({
      id: importBatchesTable.id,
      filename: importBatchesTable.filename,
      status: importBatchesTable.status,
      totalRows: importBatchesTable.totalRows,
      createdAt: importBatchesTable.createdAt,
    })
    .from(importBatchesTable)
    .orderBy(desc(importBatchesTable.createdAt))
    .limit(5);
  res.json(batches);
});

router.get("/dashboard/warnings", async (_req, res): Promise<void> => {
  const warnings: Array<{
    id: string;
    type: string;
    message: string;
    severity: string;
    details: string | null;
  }> = [];

  const [noClass] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(isNull(studentsTable.classroomId));

  if ((noClass?.count ?? 0) > 0) {
    warnings.push({
      id: "no-class",
      type: "missing_data",
      message: `يوجد ${noClass?.count} طالب بدون صف محدد`,
      severity: "warning",
      details: null,
    });
  }

  const [noNumber] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(isNull(studentsTable.studentNumber));

  if ((noNumber?.count ?? 0) > 0) {
    warnings.push({
      id: "no-number",
      type: "missing_data",
      message: `يوجد ${noNumber?.count} طالب بدون رقم شخصي`,
      severity: "info",
      details: null,
    });
  }

  const [pendingBatches] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(importBatchesTable)
    .where(eq(importBatchesTable.status, "parsed"));

  if ((pendingBatches?.count ?? 0) > 0) {
    warnings.push({
      id: "pending-batches",
      type: "pending",
      message: `يوجد ${pendingBatches?.count} دفعة بانتظار المعالجة`,
      severity: "info",
      details: null,
    });
  }

  res.json(warnings);
});

export default router;
