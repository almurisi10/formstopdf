import { pgTable, text, serial, integer, timestamp, boolean, jsonb } from "drizzle-orm/pg-core";
import { microsoftIdentitiesTable } from "./microsoft-identities";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const connectedSourcesTable = pgTable("connected_sources", {
  id: serial("id").primaryKey(),
  identityId: integer("identity_id").references(() => microsoftIdentitiesTable.id, { onDelete: "cascade" }),
  sourceType: text("source_type").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  driveId: text("drive_id"),
  itemId: text("item_id"),
  siteId: text("site_id"),
  webUrl: text("web_url"),
  lastModified: timestamp("last_modified", { withTimezone: true }),
  syncStatus: text("sync_status").default("not_synced"),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  metadata: jsonb("metadata"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertConnectedSourceSchema = createInsertSchema(connectedSourcesTable).omit({ id: true, createdAt: true });
export type InsertConnectedSource = z.infer<typeof insertConnectedSourceSchema>;
export type ConnectedSource = typeof connectedSourcesTable.$inferSelect;
