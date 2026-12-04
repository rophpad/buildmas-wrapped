import { dayName, formatNumber, hourLabel, MONTH_INITIALS } from "@/lib/format";
import { AGENT_ERA, type DevStats, type Persona, type RepoStats } from "@/lib/github/stats";
import { big, body, card, chart, headline, INNER, kicker, label, M, photo, portrait, sticker, tag } from "./blocks";
import { bars, Deck, listing, number, present, ranking, words } from "./manual";
import { CANVAS_W, type Element, type Wrap } from "./types";

/*
 * Wraps made from public GitHub data. Four of them:
 *   solo  "Mon année GitHub": one account's year
 *   ai    "Moi & l'IA": how much of that year was co-signed by an assistant
 *   duel  two accounts, round after round
 *   repo  a repository's year, seen as a team
 *
 * The numbers come from `lib/github/stats`; this file only lays them out and
 * writes the sentences. Slides speak to the developer ("tu").
 */

export type GithubMode = "solo" | "ai" | "duel" | "repo";

export type GithubSource = { mode: "solo"; dev: DevStats } | { mode: "ai"; dev: DevStats } | { mode: "duel"; a: DevStats; b: DevStats } | { mode: "repo"; repo: RepoStats };

const n = formatNumber;
const s = (count: number) => (count > 1 ? "s" : "");
const WEEKDAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const WEEKDAY_INITIALS = ["L", "M", "M", "J", "V", "S", "D"];
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const shortYear = (year: number) => `'${String(year).slice(2)}`;
/** "2,4" or "12": how many times more. */
const times = (ratio: number) => (ratio >= 10 ? formatNumber(ratio) : ratio.toLocaleString("fr-FR", { maximumFractionDigits: 1 }));
const short = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
const signed = (pct: number) => `${pct >= 0 ? "+" : "−"}${n(Math.abs(pct))} %`;

/* ------------------------------------------------------------------ */
/* Slide templates                                                      */
/* ------------------------------------------------------------------ */

/** `single`: a login, kept on one line however long it is. */
function cover(kick: string, title: string, avatar: string, note: string, text: string, single = false) {
  return present([
    kicker(kick),
    single ? { ...headline(title, 320, 150, 300), oneLine: true } : headline(title, 300, undefined, 320),
    ...portrait("circle", "emoji:🐙", avatar, 660, 540),
    note && tag(note, 1275, 54),
    text && body(text, 1440, 50, 270),
  ]);
}

function hours(kick: string, title: string, dataKey: string, text: string) {
  return present([
    kicker(kick),
    headline(title),
    card(M, 700, INNER, 680, "$card", "in"),
    chart("hours", dataKey, M + 50, 740, INNER - 100, 600, ["$cardInk", "$cardInk", "$cardInk"]),
    text && body(text),
  ]);
}

function verdict(kick: string, title: string, persona: Persona) {
  return present([
    kicker(kick),
    headline(title),
    card(M, 700, INNER, 640, "$accent", "out"),
    sticker(`emoji:${persona.emoji}`, (CANVAS_W - 240) / 2, 770, 240),
    big(persona.title, 1100, 130, "$accentInk", M + 50, INNER - 100),
    body(persona.text),
  ]);
}

function closing(title: string, emoji: string, avatar: string, text: string) {
  return present([kicker("Fin"), headline(title, 300, undefined, 320), ...portrait("circle", `emoji:${emoji}`, avatar, 700, 540), body(text, 1340, 54, 380)]);
}

/** Up to five cards with an emoji, a title and one line of detail. */
function badges(items: { emoji: string; title: string; detail: string }[], y = 700, height = 960): Element[] {
  const list = items.slice(0, 5);
  const gap = 24;
  const rowH = Math.min(220, Math.floor((height - gap * (list.length - 1)) / Math.max(1, list.length)));
  const out: Element[] = [];
  list.forEach((item, i) => {
    const top = y + i * (rowH + gap);
    const accent = i % 2 === 1;
    const ink = accent ? "$accentInk" : "$cardInk";
    const mark = Math.round(rowH * 0.5);
    out.push(
      card(M, top, INNER, rowH, accent ? "$accent" : "$card", accent ? "out" : "in"),
      sticker(`emoji:${item.emoji}`, M + 40, top + (rowH - mark) / 2, mark),
      { ...label(item.title, M + 70 + mark, top + rowH * 0.17, INNER - 110 - mark, Math.round(rowH * 0.3), ink, "left"), oneLine: true, weight: "bold" },
      { ...label(item.detail, M + 70 + mark, top + rowH * 0.56, INNER - 110 - mark, Math.round(rowH * 0.22), ink, "left"), oneLine: true },
    );
  });
  return out;
}

type Corner = { login: string; avatar: string; value: string };

/** Two cards side by side; the winner's takes the accent color. */
function versus(a: Corner, b: Corner, winner: 0 | 1 | null, top = 700, height = 560): Element[] {
  const gap = 30;
  const w = (INNER - gap) / 2;
  const face = 180;
  return [a, b].flatMap((side, i) => {
    const x = M + i * (w + gap);
    const won = winner === i;
    const ink = won ? "$accentInk" : "$cardInk";
    return [
      card(x, top, w, height, won ? "$accent" : "$card", won ? "out" : "in"),
      photo(x + (w - face) / 2, top + 44, face, face, "circle", side.avatar),
      { ...label(`@${side.login}`, x + 30, top + 250, w - 60, 44, ink), oneLine: true, weight: "bold" as const },
      big(side.value, top + 350, 140, ink, x + 30, w - 60),
    ];
  });
}

/** A year of days for the heatmap: the days still to come are shown empty. */
function yearOfDays(days: { date: string; count: number }[], year: number) {
  const counts = new Map(days.map((day) => [day.date, day.count]));
  const out: { label: string; value: number }[] = [];
  for (let time = Date.UTC(year, 0, 1); time < Date.UTC(year + 1, 0, 1); time += 86_400_000) {
    const date = new Date(time).toISOString().slice(0, 10);
    out.push({ label: date, value: counts.get(date) ?? 0 });
  }
  return out;
}

/** "ada/app" → "app": the owner is dropped, a ranking row has room for the name only. */
const repoLabel = (fullName: string) => short(fullName.slice(fullName.indexOf("/") + 1), 24);

/* ------------------------------------------------------------------ */
/* Mon année GitHub                                                     */
/* ------------------------------------------------------------------ */

function buildSolo(dev: DevStats, deck: Deck) {
  const { calendar, commits, year } = dev;
  const unit = (count: number) => (dev.hasCalendar ? `contribution${s(count)}` : `commit${s(count)} public${s(count)}`);
  const one = dev.hasCalendar ? "une" : "un";

  deck.add("github/cover", cover(`GitHub ${year}`, `@${dev.login}`, dev.avatarUrl, "Ton année de code", "Ce que tes commits disent de toi. Sans filtre.", true));

  if (calendar.total > 0) {
    const gap = (calendar.elapsedDays * 24) / calendar.total;
    const pace =
      gap >= 48
        ? `${one} tous les ${n(gap / 24)} jours`
        : gap >= 1.5
          ? `${one} toutes les ${n(gap)} heures`
          : gap >= 0.75
            ? `${one} par heure`
            : `${one} toutes les ${Math.max(1, Math.round(gap * 60))} minutes`;
    const growth = dev.growthPct === null ? "" : ` ${signed(dev.growthPct)} par rapport à ${year - 1}.`;
    deck.add("github/total", number("Le compteur", "Tu as poussé", n(calendar.total), unit(calendar.total), `Soit ${pace}, nuits et week-ends compris.${growth}`, "🔥"));
    deck.fact("total", dev.hasCalendar ? "Contributions" : "Commits publics", n(calendar.total), "🔥");

    deck.data.calendar = yearOfDays(dev.days, year);
    const share = Math.round((calendar.activeDays / Math.max(1, calendar.elapsedDays)) * 100);
    deck.add(
      "github/calendar",
      present([
        kicker("Ton année"),
        headline(`${n(calendar.activeDays)} jour${s(calendar.activeDays)} actif${s(calendar.activeDays)}`),
        chart("heatmap", "calendar", M, 700, INNER, 680, ["$ink", "$accent", "$ink"]),
        body(`Sur ${n(calendar.elapsedDays)} jours écoulés : ${share} % de l'année avec au moins un carré vert.`),
      ]),
      5000,
    );
    // Always the dark and green colors: the sentence talks about green squares.
    deck.slides[deck.slides.length - 1].swatch = 0;
    deck.fact("activeDays", "Jours actifs", n(calendar.activeDays), "🟩");
  }

  const streak = calendar.longestStreak;
  if (streak && streak.days >= 2) {
    const tease = streak.days >= 30 ? " Tout va bien à la maison ?" : "";
    deck.add("github/streak", number("Série", "Ta plus longue série", n(streak.days), "jours d'affilée", `Du ${dayName(streak.from)} au ${dayName(streak.to)}, pas un jour sans coder.${tease}`, "⚡"));
    deck.fact("streak", "Plus longue série", `${n(streak.days)} jours`, "⚡");
  }

  const pause = calendar.longestBreak;
  if (pause && pause.days >= 14 && calendar.total > 0) {
    deck.add("github/break", number("Silence radio", "Ta plus longue pause", n(pause.days), "jours sans rien", `Du ${dayName(pause.from)} au ${dayName(pause.to)}. Vacances ou burn-out ?`, "🏝️"));
    deck.fact("break", "Plus longue pause", `${n(pause.days)} jours`, "🏝️");
  }

  const record = calendar.busiestDay;
  if (record && record.count >= 5) {
    deck.add("github/record", number("Record", "Ta journée de folie", n(record.count), unit(record.count), `Le ${dayName(record.date)}. On espère que tu as pensé à manger.`, "🚀"));
    deck.fact("record", "Journée record", `${n(record.count)} le ${dayName(record.date)}`, "🚀");
  }

  if (commits.count >= 5) {
    deck.data.hours = commits.perHour.map((value, hour) => ({ label: String(hour), value }));
    const night =
      commits.night > 0 ? `${n(commits.night)} commit${s(commits.night)} entre minuit et 5 h. Ton lit te cherche.` : "Aucun commit entre minuit et 5 h. Une vie saine, c'est presque suspect.";
    const sample = dev.truncated ? ` D'après tes ${n(commits.count)} derniers commits publics.` : "";
    deck.add("github/hours", hours("Horaires", `${hourLabel(commits.favoriteHour)}, ton heure`, "hours", night + sample));
    deck.fact("hour", "Heure préférée", hourLabel(commits.favoriteHour), "🕒");
  }

  if (calendar.total >= 7) {
    deck.data.weekdays = calendar.perWeekday.map((value, day) => ({ label: WEEKDAY_INITIALS[day], value }));
    const pct = calendar.weekendPct;
    const weekend =
      pct >= 30
        ? `${pct} % de ton activité tombe le week-end. Le repos, c'est pour les autres.`
        : pct <= 8
          ? `Seulement ${pct} % le week-end. Tu sais décrocher, bravo.`
          : `${pct} % de ton activité tombe le week-end.`;
    deck.add("github/weekdays", bars("Ta semaine", `Le ${WEEKDAYS[calendar.favoriteWeekday]}`, "weekdays", weekend));
  }

  if (dev.languages.length >= 2) {
    deck.data.languages = dev.languages;
    deck.add("github/languages", ranking("Langages", `Tu parles ${dev.languages[0].label}`, "languages", "Classés selon le nombre de dépôts où tu as codé cette année."));
  } else if (dev.languages.length === 1) {
    deck.add("github/languages", words("Langages", "Ta langue natale", dev.languages[0].label, "Un seul langage cette année. La fidélité, ça existe encore."));
  }
  if (dev.languages[0]) deck.fact("language", "Langage n°1", dev.languages[0].label, "💬");

  const messages = commits.messages;
  if (messages.read >= 10) {
    const items = [
      messages.fixes > 0 && { value: n(messages.fixes), label: "fois « fix » dans tes messages" },
      messages.wips > 0 && { value: n(messages.wips), label: "« wip » parfaitement assumés" },
      messages.repeated && { value: `×${n(messages.repeated.count)}`, label: `« ${messages.repeated.text} »` },
      { value: n(messages.avgWords), label: `mot${s(messages.avgWords)} par titre de commit` },
      messages.swears > 0 && { value: n(messages.swears), label: "jurons gravés dans l'historique" },
      messages.emojis > 0 && { value: n(messages.emojis), label: "commits avec un emoji" },
      messages.typos > 0 && { value: n(messages.typos), label: "fautes de frappe avouées" },
    ].filter(Boolean) as { value: string; label: string }[];
    deck.add("github/messages", listing("Messages de commit", "Ta prose", items.slice(0, 4), messages.shortest ? `Ton message le plus court : « ${messages.shortest} ».` : ""), 5000);
  }

  if (commits.repos.length >= 2) {
    deck.data.repos = commits.repos.map((repo) => ({ label: repoLabel(repo.label), value: repo.value }));
    const made =
      dev.newRepos > 0
        ? `${n(dev.newRepos)} nouveau${dev.newRepos > 1 ? "x" : ""} dépôt${s(dev.newRepos)} cette année${dev.abandoned > 0 ? `, dont ${n(dev.abandoned)} déjà à l'abandon` : ""}.`
        : "Classés par nombre de commits.";
    deck.add("github/repos", ranking("Dépôts", "Là où tu as vécu", "repos", made));
  } else if (commits.repos.length === 1) {
    deck.add("github/repos", words("Dépôts", "Ton unique amour", repoLabel(commits.repos[0].label), `${n(commits.repos[0].value)} commits au même endroit. Fidèle.`));
  }

  if (dev.prs !== null && dev.prs > 0) {
    const merged = dev.mergedPrs !== null && dev.mergedPrs > 0 ? `${n(dev.mergedPrs)} fusionnée${s(dev.mergedPrs)} cette année.${dev.mergedPrs < dev.prs ? " Les autres attendent encore une relecture." : ""}` : "Chacune relue par quelqu'un. En théorie.";
    deck.add("github/prs", number("Pull requests", "Tu as proposé", n(dev.prs), `pull request${s(dev.prs)}`, merged, "🔀"));
    deck.fact("prs", "Pull requests", n(dev.prs), "🔀");
  }

  deck.add("github/persona", verdict("Verdict", "Tu es…", dev.persona));
  deck.fact("persona", "Profil", dev.persona.title, dev.persona.emoji);
  deck.add("github/closing", closing(`À ${year + 1} !`, "👋", dev.avatarUrl, "Continue de pousser. Et le « git push --force », toujours avec modération."));
  return `@${dev.login} · ${year}`;
}

/* ------------------------------------------------------------------ */
/* Moi & l'IA                                                           */
/* ------------------------------------------------------------------ */

function buildAi(dev: DevStats, deck: Deck) {
  const { calendar, commits, year } = dev;
  const ai = commits.ai;
  const read = dev.truncated ? `tes ${n(commits.count)} derniers commits publics` : `tes ${n(commits.count)} commits publics`;

  deck.add("github/ai-cover", cover(`Moi & l'IA · ${year}`, "Humain ou cyborg ?", dev.avatarUrl, `@${dev.login}`, "On a regardé qui signe vraiment tes commits."));

  if (ai.commits > 0) {
    deck.add("github/ai-share", number("Co-signatures", "Signé avec une IA", `${ai.pct} %`, "de tes commits", `${n(ai.commits)} commit${s(ai.commits)} sur ${read} porte${ai.commits > 1 ? "nt" : ""} la signature d'un assistant.`, "🤖"));
    deck.data.humanVsAi = [
      { label: "Toi", value: 100 - ai.pct },
      { label: "L'IA", value: ai.pct },
    ];
    const balance =
      ai.pct >= 75
        ? "Tu tiens encore le clavier, mais de justesse."
        : ai.pct >= 40
          ? "Un vrai travail d'équipe. Reste à savoir qui est le stagiaire."
          : ai.pct >= 10
            ? "Tu gardes la main. L'IA attend son tour."
            : "L'IA fait de la figuration. Pour l'instant.";
    deck.add("github/ai-split", present([kicker("Le match"), headline("Toi contre la machine"), chart("split", "humanVsAi", M, 800, INNER, 440), body(balance)]));
  } else {
    deck.add(
      "github/ai-share",
      number("Co-signatures", "Signé avec une IA", "0 %", "de tes commits", `Aucun assistant n'a signé ${read}. Soit tu codes à la main, soit ton IA est très discrète.`, "🪚"),
    );
  }
  deck.fact("aiPct", "Commits avec une IA", `${ai.pct} %`, "🤖");

  if (ai.tools.length >= 2) {
    deck.data.tools = ai.tools;
    // With only the latest commits read, the first one of the year is not known.
    const since = ai.first && !dev.truncated ? `Première co-signature de l'année : le ${dayName(ai.first)}.` : "Classés par nombre de commits signés ensemble.";
    deck.add("github/ai-tools", ranking("Tes copilotes", `${ai.tools[0].label}, ton binôme`, "tools", since));
  } else if (ai.tools.length === 1) {
    const since = ai.first && !dev.truncated ? ` Depuis le ${dayName(ai.first)}.` : "";
    deck.add("github/ai-tools", words("Ton copilote", "Ton binôme", ai.tools[0].label, `${n(ai.tools[0].value)} commit${s(ai.tools[0].value)} signés ensemble.${since}`));
  }
  if (ai.tools[0]) deck.fact("aiTool", "Copilote n°1", ai.tools[0].label, "🧑‍✈️");

  if (ai.night > 0) {
    deck.add("github/ai-night", number("Nuits blanches", "L'IA ne dort pas", n(ai.night), `commit${s(ai.night)} après minuit`, "Signés avec une IA entre minuit et 5 h. Elle, au moins, n'a pas sommeil.", "🌙"));
  }

  if (ai.wordsAi > 0 && ai.wordsHuman > 0) {
    const talk =
      ai.wordsAi > ai.wordsHuman * 1.5
        ? "L'IA écrit des romans dans tes messages de commit."
        : ai.wordsHuman > ai.wordsAi * 1.5
          ? "Pour une fois, c'est toi le plus bavard."
          : "Même longueur. On ne sait plus qui imite qui.";
    deck.add(
      "github/ai-words",
      listing(
        "Bavardage",
        "Qui parle le plus ?",
        [
          { value: n(ai.wordsHuman), label: `mot${s(ai.wordsHuman)} par message quand tu écris seul` },
          { value: n(ai.wordsAi), label: `mot${s(ai.wordsAi)} quand l'IA s'en mêle` },
        ],
        talk,
      ),
    );
  }

  // Before and after coding agents: the years side by side.
  if (dev.era) {
    const { before, after, ratio, from } = dev.era;
    deck.data.years = [...dev.history.filter((entry) => entry.year >= dev.joined), { year, total: calendar.total }].map((entry) => ({ label: shortYear(entry.year), value: entry.total }));
    const title = ratio === null ? "Parti de zéro" : ratio >= 1.15 ? `×${times(ratio)} depuis les agents` : ratio <= 0.85 ? "Moins qu'avant les agents" : "Les agents n'ont rien changé";
    const span = from === AGENT_ERA - 1 ? `en ${from}` : `de ${from} à ${AGENT_ERA - 1}`;
    const quip = ratio === null || ratio >= 1.15 ? (ai.commits > 0 ? " Merci qui ?" : " Et sans IA déclarée.") : ratio <= 0.85 ? " L'IA n'a pas encore tout fait à ta place." : "";
    deck.add("github/ai-era", bars("Avant / après", title, "years", `${n(before)} contributions par mois ${span}, ${n(after)} depuis ${AGENT_ERA}.${quip}`), 5000);
    if (ratio !== null) deck.fact("era", "Depuis les agents", `×${times(ratio)}`, "📈");
  } else if (dev.joined >= AGENT_ERA) {
    deck.add("github/ai-era", number("Génération agents", "Né avec les agents", String(dev.joined), "", `Ton compte date de ${dev.joined}. Tu n'as jamais poussé une ligne sans qu'une IA puisse l'écrire à ta place.`, "🐣"));
  } else if (dev.hasCalendar && dev.growthPct !== null) {
    const up = dev.growthPct >= 0;
    const thanks = up ? (ai.commits > 0 ? "Par rapport à l'an dernier. Merci qui ?" : "Par rapport à l'an dernier, et sans IA déclarée. Respect.") : "Par rapport à l'an dernier. L'IA n'a pas encore tout fait à ta place.";
    deck.add("github/ai-growth", number(`${year} contre ${year - 1}`, up ? "Productivité dopée" : "Moins de carrés verts", signed(dev.growthPct), "de contributions", thanks, up ? "📈" : "📉"));
  }

  // Repositories started each year: starting has become cheap.
  const sum = (list: { value: number }[]) => list.reduce((total, entry) => total + entry.value, 0);
  const startedBefore = dev.reposPerYear.filter((entry) => Number(entry.label) < AGENT_ERA);
  const startedSince = sum(dev.reposPerYear.filter((entry) => Number(entry.label) >= AGENT_ERA));
  // Per year, so three years before compare fairly with the years since.
  const paceBefore = startedBefore.length > 0 ? sum(startedBefore) / startedBefore.length : 0;
  const paceSince = startedSince / (year - AGENT_ERA + 1);
  const dropped =
    paceSince > paceBefore * 1.15
      ? dev.abandoned > 0
        ? ` ${n(dev.abandoned)} de ceux de ${year} sont déjà à l'abandon : commencer est devenu facile, finir toujours pas.`
        : " L'effet vibe coding."
      : paceSince < paceBefore * 0.85
        ? " Moins de départs qu'avant : les agents ne t'ont pas éparpillé."
        : " Les agents n'ont pas changé ton rythme.";
  if (startedBefore.length > 0 && startedSince >= 2) {
    deck.data.reposPerYear = dev.reposPerYear.map((entry) => ({ label: shortYear(Number(entry.label)), value: entry.value }));
    const earlier = startedBefore.length > 1 ? `les ${startedBefore.length} années d'avant` : "l'année d'avant";
    deck.add("github/ai-projects", bars("Side projects", `${n(startedSince)} dépôts depuis ${AGENT_ERA}`, "reposPerYear", `Contre ${n(sum(startedBefore))} sur ${earlier}.${dropped}`));
  } else if (dev.newRepos >= 2) {
    const fate =
      dev.abandoned > 0
        ? `Dont ${n(dev.abandoned)} sans nouvelles depuis deux mois. Commencer est devenu facile ; finir, toujours pas.`
        : "Et aucun à l'abandon. Pour l'instant.";
    deck.add("github/ai-projects", number("Side projects", "L'effet vibe coding", n(dev.newRepos), "nouveaux dépôts", fate, "🌱"));
  }

  const burst = commits.burst;
  if (burst && burst.count >= 6) {
    deck.add("github/ai-burst", number("Rafale", "Plus vite que tes doigts", n(burst.count), "commits en une heure", `Le ${dayName(burst.date)}, à partir de ${hourLabel(burst.hour)}. Aucun humain ne tape aussi vite : toi ou ton agent ?`, "⚡"));
    deck.fact("burst", "Commits en une heure", n(burst.count), "⚡");
  } else if (ai.busiestDay && ai.busiestDay.count >= 3) {
    deck.add("github/ai-record", number("Record", "Toi ou ton agent ?", n(ai.busiestDay.count), "commits avec une IA", `Le ${dayName(ai.busiestDay.date)}, en une seule journée. Qui tenait vraiment le clavier ?`, "🚀"));
  } else if (calendar.busiestDay && calendar.busiestDay.count >= 10) {
    deck.add(
      "github/ai-record",
      number("Record", "Toi ou ton agent ?", n(calendar.busiestDay.count), dev.hasCalendar ? "contributions" : "commits", `Le ${dayName(calendar.busiestDay.date)}, en une seule journée. Personne ne tape aussi vite.`, "🚀"),
    );
  }

  // Instruction files written for assistants (CLAUDE.md, AGENTS.md, .cursor…).
  const signals = dev.signals;
  if (signals && signals.agentRepos > 0) {
    const humans = signals.noReadme > 0 ? ` ${n(signals.noReadme)} n'${signals.noReadme > 1 ? "ont" : "a"} même pas de README pour les humains.` : " Tu écris désormais pour deux publics.";
    deck.add(
      "github/ai-instructions",
      listing(
        "Consignes pour IA",
        "Tu parles aux machines",
        signals.agentFiles.slice(0, 4).map((file) => ({ value: `×${n(file.value)}`, label: file.label })),
        `${n(signals.agentRepos)} de tes ${n(signals.checked)} derniers dépôts ${signals.agentRepos > 1 ? "ont" : "a"} un mode d'emploi pour assistant.${humans}`,
      ),
    );
    deck.fact("agentRepos", "Dépôts avec consignes pour IA", n(signals.agentRepos), "📋");
  }

  // Keys left in public: .env files committed, and commits that take a secret back out.
  const taken = commits.messages.secrets;
  if (signals || taken > 0) {
    const exposed = signals?.envRepos ?? 0;
    const items = [
      signals && { value: n(exposed), label: `fichier${s(exposed)} .env public${s(exposed)} dans tes ${n(signals.checked)} derniers dépôts` },
      { value: n(taken), label: `commit${s(taken)} qui retire${taken > 1 ? "nt" : ""} une clé ou un secret` },
    ].filter(Boolean) as { value: string; label: string }[];
    const advice =
      exposed > 0
        ? "Si une vraie clé s'y trouve, révoque-la : l'effacer ne suffit pas, l'historique s'en souvient."
        : taken > 0
          ? "Une clé retirée reste dans l'historique. Pense à la révoquer."
          : "Aucune clé en vue. Seuls les noms de fichiers et les titres de commits ont été regardés, pas leur contenu.";
    deck.add("github/ai-secrets", listing("Contrôle sécurité", exposed > 0 || taken > 0 ? "Oups" : "Rien en vue", items, advice));
  }

  if (dev.aiRepos.length > 0) {
    const count = dev.aiRepos.length;
    deck.add(
      "github/ai-repos",
      listing("Projets IA", count > 1 ? `${n(count)} projets IA` : "Ton projet IA", dev.aiRepos.slice(0, 5).map((name) => ({ label: short(name, 28) })), count <= 3 ? "Des dépôts qui parlent d'agents, de LLM ou de prompts. L'époque te va bien." : ""),
    );
  }

  deck.add("github/ai-persona", verdict("Verdict", "Face à l'IA, tu es…", dev.aiPersona));
  deck.fact("aiPersona", "Profil IA", dev.aiPersona.title, dev.aiPersona.emoji);
  deck.add("github/ai-closing", closing("Fin de transmission", "🤖", dev.avatarUrl, "Calculé sans IA, promis. D'après les co-signatures visibles dans tes commits publics."));
  return `@${dev.login} & l'IA · ${year}`;
}

/* ------------------------------------------------------------------ */
/* Duel                                                                 */
/* ------------------------------------------------------------------ */

type Round = { title: string; a: number; b: number; show?: (value: number) => string; quip: (winner: string, loser: string) => string; tie: string };

function buildDuel(a: DevStats, b: DevStats, deck: Deck) {
  const year = a.year;
  const both = (pick: (dev: DevStats) => number | null): [number, number] | null => {
    const [x, y] = [pick(a), pick(b)];
    return x === null || y === null ? null : [x, y];
  };
  const round = (title: string, values: [number, number] | null, quip: Round["quip"], tie: string, show?: Round["show"]): Round | null =>
    values && (values[0] > 0 || values[1] > 0) ? { title, a: values[0], b: values[1], quip, tie, show } : null;

  const rounds = [
    round("Contributions", both((d) => d.calendar.total), (w, l) => `${w} a plus de carrés verts. ${l} a peut-être une vie.`, "Autant de carrés verts. Vous vous copiez ?"),
    round("Plus longue série", both((d) => d.calendar.longestStreak?.days ?? 0), (w) => `${w} ne sait pas s'arrêter.`, "Même endurance. Impressionnant, ou inquiétant.", (v) => `${n(v)} j`),
    round("Journée record", both((d) => d.calendar.busiestDay?.count ?? 0), (w) => `${w} a tout donné en une seule journée.`, "Le même record. Le hasard fait bien les choses."),
    round("Commits de nuit", both((d) => d.commits.nightPct), (w, l) => `${w} code pendant que ${l} dort.`, "Aussi insomniaques l'un que l'autre.", (v) => `${v} %`),
    round("Pull requests", both((d) => d.prs), (w) => `${w} propose, les autres relisent.`, "Autant de pull requests. Égalité parfaite."),
    round("Étoiles", both((d) => d.stars), (w) => `Le public a choisi ${w}.`, "Le public n'arrive pas à choisir."),
    round("Le plus cyborg", both((d) => d.commits.ai.pct), (w) => `${w} délègue le plus à l'IA. Malin, ou paresseux ?`, "Autant d'IA des deux côtés.", (v) => `${v} %`),
  ].filter(Boolean) as Round[];

  deck.add(
    "github/duel-cover",
    present([
      kicker(`Duel GitHub ${year}`),
      { ...headline(`@${a.login}`, 310, 120, 160), oneLine: true },
      photo(M + 30, 500, 370, 370, "circle", a.avatarUrl),
      photo(CANVAS_W - M - 30 - 370, 790, 370, 370, "circle", b.avatarUrl),
      tag("VS", 770, 96, 0, CANVAS_W),
      { ...headline(`@${b.login}`, 1200, 120, 160), oneLine: true },
      body(`${rounds.length} rounds. Un seul gagnant.`, 1470, 54, 220),
    ]),
  );

  let winsA = 0;
  let winsB = 0;
  rounds.forEach((item, i) => {
    const winner = item.a === item.b ? null : item.a > item.b ? 0 : 1;
    if (winner === 0) winsA += 1;
    if (winner === 1) winsB += 1;
    const show = item.show ?? n;
    const [first, second] = winner === 1 ? [b, a] : [a, b];
    deck.add(
      "github/duel-round",
      present([
        kicker(`Round ${i + 1} / ${rounds.length}`),
        headline(item.title, 300, undefined, 320),
        ...versus({ login: a.login, avatar: a.avatarUrl, value: show(item.a) }, { login: b.login, avatar: b.avatarUrl, value: show(item.b) }, winner),
        tag(winner === null ? "Égalité" : `Round pour @${first.login}`, 1300, 48),
        body(winner === null ? item.tie : item.quip(`@${first.login}`, `@${second.login}`), 1450, 48, 250),
      ]),
      4000,
    );
  });

  deck.add(
    "github/duel-profiles",
    present([
      kicker("Les profils"),
      headline("Deux styles"),
      ...badges(
        [
          { emoji: a.persona.emoji, title: `@${a.login}`, detail: a.persona.title },
          { emoji: b.persona.emoji, title: `@${b.login}`, detail: b.persona.title },
        ],
        720,
        470,
      ),
      body(`${a.persona.title} contre ${b.persona.title.toLowerCase()} : il fallait bien que ça se règle ici.`, 1290, 50, 330),
    ]),
  );

  const tie = winsA === winsB;
  const [winner, loser] = winsB > winsA ? [b, a] : [a, b];
  const score = `${Math.max(winsA, winsB)} – ${Math.min(winsA, winsB)}`;
  deck.add(
    "github/duel-winner",
    tie
      ? present([
          kicker("Verdict"),
          headline("Match nul"),
          photo(M + 60, 720, 360, 360, "circle", a.avatarUrl),
          photo(CANVAS_W - M - 60 - 360, 720, 360, 360, "circle", b.avatarUrl),
          tag(score, 1150, 96),
          body(`Impossible de vous départager. Revanche en ${year + 1}.`),
        ])
      : present([
          kicker("Verdict"),
          { ...headline(`@${winner.login}`, 320, 150, 300), oneLine: true },
          ...portrait("circle", "emoji:🏆", winner.avatarUrl, 640, 480),
          tag(`Victoire ${score}`, 1180, 80),
          body(`@${loser.login}, la revanche se joue en ${year + 1}. D'ici là, il reste des commits à pousser.`, 1400, 52, 320),
        ]),
    5000,
  );
  deck.fact("score", "Score du duel", score, "🏆");
  if (!tie) deck.fact("winner", "Vainqueur", `@${winner.login}`, "🥇");
  return `@${a.login} vs @${b.login}`;
}

/* ------------------------------------------------------------------ */
/* Le dépôt d'équipe                                                    */
/* ------------------------------------------------------------------ */

function buildRepo(repo: RepoStats, deck: Deck) {
  const year = repo.year;
  const team = `${n(repo.peopleCount)} contributeur${s(repo.peopleCount)}`;

  deck.add(
    "github/repo-cover",
    present([
      kicker(`L'équipe · ${year}`),
      { ...headline(repo.name, 320, 150, 300), oneLine: true },
      ...portrait("circle", "emoji:🐙", repo.ownerAvatar, 660, 540),
      repo.peopleCount > 0 && tag(team, 1275, 54),
      body(repo.description ? short(repo.description, 110) : "Une année de commits, vue de l'intérieur.", 1440, 50, 270),
    ]),
  );

  if (repo.commits > 0) {
    const bots = repo.botCommits > 0 ? " Les robots ont aidé, on y revient." : "";
    const by = repo.exact ? `Poussés par ${team} cette année.${bots}` : `D'après les ${n(repo.commits)} derniers commits de l'année.${bots}`;
    deck.add("github/repo-total", number("Le compteur", "Ensemble, vous avez poussé", n(repo.commits), `commit${s(repo.commits)}`, by, "🔥"));
    deck.fact("commits", "Commits", n(repo.commits), "🔥");
  }

  if (repo.people.length >= 2) {
    deck.data.people = repo.people.map((person) => ({ label: `@${person.label}`, value: person.value }));
    deck.add("github/repo-podium", ranking("Podium", "Qui a le plus poussé ?", "people", `@${repo.people[0].label} devant tout le monde. Les autres : on vous voit.`));
  } else if (repo.people.length === 1) {
    deck.add("github/repo-podium", words("Podium", "Une équipe d'une personne", `@${repo.people[0].label}`, `${n(repo.people[0].value)} commits, et personne pour relire.`));
  }
  if (repo.people[0]) deck.fact("first", "N°1 de l'équipe", `@${repo.people[0].label}`, "🥇");

  const busiest = repo.perMonth.indexOf(Math.max(...repo.perMonth));
  if (repo.perMonth.filter((value) => value > 0).length >= 2) {
    deck.data.months = repo.perMonth.map((value, month) => ({ label: MONTH_INITIALS[month], value }));
    const sample = repo.monthsExact ? "" : " D'après les derniers commits lus.";
    deck.add("github/repo-months", bars("Le rythme", `${MONTHS[busiest][0].toUpperCase()}${MONTHS[busiest].slice(1)} en feu`, "months", `Le mois le plus chargé de l'équipe.${sample}`));
  }

  if (repo.stats.count >= 5) {
    deck.data.hours = repo.stats.perHour.map((value, hour) => ({ label: String(hour), value }));
    const night =
      repo.stats.night > 0 ? `${n(repo.stats.night)} commit${s(repo.stats.night)} entre minuit et 5 h. Quelqu'un ne dort pas.` : "Personne ne pousse entre minuit et 5 h. Une équipe qui dort, ça existe.";
    deck.add("github/repo-hours", hours("Horaires", `${hourLabel(repo.stats.favoriteHour)}, l'heure de pointe`, "hours", night));
  }

  if (repo.awards.length >= 2) {
    deck.add(
      "github/repo-awards",
      present([kicker("Cérémonie"), headline("Les trophées", 300, undefined, 320), ...badges(repo.awards.map((award) => ({ emoji: award.emoji, title: `${award.title} · @${award.login}`, detail: award.detail })))]),
      6000,
    );
  }

  const ai = repo.stats.ai;
  if (ai.commits > 0) {
    const tool = ai.tools[0] ? ` En tête : ${ai.tools[0].label}.` : "";
    deck.add("github/repo-ai", number("L'équipe augmentée", "Signé avec une IA", `${ai.pct} %`, "des commits", `${n(ai.commits)} commit${s(ai.commits)} co-signé${s(ai.commits)} par un assistant.${tool}`, "🤖"));
    deck.fact("aiPct", "Commits avec une IA", `${ai.pct} %`, "🤖");
  }

  if (repo.topBot && repo.topBot.value >= 2) {
    deck.add(
      "github/repo-bot",
      present([
        kicker("Employé du mois"),
        { ...headline(repo.topBot.label.replace(/\[bot\]$/, ""), 320, 150, 300), oneLine: true },
        card(M, 700, INNER, 640, "$accent", "out"),
        sticker("emoji:🤖", (CANVAS_W - 220) / 2, 760, 220),
        big(n(repo.topBot.value), 1030, 200, "$accentInk", M + 50, INNER - 100),
        label(`commit${s(repo.topBot.value)}`, M + 50, 1240, INNER - 100, 56, "$accentInk"),
        body("Jamais en retard, jamais en congé, jamais invité au pot de départ."),
      ]),
    );
  }

  const done = [
    repo.mergedPrs !== null && repo.mergedPrs > 0 && { value: n(repo.mergedPrs), label: `pull request${s(repo.mergedPrs)} fusionnée${s(repo.mergedPrs)}` },
    repo.closedIssues !== null && repo.closedIssues > 0 && { value: n(repo.closedIssues), label: `issue${s(repo.closedIssues)} fermée${s(repo.closedIssues)}` },
    repo.stats.messages.fixes > 0 && { value: n(repo.stats.messages.fixes), label: "correctifs dans les derniers commits" },
  ].filter(Boolean) as { value: string; label: string }[];
  if (done.length >= 2) deck.add("github/repo-done", listing("Du travail fini", "Ce qui est sorti", done, "Chaque ligne, c'est quelqu'un qui a relu, testé, ou croisé les doigts."));

  const refrain = repo.stats.messages.repeated;
  if (refrain && refrain.count >= 3) {
    deck.add("github/repo-refrain", words("Le refrain", "Le tube de l'année", `« ${refrain.text} »`, `Écrit ${n(refrain.count)} fois dans les messages de commit. Un classique.`));
  }

  deck.add("github/repo-closing", closing("Merci l'équipe", "🙌", repo.ownerAvatar, `À ${year + 1}, avec encore plus de carrés verts.`));
  return `${repo.name} · ${year}`;
}

/* ------------------------------------------------------------------ */

export function generateGithubWrap(input: { id: string } & GithubSource): Wrap {
  const deck = new Deck();
  let title: string;
  let year: number;
  if (input.mode === "solo") {
    title = buildSolo(input.dev, deck);
    year = input.dev.year;
  } else if (input.mode === "ai") {
    title = buildAi(input.dev, deck);
    year = input.dev.year;
  } else if (input.mode === "duel") {
    title = buildDuel(input.a, input.b, deck);
    year = input.a.year;
  } else {
    title = buildRepo(input.repo, deck);
    year = input.repo.year;
  }
  const now = new Date().toISOString();
  return {
    version: 1,
    id: input.id,
    type: "github",
    title: title.slice(0, 80),
    themeId: input.mode === "ai" ? "cyborg" : "github",
    period: { from: `${year}-01-01`, to: `${year}-12-31` },
    people: [],
    stats: null,
    data: deck.data,
    facts: deck.facts,
    slides: deck.slides,
    createdAt: now,
    updatedAt: now,
  };
}
