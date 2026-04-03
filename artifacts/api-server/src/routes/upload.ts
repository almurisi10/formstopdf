import { Router, type IRouter } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { db, importBatchesTable } from "@workspace/db";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv",
    ];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls|csv)$/i)) {
      cb(null, true);
    } else {
      cb(new Error("نوع الملف غير مدعوم. يرجى رفع ملف Excel (.xlsx, .xls) أو CSV."));
    }
  },
});

const router: IRouter = Router();

router.post("/upload", upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "لم يتم رفع أي ملف" });
    return;
  }

  const workbook = XLSX.read(req.file.buffer, { type: "buffer", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    res.status(400).json({ error: "الملف لا يحتوي على أي ورقة عمل" });
    return;
  }

  const sheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "" }) as Record<string, unknown>[];

  if (jsonData.length === 0) {
    res.status(400).json({ error: "الملف لا يحتوي على بيانات" });
    return;
  }

  const columns = Object.keys(jsonData[0] || {});
  const sampleData = jsonData.slice(0, 5);

  const [batch] = await db
    .insert(importBatchesTable)
    .values({
      filename: req.file.originalname,
      status: "parsed",
      totalRows: jsonData.length,
      columns: columns as unknown as Record<string, unknown>,
      sampleData: sampleData as unknown as Record<string, unknown>,
      rawData: jsonData as unknown as Record<string, unknown>,
    })
    .returning();

  res.status(201).json({
    id: batch.id,
    filename: batch.filename,
    status: batch.status,
    totalRows: batch.totalRows,
    columns,
    sampleData,
    createdAt: batch.createdAt,
  });
});

export default router;
