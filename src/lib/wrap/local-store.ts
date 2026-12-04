"use client";

import type { Wrap } from "./types";

/*
 * Drafts live in IndexedDB, on the device. Creating one tells the server
 * nothing: it learns the wrap's id when all its slides are unlocked, and gets
 * the slides when an export is unlocked or the wrap is shared.
 */

const DB_NAME = "wrap";
const STORE = "wraps";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = fn(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function saveLocalWrap(wrap: Wrap) {
  return run("readwrite", (s) => s.put(wrap));
}

export async function getLocalWrap(id: string): Promise<Wrap | null> {
  try {
    return ((await run("readonly", (s) => s.get(id))) as Wrap | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function listLocalWraps(): Promise<Wrap[]> {
  try {
    const all = (await run("readonly", (s) => s.getAll())) as Wrap[];
    return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export function deleteLocalWrap(id: string) {
  return run("readwrite", (s) => s.delete(id));
}
