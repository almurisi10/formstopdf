import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { microsoftIdentitiesTable } from "./microsoft-identities";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  identityId: integer("identity_id").references(() => microsoftIdentitiesTable.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  category: text("category").notNull(),
  details: text("details"),
  metadata: jsonb("metadata"),
  ipAddress: text("ip_address"),
  severity: text("severity").default("info"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAuditLogSchema = createInsertSchema(auditLogsTable).omit({ id: true, createdAt: true });
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogsTable.$inferSelect;
