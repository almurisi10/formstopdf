import { pgTable, text, serial, timestamp, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const microsoftIdentitiesTable = pgTable("microsoft_identities", {
  id: serial("id").primaryKey(),
  microsoftId: text("microsoft_id").notNull().unique(),
  displayName: text("display_name"),
  email: text("email"),
  tenantId: text("tenant_id"),
  tenantName: text("tenant_name"),
  accountType: text("account_type"),
  roles: jsonb("roles"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  tokenExpiry: timestamp("token_expiry", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMicrosoftIdentitySchema = createInsertSchema(microsoftIdentitiesTable).omit({ id: true, createdAt: true });
export type InsertMicrosoftIdentity = z.infer<typeof insertMicrosoftIdentitySchema>;
export type MicrosoftIdentity = typeof microsoftIdentitiesTable.$inferSelect;
