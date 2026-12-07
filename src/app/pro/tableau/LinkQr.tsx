"use client";

import { Check, Copy, Download } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

const COLORS = { dark: "#151334", light: "#FFFFFF" };

function save(href: string, name: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
}

/** A link's address and its QR code, to copy, print or put on a slide. */
export function LinkQr({ url, file }: { url: string; file: string }) {
  const [png, setPng] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: COLORS }).then((data) => alive && setPng(data));
    return () => {
      alive = false;
    };
  }, [url]);

  async function svg() {
    const text = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: COLORS });
    const href = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
    save(href, `${file}.svg`);
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- a QR code drawn here */}
      {png ? <img src={png} alt={`QR code vers ${url}`} className="h-36 w-36 shrink-0 rounded-xl ring-1 ring-line" /> : <div className="h-36 w-36 shrink-0 rounded-xl bg-surface" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 rounded-xl bg-surface p-2 pl-3">
          <span className="min-w-0 flex-1 truncate font-mono text-sm">{url}</span>
          <button
            type="button"
            className="btn btn-secondary shrink-0 px-3 py-1.5 text-sm"
            onClick={async () => {
              await navigator.clipboard.writeText(url).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copié" : "Copier"}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={!png} onClick={() => png && save(png, `${file}.png`)} className="btn btn-ghost px-3 py-1.5 text-sm">
            <Download className="h-4 w-4" />
            QR code PNG
          </button>
          <button type="button" onClick={() => void svg()} className="btn btn-ghost px-3 py-1.5 text-sm">
            <Download className="h-4 w-4" />
            QR code SVG (impression)
          </button>
        </div>
      </div>
    </div>
  );
}
