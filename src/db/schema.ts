import { pgTable, text, jsonb, integer } from "drizzle-orm/pg-core";
export const residents = pgTable("residents", {
  key: text().primaryKey(),
  data: jsonb().notNull(),
});
export const villas = pgTable("villas", {
  id: integer().primaryKey(),
  owner: text().notNull(),
});
export const models = pgTable("models", {
  key: text().primaryKey(),
  version: text().notNull().unique(),
  content: text().notNull(),
});
