import { boolean, integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import type { ExportFormat } from "@/lib/pricing";
import type { Wrap } from "@/lib/wrap/types";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  /** Credits left to spend on new wraps and exports. */
  credits: integer("credits").notNull().default(0),
  /** No longer read: an account's first wrap used to be free. Creating is now free for all, and a credit opens a wrap in full. */
  freeWrapUsed: boolean("free_wrap_used").notNull().default(false),
  /** End of a subscription sold before credits: nothing costs credits until then. */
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
  /** Formats paid for with credits: this wrap can be exported in them for good. */
  unlocked: jsonb("unlocked").$type<ExportFormat[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per payment. A completed one adds its pack's credits to the account. */
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** The wrap being exported when the payment started, to send the buyer back to it. */
  wrapId: uuid("wrap_id").references(() => wraps.id, { onDelete: "set null" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  chariowSaleId: text("chariow_sale_id").unique(),
  product: text("product").notNull(),
  /** No longer written: the format of a single export, sold before credits. */
  format: text("format"),
  amount: integer("amount").notNull(),
  /** Credits the payment adds once it is completed. */
  credits: integer("credits").notNull().default(0),
  /** pending · completed · failed · abandoned · manual */
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Every change of a credit balance, to explain it later. A wrap id appears
 * once per reason, which is what stops a double click from charging twice.
 * The wrap itself may only exist on the buyer's device: no foreign key.
 */
export const creditEvents = pgTable(
  "credit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Credits added (a pack) or taken (negative). Zero for the free first wrap. */
    delta: integer("delta").notNull(),
    /** pack · wrap · images · video · manual */
    reason: text("reason").notNull(),
    wrapId: uuid("wrap_id"),
    paymentId: uuid("payment_id"),
    /** For a wrap opened with a credit: the digest of the data it was made from (see lib/wrap/fingerprint.ts). */
    fingerprint: text("fingerprint"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("credit_events_wrap_reason").on(table.wrapId, table.reason)],
);
