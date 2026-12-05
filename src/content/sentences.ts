/**
 * Template sentences, one pool per stat. Variables in {braces}. The generator
 * picks one (seeded by the wrap so it stays stable) and the editor's
 * "Une autre phrase" button cycles through them. Add variants freely: no code
 * change needed. Wording stays gender-neutral.
 */
export const SENTENCES: Record<string, string[]> = {
  cover_couple: [
    "{a} & {b}, votre année racontée par vos messages.",
    "Une année de messages entre {a} et {b}. Prêts ?",
    "{a} + {b} = {total} messages. On déballe ?",
  ],
  cover_group: [
    "{group} : l'année du groupe, sans filtre.",
    "{members} membres, {total} messages. Voici votre année.",
    "Le groupe {group} a beaucoup parlé cette année. Beaucoup.",
  ],
  total: [
    "{total} messages en {year}. Ça fait {perDay} par jour, en moyenne.",
    "Vous vous êtes écrit {total} fois. Même pas fatigués.",
    "{total} messages. Si on les imprimait, il faudrait un camion.",
  ],
  total_group: [
    "{total} messages en {year}. Le téléphone n'a jamais refroidi.",
    "{perDay} messages par jour en moyenne. Le groupe ne dort jamais.",
    "{total} messages. Qui a encore de la batterie ?",
  ],
  split: [
    "{top} écrit le plus : {pct} % des messages.",
    "{top} mène la conversation avec {pct} %. {other}, à toi de jouer.",
    "Match serré ? Pas vraiment : {top} {pct} %, {other} {otherPct} %.",
  ],
  split_even: [
    "{pctA} % contre {pctB} %. L'équilibre parfait.",
    "Personne ne parle plus que l'autre. C'est beau.",
    "Égalité presque parfaite : {pctA} / {pctB}.",
  ],
  ranking: [
    "{top} a envoyé {count} messages. Personne n'a fait mieux.",
    "Le micro est à {top} : {count} messages cette année.",
    "{top} en tête avec {count} messages. Le reste suit.",
  ],
  busiest_month: [
    "{month} : votre mois le plus bavard, avec {count} messages.",
    "En {month}, vous ne vous êtes pas lâchés : {count} messages.",
    "Le mois record ? {month}. {count} messages.",
  ],
  busiest_day: [
    "Le {day}, {count} messages. Il s'est passé quoi ?",
    "Jour record : le {day}, avec {count} messages.",
    "{count} messages le {day}. On veut les détails.",
  ],
  favorite_hour: [
    "Votre heure préférée : {hour}. C'est là que tout se passe.",
    "À {hour}, les téléphones chauffent.",
    "Rendez-vous quotidien à {hour}.",
  ],
  morning_first: [
    "Chaque matin, c'est {winner} qui ouvre la conversation. {pct} % des jours.",
    "{winner} dit bonjour en premier {pct} % du temps. {loser}, on t'attend 😴",
    "Le réveil du couple ? {winner}, {days} matins sur {total}.",
  ],
  reply_speed: [
    "{fast} répond en {fastTime} en moyenne. {slow} ? {slowTime}.",
    "Réponse éclair : {fast}, {fastTime} en moyenne.",
    "{fast} répond en {fastTime}. {slow} prend son temps : {slowTime}.",
  ],
  reply_speed_group: [
    "Le plus rapide du groupe : {fast}, {fastTime} en moyenne.",
    "{fast} répond en {fastTime}. Toujours là.",
    "Un message dans le groupe ? {fast} répond en {fastTime}.",
  ],
  night_owls: [
    "{count} messages entre minuit et 4 h. {owl} en a envoyé {owlCount}.",
    "La nuit, {owl} veille : {owlCount} messages après minuit.",
    "{count} messages en pleine nuit. Dormez un peu !",
  ],
  streak: [
    "{days} jours d'affilée à s'écrire, du {from} au {to}.",
    "Votre plus longue série : {days} jours sans interruption.",
    "{days} jours de suite. Rien ne vous arrête.",
  ],
  top_emojis: [
    "Votre emoji de l'année : {emoji}, envoyé {count} fois.",
    "{emoji} × {count}. Tout est dit.",
    "Sans {emoji}, votre conversation n'existerait pas : {count} fois.",
  ],
  top_words: [
    "Le mot de l'année : « {word} », {count} fois.",
    "« {word} » revient {count} fois. Votre mot à vous.",
    "Vous avez dit « {word} » {count} fois. On a compté.",
  ],
  love: [
    "{count} mots doux et cœurs cette année. Trop mignon.",
    "Compteur d'amour : {count}. Et ça continue.",
    "{count} « je t'aime », « bébé » et ❤️. On fond.",
  ],
  love_first: [
    "Premier « je t'aime » de l'année : le {date}, par {who}.",
    "Le {date}, {who} a dégainé le premier « je t'aime ».",
    "{who} l'a dit en premier cette année : le {date}.",
  ],
  media: [
    "{voice} vocaux et {photos} photos échangés.",
    "Roi ou reine des vocaux : {voiceTop}, avec {voiceTopCount} vocaux.",
    "{photos} photos, {voice} vocaux. Votre galerie a souffert.",
  ],
  good_night: [
    "{count} « bonne nuit ». C'est {top} qui le dit le plus.",
    "{top} ne s'endort jamais sans dire bonne nuit : {topCount} fois.",
    "{count} bonnes nuits envoyées. Douce année.",
  ],
  laughs: [
    "{count} « mdr » et 😂. Le groupe a bien rigolé.",
    "{top} a ri {topCount} fois. Le public le plus facile.",
    "{count} fous rires écrits. Qui est le plus drôle ?",
  ],
  group_facts: [
    "{joined} arrivées, {left} départs, {subjects} changements de nom.",
    "Le groupe a changé de nom {subjects} fois. On s'y perd.",
    "{joined} nouveaux, {left} départs. La vie du groupe.",
  ],
  awards_intro: [
    "Les Wrap Awards du groupe. Un prix chacun, applaudissez.",
    "À chacun son prix. Personne n'y échappe.",
    "Place aux récompenses : un prix par personne. Aucun jury, juste des chiffres.",
  ],
  closing_couple: [
    "Merci pour cette année. À 2027, ensemble ✨",
    "Une année de plus à deux. Vivement la suivante.",
    "{total} messages plus tard, toujours là. À l'année prochaine.",
  ],
  closing_group: [
    "Merci le groupe. À 2027, encore plus bavards ✨",
    "Même heure, même groupe, l'année prochaine.",
    "{total} messages plus tard, le groupe tient bon. À 2027 !",
  ],
};

export function renderSentence(key: string, index: number, vars: Record<string, string | number>) {
  const pool = SENTENCES[key];
  if (!pool?.length) return "";
  const template = pool[((index % pool.length) + pool.length) % pool.length];
  const text = template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ""));
  // A capital to start, and French punctuation tied to its word so a line never starts with "!" or "?".
  return (text.charAt(0).toLocaleUpperCase("fr") + text.slice(1)).replace(/(\d) (?=\d{3}\b)/g, "$1\u00A0").replace(/ ([!?:;»%])/g, "\u00A0$1").replace(/« /g, "«\u00A0");
}
