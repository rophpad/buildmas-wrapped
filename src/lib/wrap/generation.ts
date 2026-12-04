"use client";

/** Why a new wrap could not be started: the message is ready to show. */
export class GenerationError extends Error {
  constructor(
    message: string,
    readonly code: "signin" | "credits" | "error",
  ) {
    super(message);
  }
}

/**
 * Asks the server to count a new wrap before it is built: the account's first
 * one is free, the next ones cost a credit. Only the wrap's id is sent; asking
 * twice for the same id costs nothing.
 */
export async function registerWrap(id: string) {
  let response: Response;
  try {
    response = await fetch("/api/generations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
  } catch {
    throw new GenerationError("Pas de connexion : le Wrap n'a pas pu être créé. Réessayez.", "error");
  }
  if (response.ok) return;
  if (response.status === 401) throw new GenerationError("Votre session a expiré. Rechargez la page pour vous reconnecter.", "signin");
  if (response.status === 402) throw new GenerationError("Il vous faut un crédit pour créer un nouveau Wrap. Rechargez la page pour en acheter.", "credits");
  throw new GenerationError("Le Wrap n'a pas pu être créé. Réessayez.", "error");
}
