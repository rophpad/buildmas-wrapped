import { describe, expect, it } from "vitest";
import { computeStats } from "@/lib/stats/compute";
import { classify, MAYBE_MARKER, parseChat, readBody } from "./parse";

const ANDROID_FR = `12/01/2026 07:12 - Les messages et les appels sont chiffrés de bout en bout. Aucun tiers, pas même WhatsApp, ne peut les lire ou les écouter.
12/01/2026 07:12 - Marie: Bonjour mon cœur ❤️
12/01/2026 07:15 - Koffi: Bonjour bébé 😘
Tu as bien dormi ?
12/01/2026 23:47 - Marie: <Médias omis>
13/01/2026 00:30 - Koffi: Bonne nuit, je t'aime 😂😂
13/01/2026 08:01 - Koffi: Ce message a été supprimé
14/01/2026 21:00 - Marie: Message vocal
`;

const ANDROID_FR_COMMA = `13/02/2026, 21:47 - Marie: Bonsoir
13/02/2026, 21:48 - Koffi: Salut <Ce message a été modifié>`;

const ANDROID_EN_12H = `3/14/26, 9:47 PM - Marie: Hi
3/14/26, 12:05 AM - Koffi: <Media omitted>
3/15/26, 12:30 PM - Marie: love you`;

const IOS_FR = `[12/03/2026 21:47:05] Marie: Bonsoir
[12/03/2026 21:48:10] Koffi: ‎image absente
[13/03/2026 07:02:00] Koffi: ‎audio omis
[13/03/2026 07:03:00] Marie: ‎<pièce jointe : 00000012-PHOTO-2026-03-13-07-03-00.jpg>`;

const IOS_EN = `[3/12/26, 9:47:05 PM] Marie: Hi
[3/13/26, 9:48:10 AM] Koffi: ‎sticker omitted
[3/14/26, 10:00:00 AM] Koffi: ‎GIF omitted`;

const GROUP_IOS = `[01/02/2026 10:00:00] Famille Agbo: ‎Les messages et les appels sont chiffrés de bout en bout.
[01/02/2026 10:00:01] Famille Agbo: ‎Papa a créé le groupe « Famille Agbo »
[01/02/2026 10:01:00] Papa: Bienvenue à tous
[01/02/2026 10:02:00] Famille Agbo: ‎Papa a ajouté Tantie Rose
[02/02/2026 10:03:00] Tantie Rose: Merci 😂
[03/02/2026 10:04:00] Famille Agbo: ‎Tantie Rose est partie`;

describe("parseChat", () => {
  it("parses Android FR with multi-line messages and system lines", () => {
    const chat = parseChat(ANDROID_FR);
    expect(chat.senders).toEqual(["Marie", "Koffi"]);
    expect(chat.messages).toHaveLength(6);
    expect(chat.messages[1].text).toBe("Bonjour bébé 😘\nTu as bien dormi ?");
    expect(chat.messages.map((m) => m.kind)).toEqual(["text", "text", "media", "text", "deleted", "voice"]);
    expect(chat.format).toMatchObject({ platform: "android", dateOrder: "DMY", ambiguous: false, clock: "24h" });
    expect(new Date(chat.messages[0].t).toISOString()).toBe("2026-01-12T07:12:00.000Z");
  });

  it("parses Android FR with a comma and strips the edited marker", () => {
    const chat = parseChat(ANDROID_FR_COMMA);
    expect(chat.messages).toHaveLength(2);
    expect(chat.messages[1].text).toBe("Salut");
  });

  it("parses Android EN 12h, month first", () => {
    const chat = parseChat(ANDROID_EN_12H);
    expect(chat.format.dateOrder).toBe("MDY");
    expect(chat.format.clock).toBe("12h");
    expect(new Date(chat.messages[0].t).toISOString()).toBe("2026-03-14T21:47:00.000Z");
    expect(new Date(chat.messages[1].t).toISOString()).toBe("2026-03-14T00:05:00.000Z");
    expect(chat.messages[1].kind).toBe("media");
  });

  it("parses iPhone FR with media types and attachments", () => {
    const chat = parseChat(IOS_FR);
    expect(chat.format.platform).toBe("ios");
    expect(chat.messages.map((m) => m.kind)).toEqual(["text", "photo", "voice", "photo"]);
  });

  it("parses iPhone EN 12h", () => {
    const chat = parseChat(IOS_EN);
    expect(chat.messages.map((m) => m.kind)).toEqual(["text", "sticker", "gif"]);
    expect(new Date(chat.messages[0].t).toISOString()).toBe("2026-03-12T21:47:05.000Z");
  });

  it("flags an ambiguous date order and accepts the user's choice", () => {
    const text = `03/04/2026 10:00 - A: x\n05/06/2026 10:00 - B: y`;
    const chat = parseChat(text);
    expect(chat.format.ambiguous).toBe(true);
    const forced = parseChat(text, "MDY");
    expect(new Date(forced.messages[0].t).toISOString().slice(0, 10)).toBe("2026-03-04");
  });

  it("turns iPhone group system lines into events, not senders", () => {
    const chat = parseChat(GROUP_IOS);
    expect(chat.senders).toEqual(["Papa", "Tantie Rose"]);
    expect(chat.events.map((e) => e.kind)).toEqual(["created", "joined", "left"]);
  });

  it("rejects a file that isn't a WhatsApp export", () => {
    expect(() => parseChat("hello\nworld")).toThrow(/WhatsApp/);
  });

  it("classifies markers", () => {
    expect(classify("<Media omitted>")).toBe("media");
    expect(classify("This message was deleted")).toBe("deleted");
    expect(classify("location: https://maps.google.com/?q=6.3,2.4")).toBe("location");
    expect(classify("vidéo absente")).toBe("video");
    expect(classify("Bonjour")).toBe("text");
  });

  it("spots every marker before looking closer", () => {
    // Plain messages skip the marker patterns: each kind of marker must be seen by the quick test.
    const markers = [
      "<Médias omis>", "<Media omitted>", "<Fichier multimédia omis>", "image omise", "IMAGE OMISE", "photo absente", "vidéo omise", "video omitted", "audio omis", "Message vocal", "voice message omitted",
      "sticker omis", "autocollant omis", "GIF retiré", "GIF omitted", "document omis", "Budget 2026.xlsx document omis", "Rapport.pdf • 12 pages", "Fiche contact omise", "contact card omitted", "Rose.vcf (fichier joint)",
      "localisation : https://maps.google.com/?q=6.3,2.4", "Position", "location: https://maps.google.com/?q=1,2", "live location shared", "Localisation en direct partagée",
      "Ce message a été supprimé", "Vous avez supprimé ce message", "This message was deleted", "You deleted this message", "Message supprimé.",
      "note vidéo omise", "message à vue unique omis", "<pièce jointe : 0001-PHOTO.jpg>", "<attached: 0002-AUDIO.opus>", "IMG-0001.jpg (fichier joint)", "VID-0001.mp4 (file attached)",
      "Appel vocal manqué", "Missed video call", "En attente de ce message", "Waiting for this message", "Sondage : oui ou non", "POLL: yes", "Événement : fête", "event: party", "Message à vue unique", "View once message", "null",
    ];
    for (const marker of markers) {
      expect(MAYBE_MARKER.test(marker), marker).toBe(true);
      expect(readBody(marker).kind, marker).not.toBe("text");
    }
    // A caption keeps its text, and a plain message is given back untouched.
    expect(readBody("image omise\nLa plage")).toEqual({ kind: "photo", text: "La plage" });
    expect(readBody("  Bonjour à tous  ")).toEqual({ kind: "text", text: "  Bonjour à tous  " });
  });

  it("cleans line ends and invisible characters in one pass", () => {
    const chat = parseChat("\ufeff12/01/2026 07:12 - Awa: Bon\u200ejour\u00a0!\r\u200e\n12/01/2026 07:13 - Koffi: Salut\rligne deux\r\n12/01/2026 07:14 - Awa: ok");
    expect(chat.messages.map((m) => m.text)).toEqual(["Bonjour !", "Salut\nligne deux", "ok"]);
  });

  it("parses 200,000 messages quickly", () => {
    const lines: string[] = [];
    for (let i = 0; i < 200_000; i++) {
      const d = (i % 28) + 1;
      const mo = (Math.floor(i / 28) % 12) + 1;
      lines.push(`${d}/${mo}/2026 ${i % 24}:${String(i % 60).padStart(2, "0")} - ${i % 2 ? "Marie" : "Koffi"}: message numéro ${i} 😂`);
    }
    const start = performance.now();
    const chat = parseChat(lines.join("\n"));
    const stats = computeStats(chat, { mapping: ["a", "b"], period: { from: "2026-01-01", to: "2026-12-31" } });
    const elapsed = performance.now() - start;
    expect(stats.totalMessages).toBe(200_000);
    expect(elapsed).toBeLessThan(5000);
  });
});

describe("media left out of the export", () => {
  const CAPTIONS = `[12/03/2026 21:47:05] Awa: \u200eimage omise
Regardez la plage
[12/03/2026 21:48:10] Koffi: \u200evidéo omise
[12/03/2026 21:49:00] Koffi: \u200enote vidéo omise
[12/03/2026 21:50:00] Awa: Budget 2026.xlsx \u200edocument omis
[12/03/2026 21:51:00] Awa: Désolé, j'ai omis
[12/03/2026 21:52:00] Koffi: La plage est belle`;

  it("keeps the caption and drops the marker", () => {
    const chat = parseChat(CAPTIONS);
    expect(chat.messages.map((m) => m.kind)).toEqual(["photo", "video", "video", "document", "text", "text"]);
    expect(chat.messages[2].text).toBe("");
    expect(chat.messages[0].text).toBe("Regardez la plage");
    expect(chat.messages[1].text).toBe("");
    expect(chat.messages[4].text).toBe("Désolé, j'ai omis");
  });

  it("reads an Android caption under <Médias omis>", () => {
    const chat = parseChat("12/01/2026 07:12 - Marie: <Médias omis>\nNotre plage\n12/01/2026 07:13 - Koffi: IMG-2026.jpg (fichier joint)\nEt la mienne");
    expect(chat.messages.map((m) => [m.kind, m.text])).toEqual([["media", "Notre plage"], ["photo", "Et la mienne"]]);
  });

  it("cuts markers out wherever they stand", () => {
    const chat = parseChat(`[12/03/2026 21:47:05] Awa: Belle soirée \u200e<pièce jointe : 00000012-PHOTO-2026-03-12.jpg>
[12/03/2026 21:48:10] Koffi: \u200e<image omise>
[12/03/2026 21:49:00] Koffi: Regardez \u200evidéo omise
[12/03/2026 21:50:00] Awa: Appel vocal manqué
[12/03/2026 21:51:00] Awa: SONDAGE :
On mange où ?
OPTION : Maquis (2 votes)
[12/03/2026 21:52:00] Koffi: En attente de ce message
[12/03/2026 21:53:00] Koffi: Soirée créée, ouiiii hahaha mdrrr`);
    expect(chat.messages.map((m) => [m.kind, m.text])).toEqual([
      ["photo", "Belle soirée"],
      ["photo", ""],
      ["video", "Regardez"],
      ["other", ""],
      ["other", ""],
      ["other", ""],
      ["text", "Soirée créée, ouiiii hahaha mdrrr"],
    ]);
    const stats = computeStats(chat, { mapping: ["awa", "koffi"], period: { from: "2026-01-01", to: "2026-12-31" } });
    expect(stats.topWords.map((w) => w.label).sort()).toEqual(["belle", "créée", "regardez", "soirée"]);
  });

  it("never counts the marker as a word", () => {
    const chat = parseChat(CAPTIONS);
    const stats = computeStats(chat, { mapping: ["awa", "koffi"], period: { from: "2026-01-01", to: "2026-12-31" } });
    const words = stats.topWords.map((w) => w.label);
    expect(words).toContain("plage");
    expect(words).not.toContain("omise");
    expect(words).not.toContain("omis");
    expect(words).not.toContain("image");
    expect(stats.media).toMatchObject({ photos: 1, videos: 2, media: 1 });
  });
});

describe("computeStats", () => {
  it("counts each person's habits", () => {
    const chat = parseChat(`[07/03/2026 06:30:00] Awa: Bonjour ! Qui vient ?
[07/03/2026 06:31:00] Awa: JE SUIS DÉJÀ LÀ
[07/03/2026 06:32:00] Awa: https://example.com/plan
[07/03/2026 15:00:00] Koffi: ok 😂
[09/03/2026 10:00:00] Awa: Alors`);
    const stats = computeStats(chat, { mapping: ["awa", "koffi"], period: { from: "2026-01-01", to: "2026-12-31" } });
    const [awa, koffi] = stats.people;
    expect(awa).toMatchObject({ texts: 4, questions: 1, exclaims: 1, links: 1, shouts: 1, early: 3, weekend: 3, burst: 3, lastOfDay: 1, restarts: 1, activeDays: 2, longest: 4 });
    expect(koffi).toMatchObject({ emojis: 1, weekend: 1, burst: 1, lastOfDay: 1, restarts: 1 });
  });


  it("computes couple stats", () => {
    const chat = parseChat(ANDROID_FR);
    const stats = computeStats(chat, { mapping: ["marie", "koffi"], period: { from: "2026-01-01", to: "2026-12-31" } });
    expect(stats.totalMessages).toBe(6);
    const marie = stats.people.find((p) => p.id === "marie")!;
    const koffi = stats.people.find((p) => p.id === "koffi")!;
    expect(marie.messages).toBe(3);
    expect(marie.morningFirst).toBe(1);
    expect(koffi.morningFirst).toBe(1); // 13/01 at 08:01
    expect(koffi.nightMessages).toBe(1);
    expect(koffi.goodNight).toBe(1);
    expect(koffi.deleted).toBe(1);
    expect(marie.voice).toBe(1);
    expect(stats.love.total).toBeGreaterThanOrEqual(4); // mon cœur, ❤️, bébé, 😘, je t'aime
    expect(stats.love.firstILoveYou).toBe("2026-01-13");
    expect(stats.laughs).toBe(2);
    expect(stats.longestStreak.days).toBe(1); // only 12 January has both
    expect(stats.medianReplyMs).not.toBeNull();
    expect(stats.perMonth).toHaveLength(12);
  });

  it("respects exclusions, merges and the period", () => {
    const chat = parseChat(ANDROID_FR);
    const merged = computeStats(chat, { mapping: ["x", "x"], period: { from: "2026-01-01", to: "2026-12-31" } });
    expect(merged.people).toHaveLength(1);
    expect(merged.people[0].messages).toBe(6);
    const excluded = computeStats(chat, { mapping: ["marie", null], period: { from: "2026-01-13", to: "2026-12-31" } });
    expect(excluded.totalMessages).toBe(1);
  });

  it("ranks words and days, the first met winning a tie", () => {
    const chat = parseChat(`01/03/2026 10:00 - Awa: marché poisson marché
01/03/2026 10:01 - Koffi: poisson igname
01/03/2026 10:02 - Rose: igname marché POISSON
02/03/2026 09:00 - Awa: piment
02/03/2026 09:01 - Koffi: igname
02/03/2026 09:02 - Rose: ouiii mdrrr les 𝐀𝐁𝐂 pdf
03/04/2026 09:02 - Rose: piment`);
    const stats = computeStats(chat, { mapping: ["awa", "koffi", "rose"], period: { from: "2026-01-01", to: "2026-12-31" } });
    // marché, poisson and igname all come three times: the order they were first written in decides.
    expect(stats.topWords).toEqual([
      { label: "marché", value: 3 },
      { label: "poisson", value: 3 },
      { label: "igname", value: 3 },
      { label: "piment", value: 2 },
      { label: "𝐀𝐁𝐂", value: 1 }, // letters beyond U+FFFF are letters too; "ouiii", "mdrrr", "les" and "pdf" are not words to rank
    ]);
    expect(stats.people.map((p) => p.topWords.map((w) => `${w.label} ${w.value}`))).toEqual([
      ["marché 2", "poisson 1", "piment 1"],
      ["igname 2", "poisson 1"],
      ["igname 1", "marché 1", "poisson 1", "𝐀𝐁𝐂 1", "piment 1"],
    ]);
    expect(stats.totalWords).toBe(16);
    expect(stats.people.map((p) => p.words)).toEqual([4, 3, 9]);
    // Two days of three messages: the earlier one is the busiest. March beats April.
    expect(stats.busiestDay).toEqual({ label: "2026-03-01", value: 3 });
    expect(stats.busiestMonth).toEqual({ label: "2026-03", value: 6 });
    expect(stats.longestStreak).toEqual({ days: 2, from: "2026-03-01", to: "2026-03-02" });
    expect(stats.perWeekday).toEqual([3, 0, 0, 0, 1, 0, 3]); // 1 March 2026 was a Sunday, 3 April a Friday
    expect(stats.medianReplyMs).toBe(60_000);
    expect(stats.people.map((p) => p.activeDays)).toEqual([2, 2, 3]);
  });

  it("gives a large group the same figures whoever is counted with whom", () => {
    const names = Array.from({ length: 120 }, (_, i) => `Membre ${i}`);
    const words = ["riz", "sauce", "poisson", "igname", "marché", "fête", "ballon", "réunion", "bonjour", "merci"];
    const lines: string[] = [];
    for (let i = 0; i < 20_000; i++) {
      const day = (i % 28) + 1;
      const month = (Math.floor(i / 28) % 12) + 1;
      const who = names[(i * 7 + (i % 11) * (i % 5)) % names.length];
      const text = i % 9 === 0 ? "<Médias omis>" : `${words[i % 10]} ${words[(i * 3) % 10]} ${i % 4 ? "😂" : "❤️"}${i % 13 ? "" : " ?"}`;
      lines.push(`${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/2026 ${String(i % 24).padStart(2, "0")}:${String(i % 60).padStart(2, "0")} - ${who}: ${text}`);
    }
    const chat = parseChat(lines.join("\n"));
    const period = { from: "2026-01-01", to: "2026-12-31" };
    const each = computeStats(chat, { mapping: names.map((_, i) => `p${i}`), period });
    expect(each.people).toHaveLength(120);
    expect(each.totalMessages).toBe(20_000);
    const sum = (pick: (p: (typeof each.people)[number]) => number) => each.people.reduce((n, p) => n + pick(p), 0);
    expect(sum((p) => p.messages)).toBe(20_000);
    expect(sum((p) => p.words)).toBe(each.totalWords);
    expect(sum((p) => p.media)).toBe(each.media.media);
    expect(sum((p) => p.emojis ?? 0)).toBe(each.topEmojis.reduce((n, e) => n + e.value, 0));
    expect(each.perHour.reduce((a, b) => a + b)).toBe(20_000);
    expect(each.perMonth.reduce((n, m) => n + m.value, 0)).toBe(20_000);
    // Everyone counted as one person: the chat's own figures do not move.
    const one = computeStats(chat, { mapping: names.map(() => "tous"), period });
    for (const key of ["totalMessages", "totalWords", "activeDays", "perHour", "perWeekday", "perMonth", "busiestDay", "busiestMonth", "topWords", "topEmojis", "laughs", "media", "longestStreak"] as const) {
      expect(one[key], key).toEqual(each[key]);
    }
    expect(one.people[0].topWords).toEqual(each.topWords.slice(0, 5));
  });

  it("tracks people who left a group", () => {
    const chat = parseChat(GROUP_IOS);
    const stats = computeStats(chat, { mapping: ["papa", "rose"], period: { from: "2026-01-01", to: "2026-12-31" } });
    expect(stats.group).toMatchObject({ joined: 1, left: 1, goneIds: ["rose"] });
  });
});
