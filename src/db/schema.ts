import { boolean, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Wrap } from "@/lib/wrap/types";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  /** End of the paid subscription: exports and share links are open until then. */
  subscribedUntil: timestamp("subscribed_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginTokens = pgTable("login_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  redirectTo: text("redirect_to").notNull().default("/mes-wraps"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * A wrap's slides and computed stats. Never the chat itself: only numbers,
 * names as typed by the user, chosen sentences and photo URLs.
 */
export const wraps = pgTable("wraps", {
  /** Generated in the browser, the same id as the local draft. */
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  title: text("title").notNull(),
  document: jsonb("document").$type<Wrap>().notNull(),
  shareId: text("share_id").unique(),
  shareEnabled: boolean("share_enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per subscription payment. Each completed one adds a period to the user's subscription. */
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** The wrap being exported when the payment started, to send the buyer back to it. */
  wrapId: uuid("wrap_id").references(() => wraps.id, { onDelete: "set null" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  chariowSaleId: text("chariow_sale_id").unique(),
  product: text("product").notNull(),
  amount: integer("amount").notNull(),
  /** pending · completed · failed · abandoned · manual */
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
