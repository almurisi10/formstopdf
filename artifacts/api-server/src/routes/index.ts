import { Router, type IRouter } from "express";
import healthRouter from "./health";
import uploadRouter from "./upload";
import batchesRouter from "./batches";
import studentsRouter from "./students";
import classroomsRouter from "./classrooms";
import dashboardRouter from "./dashboard";
import templatesRouter from "./templates";
import responsesRouter from "./responses";

const router: IRouter = Router();

router.use(healthRouter);
router.use(uploadRouter);
router.use(batchesRouter);
router.use(studentsRouter);
router.use(classroomsRouter);
router.use(dashboardRouter);
router.use(templatesRouter);
router.use(responsesRouter);

export default router;
