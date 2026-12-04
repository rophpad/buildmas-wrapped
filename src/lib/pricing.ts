/**
 * The only thing sold: one subscription that unlocks exporting, for every kind
 * of Wrap. Creating, editing, previewing and all themes are free; payment is
 * asked at export.
 *
 * Chariow has no recurring billing, so each payment adds one period to the
 * account and the customer pays again to renew. The Chariow product must allow
 * repeat purchases (a "license" product). The amount is shown on the site; the
 * real price is the one set on the Chariow product: keep both in sync.
 */
export const SUBSCRIPTION = {
  key: "subscription",
  label: "Abonnement WrapCraft",
  amount: 5000,
  /** Days added by one payment. */
  days: 30,
  period: "mois",
  env: "CHARIOW_PRODUCT_SUBSCRIPTION",
} as const;

export const SUBSCRIPTION_FEATURES = [
  "Exports illimités : toutes les slides en HD",
  "Sans filigrane, crédit WrapCraft masquable",
  "Tous les types de Wrap et tous les thèmes",
  "Liens de partage en mode story",
  "Page cadeau avec message et date de révélation",
];
