/// <reference lib="webworker" />
import { unzipSync } from "fflate";
import { computeStats, type StatsOptions } from "@/lib/stats/compute";
import { type DateOrder, type ParsedChat, ParseError, parseChat } from "./parse";

/*
 * Parsing runs here so the page never freezes on big chats. The chat stays in
 * this worker's memory: only counts and stats go back to the page.
 */

export type WorkerRequest =
  | { type: "parse"; buffer: ArrayBuffer; fileName: string; forcedOrder?: DateOrder }
  | { type: "reparse"; forcedOrder: DateOrder }
  | { type: "stats"; options: StatsOptions };

export type ChatSummary = {
  senders: { name: string; messages: number }[];
  messageCount: number;
  firstAt: number | null;
  lastAt: number | null;
  format: ParsedChat["format"];
  sampleDate: string;
};

export type WorkerResponse =
  | { type: "parsed"; summary: ChatSummary; ms: number }
  | { type: "stats"; stats: ReturnType<typeof computeStats> }
  | { type: "error"; code: string; message: string };

let chat: ParsedChat | null = null;
let rawText = "";

function extractText(buffer: ArrayBuffer, fileName: string) {
  const bytes = new Uint8Array(buffer);
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"
  if (!isZip) return new TextDecoder("utf-8").decode(bytes);

  // Only read the .txt: media files in the zip are skipped without being unpacked.
  const files = unzipSync(bytes, {
    filter: (file) => file.name.toLowerCase().endsWith(".txt") && !file.name.startsWith("__MACOSX"),
  });
  const names = Object.keys(files);
  const best =
    names.find((n) => /_chat\.txt$/i.test(n)) ??
    names.find((n) => /whatsapp/i.test(n)) ??
    names.sort((a, b) => files[b].length - files[a].length)[0];
  if (!best) throw new ParseError("not_whatsapp", `Aucune discussion trouvée dans ${fileName}.`);
  return new TextDecoder("utf-8").decode(files[best]);
}

function summarize(parsed: ParsedChat): ChatSummary {
  const counts = new Array<number>(parsed.senders.length).fill(0);
  for (const m of parsed.messages) counts[m.s]++;
  return {
    senders: parsed.senders.map((name, i) => ({ name, messages: counts[i] })),
    messageCount: parsed.messages.length,
    firstAt: parsed.firstAt,
    lastAt: parsed.lastAt,
    format: parsed.format,
    sampleDate: parsed.sampleDate,
  };
}

function reply(message: WorkerResponse) {
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(message);
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  try {
    if (request.type === "parse" || request.type === "reparse") {
      const start = performance.now();
      if (request.type === "parse") rawText = extractText(request.buffer, request.fileName);
      else if (!rawText) throw new Error("Aucune discussion chargée.");
      chat = parseChat(rawText, request.forcedOrder);
      // The file's text is only read again to take its dates the other way round: otherwise it is let go (tens of MB).
      if (request.type === "parse" && !chat.format.ambiguous) rawText = "";
      reply({ type: "parsed", summary: summarize(chat), ms: Math.round(performance.now() - start) });
    } else if (request.type === "stats") {
      if (!chat) throw new Error("Aucune discussion chargée.");
      reply({ type: "stats", stats: computeStats(chat, request.options) });
    }
  } catch (error) {
    reply({
      type: "error",
      code: error instanceof ParseError ? error.code : "unknown",
      message: error instanceof Error ? error.message : "Erreur inconnue",
    });
  }
};
