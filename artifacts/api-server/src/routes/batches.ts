import { Router, type IRouter } from "express";
import { eq, desc, sql } from "drizzle-orm";
import {
  db,
  importBatchesTable,
  classroomsTable,
  studentsTable,
  responsesTable,
} from "@workspace/db";
import {
  GetBatchParams,
  DeleteBatchParams,
  SaveBatchMappingParams,
  SaveBatchMappingBody,
  ProcessBatchParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/batches", async (_req, res): Promise<void> => {
  const batches = await db
    .select({
      id: importBatchesTable.id,
      filename: importBatchesTable.filename,
      status: importBatchesTable.status,
      totalRows: importBatchesTable.totalRows,
      createdAt: importBatchesTable.createdAt,
    })
    .from(importBatchesTable)
    .orderBy(desc(importBatchesTable.createdAt));
  res.json(batches);
});

router.get("/batches/:batchId", async (req, res): Promise<void> => {
  const params = GetBatchParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [batch] = await db
    .select()
    .from(importBatchesTable)
    .where(eq(importBatchesTable.id, params.data.batchId));

  if (!batch) {
    res.status(404).json({ error: "الدفعة غير موجودة" });
    return;
  }

  res.json({
    id: batch.id,
    filename: batch.filename,
    status: batch.status,
    totalRows: batch.totalRows,
    columns: batch.columns || [],
    sampleData: batch.sampleData || [],
    mapping: batch.mapping,
    createdAt: batch.createdAt,
  });
});

router.delete("/batches/:batchId", async (req, res): Promise<void> => {
  const params = DeleteBatchParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db
    .delete(importBatchesTable)
    .where(eq(importBatchesTable.id, params.data.batchId));

  res.sendStatus(204);
});

router.put("/batches/:batchId/mapping", async (req, res): Promise<void> => {
  const params = SaveBatchMappingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = SaveBatchMappingBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [batch] = await db
    .update(importBatchesTable)
    .set({
      mapping: body.data as unknown as Record<string, unknown>,
      status: "mapped",
    })
    .where(eq(importBatchesTable.id, params.data.batchId))
    .returning();

  if (!batch) {
    res.status(404).json({ error: "الدفعة غير موجودة" });
    return;
  }

  res.json({
    id: batch.id,
    filename: batch.filename,
    status: batch.status,
    totalRows: batch.totalRows,
    createdAt: batch.createdAt,
  });
});

router.post("/batches/:batchId/process", async (req, res): Promise<void> => {
  const params = ProcessBatchParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [batch] = await db
    .select()
    .from(importBatchesTable)
    .where(eq(importBatchesTable.id, params.data.batchId));

  if (!batch) {
    res.status(404).json({ error: "الدفعة غير موجودة" });
    return;
  }

  const mapping = batch.mapping as Record<string, string> | null;
  if (!mapping || !mapping.studentName || !mapping.className) {
    res.status(400).json({ error: "يجب تحديد تعيين الحقول أولاً" });
    return;
  }

  const rawData = batch.rawData as Record<string, unknown>[] | null;
  if (!rawData || rawData.length === 0) {
    res.status(400).json({ error: "لا توجد بيانات للمعالجة" });
    return;
  }

  const classroomMap = new Map<string, number>();
  const studentMap = new Map<string, number>();
  const warnings: string[] = [];
  let duplicatesFound = 0;
  let missingFields = 0;
  let studentsCreated = 0;
  let responsesCreated = 0;
  let classroomsCreated = 0;

  await db.delete(responsesTable).where(eq(responsesTable.batchId, batch.id));
  await db.delete(studentsTable).where(eq(studentsTable.batchId, batch.id));
  await db.delete(classroomsTable).where(eq(classroomsTable.batchId, batch.id));

  for (const row of rawData) {
    const studentName = String(row[mapping.studentName] || "").trim();
    const className = String(row[mapping.className] || "").trim();

    if (!studentName) {
      missingFields++;
      warnings.push(`صف بدون اسم طالب تم تخطيه`);
      continue;
    }
    if (!className) {
      missingFields++;
      warnings.push(`الطالب "${studentName}" بدون صف`);
    }

    let classroomId: number | undefined;
    if (className) {
      if (!classroomMap.has(className)) {
        const [classroom] = await db
          .insert(classroomsTable)
          .values({ name: className, batchId: batch.id })
          .returning();
        classroomMap.set(className, classroom.id);
        classroomsCreated++;
      }
      classroomId = classroomMap.get(className);
    }

    const studentNumber = mapping.studentNumber
      ? String(row[mapping.studentNumber] || "").trim() || null
      : null;
    const email = mapping.email
      ? String(row[mapping.email] || "").trim() || null
      : null;

    const studentKey = `${studentName}||${className}||${studentNumber || ""}`;

    let studentId: number;
    if (studentMap.has(studentKey)) {
      studentId = studentMap.get(studentKey)!;
    } else {
      const [student] = await db
        .insert(studentsTable)
        .values({
          name: studentName,
          studentNumber,
          email,
          classroomId: classroomId ?? null,
          batchId: batch.id,
        })
        .returning();
      studentId = student.id;
      studentMap.set(studentKey, studentId);
      studentsCreated++;
    }

    let testType: string | null = null;
    if (mapping.testType) {
      const rawType = String(row[mapping.testType] || "").trim();
      if (rawType) {
        const lower = rawType.toLowerCase();
        if (lower.includes("قبلي") || lower.includes("pre")) {
          testType = "pre";
        } else if (lower.includes("بعدي") || lower.includes("post")) {
          testType = "post";
        } else {
          testType = rawType;
        }
      }
    }

    if (!testType && mapping.preTestValue && mapping.postTestValue) {
      const preVal = row[mapping.preTestValue];
      const postVal = row[mapping.postTestValue];
      if (preVal != null && String(preVal).trim() !== "") {
        const preScore = parseFloat(String(preVal));
        if (!isNaN(preScore)) {
          await db.insert(responsesTable).values({
            studentId,
            testType: "pre",
            score: preScore,
            totalScore: mapping.totalScore
              ? parseFloat(String(row[mapping.totalScore] || "100")) || 100
              : 100,
            rawData: row as unknown as Record<string, unknown>,
            batchId: batch.id,
            responseDate: mapping.responseDate
              ? new Date(String(row[mapping.responseDate]))
              : null,
          });
          responsesCreated++;
        }
      }
      if (postVal != null && String(postVal).trim() !== "") {
        const postScore = parseFloat(String(postVal));
        if (!isNaN(postScore)) {
          await db.insert(responsesTable).values({
            studentId,
            testType: "post",
            score: postScore,
            totalScore: mapping.totalScore
              ? parseFloat(String(row[mapping.totalScore] || "100")) || 100
              : 100,
            rawData: row as unknown as Record<string, unknown>,
            batchId: batch.id,
            responseDate: mapping.responseDate
              ? new Date(String(row[mapping.responseDate]))
              : null,
          });
          responsesCreated++;
        }
      }
    } else {
      const score = mapping.score
        ? parseFloat(String(row[mapping.score] || "")) || null
        : null;
      const totalScore = mapping.totalScore
        ? parseFloat(String(row[mapping.totalScore] || "100")) || 100
        : 100;

      await db.insert(responsesTable).values({
        studentId,
        testType,
        score,
        totalScore,
        rawData: row as unknown as Record<string, unknown>,
        batchId: batch.id,
        responseDate: mapping.responseDate
          ? new Date(String(row[mapping.responseDate]))
          : null,
      });
      responsesCreated++;
    }
  }

  await db
    .update(importBatchesTable)
    .set({ status: "processed" })
    .where(eq(importBatchesTable.id, batch.id));

  res.json({
    success: true,
    studentsCreated,
    responsesCreated,
    classroomsCreated,
    warnings: [...new Set(warnings)].slice(0, 20),
    duplicatesFound,
    missingFields,
  });
});

export default router;
