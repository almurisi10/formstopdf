import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import {
  db,
  responsesTable,
  studentsTable,
} from "@workspace/db";
import { ListResponsesQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/responses", async (req, res): Promise<void> => {
  const query = ListResponsesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.studentId) {
    conditions.push(eq(responsesTable.studentId, query.data.studentId));
  }
  if (query.data.classroomId) {
    conditions.push(eq(studentsTable.classroomId, query.data.classroomId));
  }
  if (query.data.testType) {
    conditions.push(eq(responsesTable.testType, query.data.testType));
  }
  if (query.data.batchId) {
    conditions.push(eq(responsesTable.batchId, query.data.batchId));
  }

  const responses = await db
    .select({
      id: responsesTable.id,
      studentId: responsesTable.studentId,
      studentName: studentsTable.name,
      testType: responsesTable.testType,
      score: responsesTable.score,
      totalScore: responsesTable.totalScore,
      answers: responsesTable.answers,
      rawData: responsesTable.rawData,
      responseDate: responsesTable.responseDate,
      batchId: responsesTable.batchId,
    })
    .from(responsesTable)
    .innerJoin(studentsTable, eq(responsesTable.studentId, studentsTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(responsesTable.id);

  res.json(responses);
});

export default router;
