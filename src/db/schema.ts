import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import type { ExportFormat } from "@/lib/pricing";
import type { BuilderDraft } from "@/lib/wrap/builder";
import type { QuizDefinition, QuizStep } from "@/lib/wrap/quiz";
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
  /** The 6-digit code sent with the link, hashed: typed on the page where sign-in started. */
  codeHash: text("code_hash"),
  /** Wrong codes typed for this e-mail: the code stops working after a few. */
  attempts: integer("attempts").notNull().default(0),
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
    /** reason "link": a wrap made from a business's link, paid by its pass (the account is the business's). */
    linkId: uuid("link_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("credit_events_wrap_reason").on(table.wrapId, table.reason), index("credit_events_user_reason").on(table.userId, table.reason, table.createdAt)],
);

/*
 * WrapCraft Pro: a business (an event organiser, a brand) pays a monthly pass
 * and gets private links, each with its QR code, to a wrap. The people who
 * open a link make the wrap without an account, see every slide and export it
 * in every format: the pass pays, up to a number of wraps a month. The
 * business only ever sees counts, never who made a wrap or what they typed.
 */

export const businessAccounts = pgTable("business_accounts", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** Shown to the audience: "Proposé par …". */
  name: text("name").notNull().default(""),
  logoUrl: text("logo_url"),
  /** End of the pass: links work until then. Always worked out from business_passes (syncPlan), never set by hand. */
  planUntil: timestamp("plan_until", { withTimezone: true }),
  /** When the pass's last reminder e-mail was sent, so it goes once per pass. */
  remindedAt: timestamp("reminded_at", { withTimezone: true }),
  /** The prepared wraps made for this business only (e.g. "devfest"): it sees them, edits them and makes links to them. Set in the database. */
  reservedWraps: text("reserved_wraps").array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A business's private link to a wrap: /l/{slug}. */
export const links = pgTable("links", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Random and long enough not to be guessed. */
  slug: text("slug").notNull().unique(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => businessAccounts.userId, { onDelete: "cascade" }),
  title: text("title").notNull(),
  /** A wrap type of the catalogue ("devfest", "basket"…) or "custom:{id}" for a custom wrap. */
  kind: text("kind").notNull(),
  active: boolean("active").notNull().default(true),
  /** Shown to everyone in « À l'affiche » while the link is open (active, pass running, wraps left). */
  listed: boolean("listed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Every stretch of Pro pass a business got, one row each: from a payment, or
 * given by the team. The pass runs while one of them covers the moment; it
 * ends early when stopped (`endedAt`: access revoked on Chariow, or stopped
 * by the team). Kept for good, so every day of pass can be traced.
 */
export const businessPasses = pgTable(
  "business_passes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => businessAccounts.userId, { onDelete: "cascade" }),
    /** The payment that bought it; null when given by the team. One stretch per payment. */
    paymentId: uuid("payment_id")
      .unique()
      .references(() => payments.id),
    /** "payment" | "team" | "before-ledger" (passes bought before this table). */
    source: text("source").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    /** Set when the stretch stopped before endsAt. */
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** Why it stopped early: "revoked" (Chariow) | "team". */
    endReason: text("end_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("business_passes_user_idx").on(t.userId)],
);

/** What a business asked for in a custom wrap, then the quiz made from it once reviewed. */
export type CustomRequest = {
  event: string;
  questions: { title: string; answers: string[]; open: boolean }[];
  colors: string[];
  logoUrl: string;
  notes: string;
};

/**
 * A wrap of one business. Either requested, then reviewed and published by an
 * admin (origin "request"), or composed by the business itself from the
 * question bank (origin "builder": published at once, its draft kept to edit it).
 */
export const customWraps = pgTable("custom_wraps", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => businessAccounts.userId, { onDelete: "cascade" }),
  /** request · builder */
  origin: text("origin").notNull().default("request"),
  /** requested · published · rejected */
  status: text("status").notNull().default("requested"),
  request: jsonb("request").$type<CustomRequest>().notNull(),
  /** A builder wrap as the business composed it: what its editor opens. */
  draft: jsonb("draft").$type<BuilderDraft>(),
  definition: jsonb("definition").$type<QuizDefinition>(),
  /** A word to the business when the request is turned down. */
  reply: text("reply"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});

/** A link's counts for one month ("2026-12"). Nothing about who. */
export const linkCounts = pgTable(
  "link_counts",
  {
    linkId: uuid("link_id")
      .notNull()
      .references(() => links.id, { onDelete: "cascade" }),
    period: text("period").notNull(),
    visits: integer("visits").notNull().default(0),
    created: integer("created").notNull().default(0),
    exports: integer("exports").notNull().default(0),
    shares: integer("shares").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.linkId, table.period] })],
);

/** How many people picked each option of a link's quiz. A typed answer counts as "own", without its words. */
export const linkAnswers = pgTable(
  "link_answers",
  {
    linkId: uuid("link_id")
      .notNull()
      .references(() => links.id, { onDelete: "cascade" }),
    questionKey: text("question_key").notNull(),
    optionId: text("option_id").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.linkId, table.questionKey, table.optionId] })],
);

/**
 * The question bank: questions written by the team, which a business picks
 * from to compose its own wrap. `{event}` in a question's texts becomes the
 * event's name. A wrap keeps a copy of the questions it was made from, so
 * changing or deleting one here never changes a wrap already made.
 */
export const bankQuestions = pgTable("bank_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** The question as the quiz uses it. Its key never changes: answers are counted under it. */
  step: jsonb("step").$type<QuizStep>().notNull(),
  /** Order in the bank, and in the default wrap. */
  position: integer("position").notNull().default(0),
  /** Part of the ready-made wrap a business starts from. */
  inDefault: boolean("in_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
