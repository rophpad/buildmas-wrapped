/**
 * WhatsApp chat export parser. Runs in the browser (in a Web Worker): the raw
 * chat never leaves the device. Supports Android and iPhone exports, in French
 * and English, 24 h and 12 h clocks.
 *
 * Timestamps are stored as "wall clock as UTC": Date.UTC(y, m, d, h, min, s).
 * Read them back with getUTC*() to get the time shown in the chat.
 */

export type MessageKind =
  | "text"
  | "media" // Android "<Médias omis>": type unknown
  | "photo"
  | "video"
  | "voice"
  | "sticker"
  | "gif"
  | "document"
  | "location"
  | "contact"
  | "deleted"
  | "other"; // written by WhatsApp, not by the person: a missed call, a poll, a message still on its way

export type GroupEventKind = "joined" | "left" | "subject" | "created" | "icon";

export type ParsedMessage = {
  /** Wall-clock time as a UTC epoch (see top of file). */
  t: number;
  /** Index into ParsedChat.senders. */
  s: number;
  kind: MessageKind;
  /** What the person wrote (needed for words, emojis, love counter): the message, or the caption of a photo or a file. */
  text: string;
};

export type GroupEvent = { t: number; kind: GroupEventKind; actor?: string; target?: string };

export type DateOrder = "DMY" | "MDY" | "YMD";

export type ParsedChat = {
  senders: string[];
  messages: ParsedMessage[];
  events: GroupEvent[];
  format: {
    platform: "android" | "ios";
    dateOrder: DateOrder;
    /** True when no day value above 12 was found: the user should confirm. */
    ambiguous: boolean;
    clock: "24h" | "12h";
  };
  /** A sample raw date from the file, to ask the user when the order is ambiguous. */
  sampleDate: string;
  firstAt: number | null;
  lastAt: number | null;
};

export class ParseError extends Error {
  constructor(
    readonly code: "empty" | "not_whatsapp",
    message: string,
  ) {
    super(message);
    this.name = "ParseError";
  }
}

// Invisible characters WhatsApp adds (LRM, RLM, isolates, BOM…).
const INVISIBLE = /[‎‏‪-‮⁦-⁩﻿]/g;
const ODD_SPACES = /[   ]/g;

// "12/03/2026 21:47 - Marie: Bonsoir" (also "12/03/2026, 21:47", "3/12/26, 9:47 PM", "12.03.26 à 21:47")
const ANDROID_LINE =
  /^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(?:à\s+|at\s+)?(\d{1,2})[:h.](\d{2})(?::(\d{2}))?\s*([ap]\.?\s?m\.?)?\s+[-–]\s+(.*)$/i;
// "[12/03/2026 21:47:05] Marie: Bonsoir" or "[3/12/26, 9:47:05 PM] Marie: Hi"
const IOS_LINE =
  /^\[(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(?:à\s+)?(\d{1,2})[:h.](\d{2})(?::(\d{2}))?\s*([ap]\.?\s?m\.?)?\]\s+(.*)$/i;

/*
 * The three in one pass over the file: invisible characters go, odd spaces
 * become spaces, "\r\n" and "\r" become "\n" (invisible characters between the
 * two included, as when they were removed first).
 */
const UNCLEAN = new RegExp(`\\r${INVISIBLE.source}*\\n?|${INVISIBLE.source}|${ODD_SPACES.source}`, "g");
const ODD_SPACE = new RegExp(ODD_SPACES.source);
const clean = (found: string) => (found.charCodeAt(0) === 13 ? "\n" : ODD_SPACE.test(found) ? " " : "");

type RawLine = {
  a: number;
  b: number;
  c: number;
  h: number;
  min: number;
  sec: number;
  ampm: string | undefined;
  rest: string;
  hadMarker: boolean;
};

const SYSTEM_PATTERNS: { kind: GroupEventKind | "ignore"; re: RegExp }[] = [
  { kind: "ignore", re: /chiffr[ée]s de bout en bout|end-to-end encrypted/i },
  { kind: "ignore", re: /code de sécurité|security code (with|changed)/i },
  { kind: "ignore", re: /messages éphémères|disappearing messages/i },
  { kind: "ignore", re: /(a|as|have|has) (changé|changed) (de numéro|son numéro|their phone number|to)/i },
  { kind: "ignore", re: /(êtes|est) (maintenant )?administrat|now an admin|no longer an admin|n['’]est plus administrat/i },
  { kind: "ignore", re: /a modifié les paramètres|changed (this group's|the group) settings|changed the settings/i },
  { kind: "ignore", re: /a épinglé|pinned a message/i },
  { kind: "created", re: /^(.+?) (a créé (le )?groupe|created group|created this group)/i },
  { kind: "created", re: /^(Vous avez créé|You created) (le )?groupe/i },
  { kind: "subject", re: /^(.+?) (a changé l['’]objet|a modifié l['’]objet|a changé le nom du groupe|a modifié le nom du groupe|changed the subject|changed the group name|changed this group's subject)/i },
  { kind: "icon", re: /^(.+?) (a changé l['’]icône|a modifié l['’]icône|a changé la photo du groupe|changed this group's icon|changed the group icon|deleted this group's icon|a supprimé l['’]icône)/i },
  { kind: "joined", re: /^(.+?) (a ajouté|added) (.+)$/i },
  { kind: "joined", re: /^(.+?) (a rejoint|s['’]est joint|joined)( (le groupe|en utilisant|using).*)?$/i },
  { kind: "left", re: /^(.+?) (est parti|est partie|a quitté|left)\s*$/i },
  { kind: "left", re: /^(.+?) (a retiré|removed) (.+)$/i },
];

const MEDIA_MARKERS: { kind: MessageKind; re: RegExp }[] = [
  { kind: "deleted", re: /^(ce message a été supprimé|vous avez supprimé ce message|this message was deleted|you deleted this message|message supprimé)\.?$/i },
  { kind: "media", re: /^<?\s*(médias? omis|media omitted|fichier multimédia omis)\s*>?$/i },
  { kind: "photo", re: /^(image|photo) (absente|omise?|omitted)$/i },
  { kind: "video", re: /^(vidéo|video) (absente|omise?|omitted)$/i },
  { kind: "voice", re: /^(audio|message vocal|voice message) (absent|omis|omitted)$/i },
  { kind: "voice", re: /^(message vocal|voice message)$/i },
  { kind: "sticker", re: /^(sticker|autocollant) (absent|omis|omitted)$/i },
  { kind: "gif", re: /^gif (absent|omis|retiré|omitted)$/i },
  { kind: "document", re: /^(document|fichier) (absent|omis|omitted)$/i },
  { kind: "document", re: /\.(pdf|docx?|xlsx?|pptx?|zip) • \d+ pages?/i },
  { kind: "contact", re: /^(fiche contact|carte de contact|contact card) (absente|omise?|omitted)$/i },
  { kind: "contact", re: /\.vcf( \(fichier joint\)| \(file attached\))?$/i },
  { kind: "location", re: /^(localisation|position|location|live location)\s*:?\s*(https?:\/\/\S+)?$/i },
  { kind: "location", re: /^(localisation en direct partagée|live location shared)/i },
  // A file left out of the export, named before the marker: "Budget 2026.xlsx document omis".
  { kind: "document", re: /\s(document|fichier) (absent|omis|omitted)$/i },
];

// Any other left-out item WhatsApp may name: "note vidéo omise", "message à vue unique omis"…
const LEFT_OUT = /^(\S+\s+){1,4}(omise?s?|omitted)$/i;
// …but not a person writing "j'ai omis", "it was omitted".
const TYPED_OMIT = /(^|[\s'’])(ai|as|a|avons|avez|ont|avais|avait|été|être|have|has|had|was|were|is|are|been|be)\s+(omise?s?|omitted)$/i;

// Lines WhatsApp writes itself: nothing in them was typed by the person.
const OTHER_MARKERS = [
  /^(appel (vocal|vidéo|video|de groupe)( de groupe)? manqué|missed (group )?(voice|video) call)/i,
  /^(en attente de ce message|waiting for this message)/i,
  /^(sondage|poll|événement|event)\s*:/i,
  /^(message à vue unique|view once message)\.?$/i,
  /^null$/i,
];

const ATTACHED = /^<(?:pièce jointe|attached)\s*:\s*([^>]+)>$/i;
const ANDROID_ATTACHED = /^(\S+\.(jpe?g|png|webp|heic|mp4|mov|3gp|opus|ogg|m4a|mp3|aac|webp|pdf|docx?|xlsx?|vcf))\s+\((fichier joint|file attached)\)/i;
const EDITED = /\s*<(ce message a été modifié|this message was edited|message modifié)>\s*$/i;

function attachedKind(name: string): MessageKind {
  const n = name.toUpperCase();
  if (n.includes("PHOTO") || /\.(JPE?G|PNG|HEIC)$/.test(n)) return "photo";
  if (n.includes("VIDEO") || /\.(MP4|MOV|3GP)$/.test(n)) return "video";
  if (n.includes("AUDIO") || n.includes("PTT") || /\.(OPUS|OGG|M4A|MP3|AAC)$/.test(n)) return "voice";
  if (n.includes("STICKER") || /\.WEBP$/.test(n)) return "sticker";
  if (n.includes("GIF")) return "gif";
  if (/\.VCF$/.test(n)) return "contact";
  return "document";
}

/** A line WhatsApp wrote in place of a photo or a file, not something the person typed. */
/*
 * The same markers wherever they stand in a message: next to a caption, inside
 * angle brackets, after a file name. Found this way, they are cut out of the
 * text so that "image", "omise" or "jpg" never count as words.
 */
const ATTACHED_ANY = /<\s*(?:pièce jointe|attached)\s*:\s*([^>]+)>/gi;
const ANDROID_ATTACHED_ANY = /(\S+\.(?:jpe?g|png|webp|heic|mp4|mov|3gp|opus|ogg|m4a|mp3|aac|pdf|docx?|xlsx?|pptx?|zip|vcf))\s+\((?:fichier joint|file attached)\)/gi;
const OMITTED_ANY =
  /(^|[^\p{L}])<?\s*(image|photo|vidéo|video|note vidéo|audio|message vocal|note vocale|voice message|sticker|autocollant|gif|document|fichier multimédia|fichier|fiche contact|carte de contact|contact card|médias?|media|message à vue unique)\s+(?:omise?s?|omitted)\s*>?/giu;
const EDITED_ANY = /<\s*(?:ce message a été modifié|this message was edited|message modifié)\s*>/gi;

function omittedKind(noun: string): MessageKind {
  const n = noun.toLowerCase();
  if (n === "image" || n === "photo") return "photo";
  if (n.includes("vid")) return "video";
  if (n === "audio" || n.includes("voca") || n.includes("voice")) return "voice";
  if (n === "sticker" || n === "autocollant") return "sticker";
  if (n === "gif") return "gif";
  if (n === "document" || n === "fichier") return "document";
  if (n.includes("contact")) return "contact";
  return "media";
}

/** Cuts every marker out of a message. `kind` is the first one found, or null when there is none. */
function cutMarkers(body: string): { kind: MessageKind | null; text: string } {
  let kind: MessageKind | null = null;
  const found = (k: MessageKind) => {
    kind ??= k;
    return " ";
  };
  const lines = body.split("\n").map((line) => {
    let file = false;
    const rest = line
      .replace(EDITED_ANY, " ")
      .replace(ATTACHED_ANY, (_, name: string) => found(attachedKind(name)))
      .replace(ANDROID_ATTACHED_ANY, (_, name: string) => found(attachedKind(name)))
      .replace(OMITTED_ANY, (_, before: string, noun: string) => {
        const k = omittedKind(noun);
        if (k === "document") file = true;
        return before + found(k);
      });
    // "Budget 2026.xlsx document omis": what stands before the marker is the file's name.
    return file ? "" : rest;
  });
  return { kind, text: lines.join("\n").replace(/[ \t]+/g, " ").trim() };
}

function isPlaceholder(line: string) {
  if (ATTACHED.test(line) || ANDROID_ATTACHED.test(line)) return true;
  return /(omise?s?|omitted|absente?)\s*>?$/i.test(line) && classify(line) !== "text";
}

/*
 * Every marker above holds one of these pieces. A message with none of them is
 * what the person typed, and skips the thirty patterns: nearly all of them do.
 * A new marker needs its piece here (the tests check each pattern against it).
 */
export const MAYBE_MARKER =
  /omis|omitted|absent|joint|attached|supprim|deleted|vocal|voice message|retir|•|\.vcf|localisation|position|location|appel|missed|attente|waiting|sondage|poll|nement|event|vue unique|view once|null/iu;

/**
 * Splits a message into its kind and what the person wrote. A photo sent with
 * a caption is exported as the marker on one line and the caption on the next:
 * the marker must never be read as words.
 */
export function readBody(body: string): { kind: MessageKind; text: string } {
  if (!MAYBE_MARKER.test(body)) return { kind: "text", text: body };
  const cut = cutMarkers(body);
  if (cut.kind) return { kind: cut.kind, text: cut.text };
  const lines = body.trim().split("\n").map((line) => line.trim());
  if (lines.length > 1) {
    const first = lines[0];
    const last = lines[lines.length - 1];
    if (isPlaceholder(first)) return { kind: classify(first), text: lines.slice(1).join("\n").trim() };
    if (isPlaceholder(last)) return { kind: classify(last), text: lines.slice(0, -1).join("\n").trim() };
  }
  const kind = classify(body);
  return { kind, text: kind === "text" ? body : "" };
}

/** Classifies a message body: media markers, deletions, locations, or plain text. */
export function classify(body: string): MessageKind {
  const text = body.trim();
  if (!text) return "text";
  const attached = ATTACHED.exec(text) ?? ANDROID_ATTACHED.exec(text);
  if (attached) return attachedKind(attached[1]);
  for (const marker of MEDIA_MARKERS) {
    if (marker.re.test(text)) return marker.kind;
  }
  if (LEFT_OUT.test(text) && !TYPED_OMIT.test(text)) return "media";
  if (OTHER_MARKERS.some((re) => re.test(text))) return "other";
  return "text";
}

function matchLine(line: string): RawLine | null {
  let m = IOS_LINE.exec(line);
  let marker = false;
  if (m) marker = true;
  else m = ANDROID_LINE.exec(line);
  if (!m) return null;
  return {
    a: Number(m[1]),
    b: Number(m[2]),
    c: Number(m[3]),
    h: Number(m[4]),
    min: Number(m[5]),
    sec: m[6] ? Number(m[6]) : 0,
    ampm: m[7],
    rest: m[8],
    hadMarker: marker,
  };
}

function detectOrder(lines: RawLine[]): { order: DateOrder; ambiguous: boolean } {
  let firstOver12 = false;
  let secondOver12 = false;
  let yearFirst = false;
  let twelveHour = false;
  for (const l of lines) {
    if (l.a > 31) yearFirst = true;
    if (l.a > 12 && l.a <= 31) firstOver12 = true;
    if (l.b > 12) secondOver12 = true;
    if (l.ampm) twelveHour = true;
  }
  if (yearFirst) return { order: "YMD", ambiguous: false };
  if (firstOver12 && !secondOver12) return { order: "DMY", ambiguous: false };
  if (secondOver12 && !firstOver12) return { order: "MDY", ambiguous: false };
  // Nothing tells: 12-hour exports are usually US English (month first).
  return { order: twelveHour ? "MDY" : "DMY", ambiguous: true };
}

function toTimestamp(l: RawLine, order: DateOrder): number | null {
  let day: number;
  let month: number;
  let year: number;
  if (order === "YMD") [year, month, day] = [l.a, l.b, l.c];
  else if (order === "MDY") [month, day, year] = [l.a, l.b, l.c];
  else [day, month, year] = [l.a, l.b, l.c];
  if (year < 100) year += 2000;
  let hour = l.h;
  if (l.ampm) {
    const pm = /p/i.test(l.ampm);
    if (hour === 12) hour = pm ? 12 : 0;
    else if (pm) hour += 12;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || l.min > 59) return null;
  return Date.UTC(year, month - 1, day, hour, l.min, l.sec);
}

const SENDER_SPLIT = /^(.{1,80}?):\s(.*)$/s;
const SENDER_SPLIT_EMPTY = /^(.{1,80}?):$/;

function cleanName(name: string) {
  return name.replace(/^~\s*/, "").trim();
}

function systemEvent(text: string, t: number): GroupEvent | "ignore" | null {
  for (const pattern of SYSTEM_PATTERNS) {
    const m = pattern.re.exec(text);
    if (!m) continue;
    if (pattern.kind === "ignore") return "ignore";
    const actor = m[1] ? cleanName(m[1]) : undefined;
    const target = m[3] ? cleanName(m[3]) : undefined;
    return { t, kind: pattern.kind, actor, target };
  }
  return null;
}

/**
 * Parses the text of a WhatsApp export.
 * @param forcedOrder lets the user settle an ambiguous day/month order.
 */
export function parseChat(input: string, forcedOrder?: DateOrder): ParsedChat {
  const text = input.replace(UNCLEAN, clean);
  const lines = text.split("\n");
  if (!text.trim()) throw new ParseError("empty", "Le fichier est vide.");

  // One regex pass over every line, reused below.
  const matched = lines.map(matchLine);
  const allMatched = matched.filter((m): m is RawLine => m !== null);
  const sample = allMatched.slice(0, 2000);
  const iosCount = sample.filter((m) => m.hadMarker).length;
  if (sample.length === 0) {
    throw new ParseError(
      "not_whatsapp",
      "Ce fichier ne ressemble pas à une discussion WhatsApp exportée.",
    );
  }
  const detected = detectOrder(allMatched);
  const order = forcedOrder ?? detected.order;
  const platform = iosCount > sample.length / 2 ? "ios" : "android";

  const senderIndex = new Map<string, number>();
  const senders: string[] = [];
  const messages: ParsedMessage[] = [];
  const events: GroupEvent[] = [];

  let current: { t: number; s: number; body: string } | null = null;
  const flush = () => {
    if (!current) return;
    const body = current.body.includes(">") ? current.body.replace(EDITED, "") : current.body;
    const read = readBody(body);
    messages.push({ t: current.t, s: current.s, kind: read.kind, text: read.text });
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = matched[i];
    const t = m ? toTimestamp(m, order) : null;
    if (!m || t === null) {
      // Continuation of a multi-line message.
      if (current) current.body += "\n" + line;
      continue;
    }
    flush();
    const rest = m.rest;
    const split = SENDER_SPLIT.exec(rest) ?? SENDER_SPLIT_EMPTY.exec(rest);
    if (split) {
      const name = cleanName(split[1]);
      const body = split[2] ?? "";
      // iPhone group exports write system lines as "Group name: X added Y".
      let index = senderIndex.get(name);
      if (index === undefined && platform === "ios" && looksLikeSystemBody(body)) {
        const asSystem = systemEvent(body, t);
        if (asSystem) {
          if (asSystem !== "ignore") events.push(asSystem);
          continue;
        }
      }
      if (index === undefined) {
        index = senders.length;
        senders.push(name);
        senderIndex.set(name, index);
      }
      current = { t, s: index, body };
    } else {
      const event = systemEvent(rest, t);
      if (event && event !== "ignore") events.push(event);
    }
  }
  flush();

  // iPhone: the group-name "sender" of system lines can slip through once it is
  // already known as a sender. Drop senders whose every message is a system line.
  const pruned = pruneSystemSenders(senders, messages, events);

  const firstAt = pruned.messages.length ? pruned.messages[0].t : null;
  const lastAt = pruned.messages.length ? pruned.messages[pruned.messages.length - 1].t : null;
  // The date shown in the "which order?" question: one that reads differently both ways (not 1/1).
  const sampleLine = sample.find((l) => l.a <= 12 && l.b <= 12 && l.a !== l.b) ?? sample.find((l) => l.a <= 12 && l.b <= 12) ?? sample[0];

  return {
    senders: pruned.senders,
    messages: pruned.messages,
    events,
    format: {
      platform,
      dateOrder: order,
      ambiguous: forcedOrder ? false : detected.ambiguous,
      clock: sample.some((l) => l.ampm) ? "12h" : "24h",
    },
    sampleDate: `${sampleLine.a}/${sampleLine.b}/${sampleLine.c}`,
    firstAt,
    lastAt,
  };
}

function looksLikeSystemBody(body: string) {
  return !/[?!]$/.test(body.trim()) && body.length < 200;
}

function pruneSystemSenders(senders: string[], messages: ParsedMessage[], events: GroupEvent[]) {
  // 0: not seen yet, 1: only system lines so far, 2: a person. One pass, and a person is settled at their first message.
  const state = new Uint8Array(senders.length);
  for (const msg of messages) {
    if (state[msg.s] === 2) continue;
    state[msg.s] = msg.kind === "text" && SYSTEM_PATTERNS.some((p) => p.re.test(msg.text)) ? 1 : 2;
  }
  const systemOnly = senders.map((_, i) => i).filter((i) => state[i] === 1);
  if (!systemOnly.length) return { senders, messages };

  const drop = new Set(systemOnly);
  const remap = new Map<number, number>();
  const kept: string[] = [];
  senders.forEach((name, i) => {
    if (drop.has(i)) return;
    remap.set(i, kept.length);
    kept.push(name);
  });
  const keptMessages: ParsedMessage[] = [];
  for (const msg of messages) {
    if (drop.has(msg.s)) {
      const event = systemEvent(msg.text, msg.t);
      if (event && event !== "ignore") events.push(event);
      continue;
    }
    keptMessages.push({ ...msg, s: remap.get(msg.s)! });
  }
  events.sort((a, b) => a.t - b.t);
  return { senders: kept, messages: keptMessages };
}
