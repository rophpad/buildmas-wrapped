import { describe, expect, it } from "vitest";
import { fingerprint } from "./fingerprint";
import { emptyProject, emptyVibe, generateVibeWrap, reasonsFor, VIBE_QUIZ, VIBE_SAMPLE, vibeResult } from "./vibe";

const texts = (wrap: ReturnType<typeof generateVibeWrap>, templateId: string) =>
  wrap.slides.filter((s) => s.templateId === templateId).flatMap((s) => s.elements.flatMap((el) => (el.kind === "text" ? [el.text.replace(/\u00a0/g, " ")] : [])));

describe("vibeResult", () => {
  it("calls someone who leaks keys and ships on Friday night a pyromaniac", () => {
    const result = vibeResult({ projects: [], answers: { cles: "front", prod: "vendredi", code: "casse", facture: "regarde" } });
    expect(result.profile.title).toBe("Le pyromane");
    expect(result.gauges.find((g) => g.id === "securite")!.value).toBeLessThan(30);
  });

  it("counts the projects too: dead ones make a serial launcher", () => {
    const dead = { ...emptyProject(), name: "X", status: "mort" };
    expect(vibeResult({ projects: [dead, dead, dead], answers: { projets: "dizaine" } }).profile.title).toBe("Le serial-lanceur");
  });

  it("falls back on the founder in pyjamas when nothing stands out", () => {
    expect(vibeResult({ projects: [], answers: {} }).profile.title).toBe("Le fondateur en pyjama");
  });

  it("keeps every gauge between 3 and 99, whatever the answers", () => {
    for (let pick = 0; pick < 6; pick++) {
      const answers = Object.fromEntries(VIBE_QUIZ.map((q) => [q.key, q.options[Math.min(pick, q.options.length - 1)].id]));
      for (const gauge of vibeResult({ projects: [], answers }).gauges) {
        expect(gauge.value).toBeGreaterThanOrEqual(3);
        expect(gauge.value).toBeLessThanOrEqual(99);
      }
    }
  });

  it("offers reasons that fit how the project is doing", () => {
    expect(reasonsFor("mort")).toContain("La facture d'hébergement");
    expect(reasonsFor("mort")).not.toContain("Les gens l'adorent");
    expect(reasonsFor("vivant")).toContain("Les gens l'adorent");
  });
});

describe("generateVibeWrap", () => {
  it("makes the cover, two answers, a slide per project, the graveyard, the other answers, the profile, the stats and the receipt", () => {
    const wrap = generateVibeWrap({ id: "w", values: VIBE_SAMPLE });
    expect(wrap.type).toBe("vibe");
    expect(wrap.themeId).toBe("bureau");
    expect(wrap.slides.map((s) => s.templateId)).toEqual([
      "vibe/cover",
      "vibe/projets",
      "vibe/utilisateurs",
      ...VIBE_SAMPLE.projects.map(() => "vibe/project"),
      "vibe/graveyard",
      "vibe/cles",
      "vibe/prompt",
      "vibe/code",
      "vibe/prod",
      "vibe/domaines",
      "vibe/revenus",
      "vibe/facture",
      "vibe/soiree",
      "vibe/profile",
      "vibe/stats",
      "vibe/receipt",
    ]);
  });

  it("buries only the dead projects", () => {
    const graves = texts(generateVibeWrap({ id: "w", values: VIBE_SAMPLE }), "vibe/graveyard");
    expect(graves).toContain("Uber pour chèvres");
    expect(graves).toContain("CryptoMaman");
    expect(graves).not.toContain("FacturePro");
  });

  it("prints the year on the receipt, with real figures when given", () => {
    const receipt = texts(generateVibeWrap({ id: "w", values: { ...VIBE_SAMPLE, started: "14" } }), "vibe/receipt");
    expect(receipt).toContain("TICKET DE CAISSE");
    expect(receipt).toContain("14");
    expect(receipt).toContain("« on peut ? »");
    expect(receipt).toContain("Le serial-lanceur");
  });

  it("shows the user's own reason as typed", () => {
    const values = { ...VIBE_SAMPLE, projects: [{ ...emptyProject(), name: "Zap", status: "mort", reason: "Mon chat a marché sur le clavier" }] };
    expect(texts(generateVibeWrap({ id: "w", values }), "vibe/project").some((t) => t.includes("Mon chat a marché sur le clavier"))).toBe(true);
  });

  it("still makes a wrap from an unfinished quiz, without projects", () => {
    const wrap = generateVibeWrap({ id: "w", values: { ...emptyVibe(), name: "Awa", answers: { cles: "zero" } } });
    expect(wrap.slides.map((s) => s.templateId)).toEqual(["vibe/cover", "vibe/cles", "vibe/profile", "vibe/stats", "vibe/receipt"]);
  });

  it("ties the credit to the projects, not only to the answers", async () => {
    const a = generateVibeWrap({ id: "w", values: VIBE_SAMPLE });
    const b = generateVibeWrap({ id: "w", values: { ...VIBE_SAMPLE, projects: [{ ...VIBE_SAMPLE.projects[0], name: "Autre chose" }, ...VIBE_SAMPLE.projects.slice(1)] } });
    expect(await fingerprint(a)).not.toBe(await fingerprint(b));
  });
});
