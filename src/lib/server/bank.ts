import { asc, eq, sql } from "drizzle-orm";
import { bankQuestions } from "@/db/schema";
import type { BankQuestion } from "@/lib/wrap/bank";
import type { QuizStep } from "@/lib/wrap/quiz";
import { db } from "./db";

/* The question bank, kept by the team (see lib/wrap/bank.ts). */

const columns = { id: bankQuestions.id, step: bankQuestions.step, position: bankQuestions.position, inDefault: bankQuestions.inDefault };

/** Every question of the bank, in order. */
export async function bankList(): Promise<BankQuestion[]> {
  return db().select(columns).from(bankQuestions).orderBy(asc(bankQuestions.position), asc(bankQuestions.createdAt));
}

/** The ready-made wrap's questions, in order. */
export async function defaultQuestions(): Promise<BankQuestion[]> {
  return (await bankList()).filter((q) => q.inDefault);
}

export async function bankQuestion(id: string): Promise<BankQuestion | null> {
  const [row] = await db().select(columns).from(bankQuestions).where(eq(bankQuestions.id, id)).limit(1);
  return row ?? null;
}

/** Adds a question at the end of the bank. */
export async function addBankQuestion(step: QuizStep, inDefault: boolean) {
  const [{ next }] = await db()
    .select({ next: sql<number>`coalesce(max(${bankQuestions.position}) + 1, 0)::int` })
    .from(bankQuestions);
  await db().insert(bankQuestions).values({ step, inDefault, position: next });
}

export async function updateBankQuestion(id: string, step: QuizStep, inDefault: boolean) {
  await db().update(bankQuestions).set({ step, inDefault, updatedAt: new Date() }).where(eq(bankQuestions.id, id));
}

export async function setBankDefault(id: string, inDefault: boolean) {
  await db().update(bankQuestions).set({ inDefault, updatedAt: new Date() }).where(eq(bankQuestions.id, id));
}

export async function deleteBankQuestion(id: string) {
  await db().delete(bankQuestions).where(eq(bankQuestions.id, id));
}

/** Swaps a question with the one above or below it, renumbering the bank so positions stay 0, 1, 2… */
export async function moveBankQuestion(id: string, direction: -1 | 1) {
  const list = await bankList();
  const from = list.findIndex((q) => q.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= list.length) return;
  [list[from], list[to]] = [list[to], list[from]];
  await Promise.all(list.map((q, position) => (q.position === position ? null : db().update(bankQuestions).set({ position }).where(eq(bankQuestions.id, q.id)))));
}
