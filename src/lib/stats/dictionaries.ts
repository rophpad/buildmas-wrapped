/** Word lists used by the stats engine. Plain lists: no AI anywhere. */

export const STOP_WORDS = new Set(
  `
a à ai aie aient aies ait alors as au aucun aucune aussi autre aux avec avoir avons avez avait avais avaient bah bein ben bien bon bonne c ça ca car ce ceci cela celle celles celui cependant ces cet cette ceux chaque chez ci comme comment d dans de des deja déjà donc dont du elle elles en encore entre es est et était étais étaient été être eu eux fait faire fais fois font g gars genre hein ici il ils j je juste l la là le les leur leurs lui m ma mais me même mes moi mon n ne ni non nos notre nous o ok okay on ont ou où oui par parce pas peu peut plus pour pourquoi qu quand que quel quelle quelles quels qui quoi s sa sans se ses si sinon son sont sous suis sur t ta te tes toi ton tous tout toute toutes très trop tu un une vos votre vous vu y ya yeah oh ah euh hum hmm mdr lol ptdr xptdr mdrr mdrrr haha hahaha ahah ahaha hihi wesh vraiment rien tellement dit dis dire va vais vas vont aller fait faut veux veut voir vois sais sait savoir bon bah quoi enfin après avant aujourd hui demain hier maintenant temps chose choses truc trucs ouais ouai bref donc voilà voila merci stp svp pls cest c'est jai j'ai jsuis chui tkt mtn pk pcq pq slt bjr bsr cc coucou omis omise omises omitted
the and for are but not you all any can had her was one our out day get has him his how man new now old see two way who boy did its let put say she too use that with have this will your from they know want been good much some time very when come here just like long make many more only over such take than them well were what yeah yes okay dont don't im i'm its it's thats that's gonna wanna got lol lmao omg haha also then there their about would could should into because really
`
    .split(/\s+/)
    .filter(Boolean),
);

/** Letters that are not words: file types and pieces of links left in a message. */
export const NOT_WORDS = new Set("jpg jpeg png webp heic mp4 mov opus ogg mp3 m4a aac pdf docx xlsx pptx zip vcf http https www com html img vid aud ptt".split(" "));

/** Laughter and noises, however long: "hahaha", "héhé", "mdrrr", "pff". */
export const NOISE_WORD = /^(a?(ha)+h?|(ah)+a?|h?(eh)+e?|(he)+h?|(hi)+h?|(ho)+h?|mdr+|ptdr+|x+ptdr+|lo+l+|lmao+|kk+|jaja+|p+f+|m+h*m+|h+m+|a+h+|o+h+|e+u*h+|b+r+)$/;

/** Phrases and emojis counted by the love counter (matched on lowercase, accent-free text). */
export const LOVE_WORDS = [
  "je t'aime",
  "je t aime",
  "jtm",
  "jt'aime",
  "je taime",
  "i love you",
  "luv u",
  "mon coeur",
  "mon cœur",
  "mon amour",
  "my love",
  "bebe",
  "baby",
  "cheri",
  "cherie",
  "honey",
  "darling",
  "mon bb",
  "bisous",
  "bisou",
  "kiss",
  "je pense a toi",
  "tu me manques",
  "miss you",
];

/** Phrases that count as a first "je t'aime". */
export const I_LOVE_YOU = ["je t'aime", "je t aime", "jtm", "jt'aime", "je taime", "i love you", "love you"];

export const LOVE_EMOJIS = ["❤", "😘", "😍", "🥰", "💕", "💖", "💗", "💓", "💞", "💘", "😻", "💋", "♥", "💝", "🫶", "😚"];

export const GOOD_NIGHT = [
  "bonne nuit",
  "bne nuit",
  "bonne nui",
  "nuit nuit",
  "dors bien",
  "fais de beaux reves",
  "good night",
  "goodnight",
  "gn ",
  "sleep well",
];

export const LAUGH_WORDS = /\b(mdr+|ptdr+|xptdr+|lol+|lmao+|ha(ha)+h?|ah(ah)+|hi(hi)+|kiki+)\b/g;
export const LAUGH_EMOJIS = /😂|🤣|😹|😆/g;

/** Not counted as emojis even though Unicode says pictographic. */
export const NOT_EMOJI = new Set(["©", "®", "™", "‼", "⁉", "↔", "↕", "▶", "◀", "#", "*"]);
