import { pgTable, text, jsonb, boolean, integer } from "drizzle-orm/pg-core";
export const residents = pgTable("residents", {
  key: text().primaryKey(),
  data: jsonb().notNull(),
});
export const villas = pgTable("villas", {
  id: integer().primaryKey(),
  owner: text().notNull(),
  locked: boolean().notNull().default(false),
});
export const models = pgTable("models", {
  key: text().primaryKey(),
  version: text().notNull().unique(),
  content: text().notNull(),
});
