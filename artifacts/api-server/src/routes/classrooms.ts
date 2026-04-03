import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import {
  db,
  classroomsTable,
  studentsTable,
  responsesTable,
} from "@workspace/db";
import {
  ListClassroomsQueryParams,
  GetClassComparisonParams,
  GetClassStatsParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/classrooms", async (req, res): Promise<void> => {
  const query = ListClassroomsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.batchId) {
    conditions.push(eq(classroomsTable.batchId, query.data.batchId));
  }

  const classrooms = await db
    .select({
      id: classroomsTable.id,
      name: classroomsTable.name,
      batchId: classroomsTable.batchId,
    })
    .from(classroomsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(classroomsTable.name);

  const result = await Promise.all(
    classrooms.map(async (c) => {
      const [countResult] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(studentsTable)
        .where(eq(studentsTable.classroomId, c.id));
      return {
        ...c,
        batchId: c.batchId ?? 0,
        studentCount: countResult?.count ?? 0,
      };
    })
  );

  res.json(result);
});

function computeStats(
  classId: number,
  className: string,
  studentData: Array<{
    id: number;
    name: string;
    studentNumber: string | null;
    preScore: number | null;
    postScore: number | null;
  }>
) {
  const withBoth = studentData.filter(
    (s) => s.preScore != null && s.postScore != null
  );

  const preScores = withBoth.map((s) => s.preScore!);
  const postScores = withBoth.map((s) => s.postScore!);
  const differences = withBoth.map((s) => s.postScore! - s.preScore!);

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  const median = (arr: number[]) => {
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  const stdDev = (arr: number[]) => {
    if (arr.length === 0) return 0;
    const mean = avg(arr);
    const variance =
      arr.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / arr.length;
    return Math.sqrt(variance);
  };

  const improvedCount = differences.filter((d) => d > 0).length;
  const declinedCount = differences.filter((d) => d < 0).length;
  const stableCount = differences.filter((d) => d === 0).length;

  const highestImprovement =
    differences.length > 0 ? Math.max(...differences) : 0;
  const biggestDecline =
    differences.length > 0 ? Math.min(...differences) : 0;

  const bestStudent = withBoth.find(
    (s) => s.postScore! - s.preScore! === highestImprovement
  );
  const worstStudent = withBoth.find(
    (s) => s.postScore! - s.preScore! === biggestDecline
  );

  const preAverage = Math.round(avg(preScores) * 10) / 10;
  const postAverage = Math.round(avg(postScores) * 10) / 10;

  return {
    classId,
    className,
    studentCount: studentData.length,
    preAverage,
    postAverage,
    improvementRate: Math.round((postAverage - preAverage) * 10) / 10,
    beneficiaryPercentage:
      withBoth.length > 0
        ? Math.round((improvedCount / withBoth.length) * 100 * 10) / 10
        : 0,
    preMedian: Math.round(median(preScores) * 10) / 10,
    postMedian: Math.round(median(postScores) * 10) / 10,
    stdDeviation: Math.round(stdDev(differences) * 10) / 10,
    highestImprovement,
    biggestDecline,
    highestImprovementStudent: bestStudent?.name ?? null,
    biggestDeclineStudent: worstStudent?.name ?? null,
    improvedCount,
    declinedCount,
    stableCount,
  };
}

async function getStudentDataForClass(classId: number) {
  const students = await db
    .select({
      id: studentsTable.id,
      name: studentsTable.name,
      studentNumber: studentsTable.studentNumber,
    })
    .from(studentsTable)
    .where(eq(studentsTable.classroomId, classId))
    .orderBy(studentsTable.name);

  return Promise.all(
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

      return {
        id: s.id,
        name: s.name,
        studentNumber: s.studentNumber,
        preScore: preResp?.score ?? null,
        postScore: postResp?.score ?? null,
      };
    })
  );
}

router.get("/classrooms/:classId/stats", async (req, res): Promise<void> => {
  const params = GetClassStatsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [classroom] = await db
    .select()
    .from(classroomsTable)
    .where(eq(classroomsTable.id, params.data.classId));

  if (!classroom) {
    res.status(404).json({ error: "الصف غير موجود" });
    return;
  }

  const studentData = await getStudentDataForClass(classroom.id);
  const stats = computeStats(classroom.id, classroom.name, studentData);

  res.json(stats);
});

router.get(
  "/classrooms/:classId/comparison",
  async (req, res): Promise<void> => {
    const params = GetClassComparisonParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [classroom] = await db
      .select()
      .from(classroomsTable)
      .where(eq(classroomsTable.id, params.data.classId));

    if (!classroom) {
      res.status(404).json({ error: "الصف غير موجود" });
      return;
    }

    const studentData = await getStudentDataForClass(classroom.id);
    const stats = computeStats(classroom.id, classroom.name, studentData);

    const students = studentData
      .map((s) => {
        const difference =
          s.preScore != null && s.postScore != null
            ? s.postScore - s.preScore
            : 0;
        let status = "stable";
        if (difference > 0) status = "improved";
        else if (difference < 0) status = "declined";
        return {
          id: s.id,
          name: s.name,
          studentNumber: s.studentNumber,
          preScore: s.preScore,
          postScore: s.postScore,
          difference,
          status,
        };
      })
      .sort((a, b) => b.difference - a.difference);

    res.json({
      classId: classroom.id,
      className: classroom.name,
      stats,
      students,
    });
  }
);

router.get("/comparison/all", async (req, res): Promise<void> => {
  const { batchId } = req.query;
  const conditions = [];
  if (batchId) {
    conditions.push(eq(classroomsTable.batchId, Number(batchId)));
  }

  const classrooms = await db
    .select()
    .from(classroomsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(classroomsTable.name);

  const result = await Promise.all(
    classrooms.map(async (c) => {
      const studentData = await getStudentDataForClass(c.id);
      const stats = computeStats(c.id, c.name, studentData);
      const students = studentData
        .map((s) => {
          const difference =
            s.preScore != null && s.postScore != null
              ? s.postScore - s.preScore
              : 0;
          let status = "stable";
          if (difference > 0) status = "improved";
          else if (difference < 0) status = "declined";
          return {
            id: s.id,
            name: s.name,
            studentNumber: s.studentNumber,
            preScore: s.preScore,
            postScore: s.postScore,
            difference,
            status,
          };
        })
        .sort((a, b) => b.difference - a.difference);
      return { classId: c.id, className: c.name, stats, students };
    })
  );

  res.json(result);
});

export default router;
