"use client";

import { useCallback, useEffect, useRef } from "react";
import type { StatsOptions } from "@/lib/stats/compute";
import type { DateOrder } from "./parse";
import type { WorkerRequest, WorkerResponse } from "./worker";

export class WorkerError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Talks to the parsing Web Worker; one request at a time. */
export function useChatWorker() {
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    return () => workerRef.current?.terminate();
  }, []);

  const send = useCallback(<T extends WorkerResponse["type"]>(request: WorkerRequest, expect: T) => {
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    }
    const worker = workerRef.current;
    return new Promise<Extract<WorkerResponse, { type: T }>>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const data = event.data;
        if (data.type === "error") reject(new WorkerError(data.code, data.message));
        else if (data.type === expect) resolve(data as Extract<WorkerResponse, { type: T }>);
      };
      worker.onerror = (event) => reject(new WorkerError("crash", event.message || "Le fichier n'a pas pu être lu."));
      if (request.type === "parse") worker.postMessage(request, [request.buffer]);
      else worker.postMessage(request);
    });
  }, []);

  return {
    parse: (buffer: ArrayBuffer, fileName: string, forcedOrder?: DateOrder) =>
      send({ type: "parse", buffer, fileName, forcedOrder }, "parsed"),
    reparse: (forcedOrder: DateOrder) => send({ type: "reparse", forcedOrder }, "parsed"),
    stats: (options: StatsOptions) => send({ type: "stats", options }, "stats"),
  };
}
