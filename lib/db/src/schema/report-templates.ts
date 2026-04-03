import { pgTable, text, serial, real, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reportTemplatesTable = pgTable("report_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().default("default"),
  schoolName: text("school_name"),
  directorName: text("director_name"),
  teacherName: text("teacher_name"),
  title: text("title"),
  subtitle: text("subtitle"),
  academicYear: text("academic_year"),
  semester: text("semester"),
  subject: text("subject"),
  stage: text("stage"),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").notNull().default("#1a5276"),
  secondaryColor: text("secondary_color"),
  footer: text("footer"),
  confidentialityNote: text("confidentiality_note"),
  testScore: real("test_score").notNull().default(100),
  showAnalysis: boolean("show_analysis").notNull().default(true),
  showRawText: boolean("show_raw_text").notNull().default(true),
  fileNamePattern: text("file_name_pattern").notNull().default("{studentName}"),
  folderNamePattern: text("folder_name_pattern").notNull().default("{className}"),
  educationAdmin: text("education_admin"),
  region: text("region"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertReportTemplateSchema = createInsertSchema(reportTemplatesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReportTemplate = z.infer<typeof insertReportTemplateSchema>;
export type ReportTemplate = typeof reportTemplatesTable.$inferSelect;
