import { sql } from "drizzle-orm";
import { pgTable, text, jsonb, boolean, integer } from "drizzle-orm/pg-core";
export const residents = pgTable("residents", {
  key: text().primaryKey(),
  data: jsonb().notNull(),
});
export const villas = pgTable("villas", {
  id: integer().primaryKey(),
  owner: text().notNull(),
  // Preserve the legacy zero-based primary key; the palace (-1) is not a villa.
  villaNumber: integer("villa_number").generatedAlwaysAs(sql`case when id >= 0 then id + 1 end`).unique(),
  ownerId: text("owner_id").generatedAlwaysAs(sql`owner`),
  locked: boolean().notNull().default(false),
});
export const models = pgTable("models", {
  key: text().primaryKey(),
  version: text().notNull().unique(),
  content: text().notNull(),
});
