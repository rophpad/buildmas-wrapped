import { describe, expect, it } from "vitest";
import type { PersonStats } from "@/lib/stats/compute";
import { assignProfiles, MAX_PROFILES } from "./profiles";

function person(id: string, patch: Partial<PersonStats>): PersonStats {
  return { id, messages: 100, pct: 0, words: 600, morningFirst: 0, firstOfDay: 0, nightMessages: 0, medianReplyMs: null, replies: 0, voice: 0, photos: 0, videos: 0, media: 0, stickers: 0, deleted: 0, love: 0, goodNight: 0, laughs: 0, topEmojis: [], topWords: [], texts: 100, ...patch };
}

const title = (profiles: ReturnType<typeof assignProfiles>, id: string) => profiles.find((p) => p.id === id)?.title;

describe("assignProfiles", () => {
  it("gives every member who wrote one profile", () => {
    const people = [
      person("talker", { messages: 900, words: 5400, texts: 900 }),
      person("owl", { nightMessages: 60 }),
      person("voice", { voice: 40 }),
      person("ghost", { messages: 4, words: 20, texts: 4 }),
      person("plain", {}),
      person("silent", { messages: 0 }),
    ];
    const profiles = assignProfiles(people);
    expect(profiles.map((p) => p.id).sort()).toEqual(["ghost", "owl", "plain", "talker", "voice"]);
    expect(title(profiles, "talker")).toBe("Le/La bavard(e)");
    expect(title(profiles, "ghost")).toBe("Le fantôme");
    expect(title(profiles, "owl")).toBe("Le hibou");
    expect(title(profiles, "voice")).toBe("Roi/Reine des vocaux");
    expect(profiles.find((p) => p.id === "owl")?.stat).toBe("60 messages après minuit");
    // Nothing stands out: still a profile, never an empty slot.
    expect(title(profiles, "plain")).toBeTruthy();
  });

  it("does not give the same profile twice while others fit", () => {
    const people = [
      person("a", { messages: 500, texts: 500, words: 3000 }),
      person("b", { nightMessages: 50, laughs: 30 }),
      person("c", { nightMessages: 45, laughs: 40 }),
      person("d", { nightMessages: 40, stickers: 20 }),
    ];
    const titles = assignProfiles(people).map((p) => p.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("prefers volume to a lucky share", () => {
    const people = [
      person("big", { messages: 2000, texts: 2000, words: 12000, voice: 200 }),
      person("mid", { messages: 1500, texts: 1500, words: 9000, voice: 150 }),
      person("tiny", { messages: 5, texts: 5, words: 30, voice: 3 }),
      person("other", { messages: 1000, texts: 1000, words: 6000 }),
    ];
    const profiles = assignProfiles(people);
    expect(title(profiles, "mid")).toBe("Roi/Reine des vocaux");
    expect(title(profiles, "tiny")).toBe("Le fantôme");
  });

  it("names nobody a ghost in an even group, and works on wraps without the newer figures", () => {
    const old = (id: string, patch: Partial<PersonStats>) => {
      const p = person(id, patch);
      delete p.texts;
      return p;
    };
    const profiles = assignProfiles([old("a", { messages: 120 }), old("b", { messages: 110 }), old("c", { messages: 100 })]);
    expect(profiles).toHaveLength(3);
    expect(profiles.map((p) => p.title)).not.toContain("Le fantôme");
  });

  it("keeps a very large group watchable", () => {
    const people = Array.from({ length: 120 }, (_, i) => person(`p${i}`, { messages: 500 - i, nightMessages: i % 7, laughs: i % 5 }));
    const profiles = assignProfiles(people);
    expect(profiles).toHaveLength(MAX_PROFILES);
    expect(profiles.some((p) => p.id === "p119")).toBe(false);
  });
});
