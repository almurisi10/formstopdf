import { pgTable, text, serial, integer, real, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { studentsTable } from "./students";
import { importBatchesTable } from "./import-batches";

export const responsesTable = pgTable("responses", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").references(() => studentsTable.id, { onDelete: "cascade" }).notNull(),
  testType: text("test_type"),
  score: real("score"),
  totalScore: real("total_score"),
  answers: jsonb("answers"),
  rawData: jsonb("raw_data"),
  responseDate: timestamp("response_date", { withTimezone: true }),
  batchId: integer("batch_id").references(() => importBatchesTable.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertResponseSchema = createInsertSchema(responsesTable).omit({ id: true, createdAt: true });
export type InsertResponse = z.infer<typeof insertResponseSchema>;
export type Response = typeof responsesTable.$inferSelect;
