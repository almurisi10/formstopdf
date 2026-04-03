import { Router, type IRouter } from "express";
import { eq, ilike, and, sql } from "drizzle-orm";
import {
  db,
  studentsTable,
  classroomsTable,
  responsesTable,
} from "@workspace/db";
import {
  ListStudentsQueryParams,
  GetStudentParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/students", async (req, res): Promise<void> => {
  const query = ListStudentsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.classroomId) {
    conditions.push(eq(studentsTable.classroomId, query.data.classroomId));
  }
  if (query.data.batchId) {
    conditions.push(eq(studentsTable.batchId, query.data.batchId));
  }
  if (query.data.search) {
    conditions.push(ilike(studentsTable.name, `%${query.data.search}%`));
  }

  const students = await db
    .select({
      id: studentsTable.id,
      name: studentsTable.name,
      studentNumber: studentsTable.studentNumber,
      email: studentsTable.email,
      classroomId: studentsTable.classroomId,
      className: classroomsTable.name,
      batchId: studentsTable.batchId,
    })
    .from(studentsTable)
    .leftJoin(classroomsTable, eq(studentsTable.classroomId, classroomsTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(studentsTable.name);

  const studentsWithScores = await Promise.all(
    students.map(async (s) => {
      const responses = await db
        .select({
          testType: responsesTable.testType,
          score: responsesTable.score,
        })
        .from(responsesTable)
        .where(eq(responsesTable.studentId, s.id));

      const preResp = responses.find((r) => r.testType === "pre");
      const postResp = responses.find((r) => r.testType === "post");
      const preScore = preResp?.score ?? null;
      const postScore = postResp?.score ?? null;
      const difference =
        preScore != null && postScore != null ? postScore - preScore : null;
      let status: string | null = null;
      if (difference != null) {
        if (difference > 0) status = "improved";
        else if (difference < 0) status = "declined";
        else status = "stable";
      }

      return {
        ...s,
        preScore,
        postScore,
        difference,
        status,
      };
    })
  );

  res.json(studentsWithScores);
});

router.get("/students/:studentId", async (req, res): Promise<void> => {
  const params = GetStudentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [student] = await db
    .select({
      id: studentsTable.id,
      name: studentsTable.name,
      studentNumber: studentsTable.studentNumber,
      email: studentsTable.email,
      classroomId: studentsTable.classroomId,
      className: classroomsTable.name,
      batchId: studentsTable.batchId,
    })
    .from(studentsTable)
    .leftJoin(classroomsTable, eq(studentsTable.classroomId, classroomsTable.id))
    .where(eq(studentsTable.id, params.data.studentId));

  if (!student) {
    res.status(404).json({ error: "الطالب غير موجود" });
    return;
  }

  const responses = await db
    .select({
      id: responsesTable.id,
      studentId: responsesTable.studentId,
      testType: responsesTable.testType,
      score: responsesTable.score,
      totalScore: responsesTable.totalScore,
      answers: responsesTable.answers,
      rawData: responsesTable.rawData,
      responseDate: responsesTable.responseDate,
      batchId: responsesTable.batchId,
    })
    .from(responsesTable)
    .where(eq(responsesTable.studentId, student.id));

  res.json({
    ...student,
    responses: responses.map((r) => ({
      ...r,
      studentName: student.name,
    })),
  });
});

export default router;
