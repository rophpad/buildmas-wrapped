"use client";

import { Gift as GiftIcon, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [
    { label: "jours", value: Math.floor(total / 86400) },
    { label: "heures", value: Math.floor((total % 86400) / 3600) },
    { label: "min", value: Math.floor((total % 3600) / 60) },
    { label: "s", value: total % 60 },
  ];
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-brand p-6 text-center text-ink">
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}

/** Before the reveal date: a countdown. The slides are not sent to the browser yet. */
export function GiftLocked({ to, from, revealAt }: { to: string; from: string; revealAt: string }) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const target = new Date(revealAt).getTime();
    const tick = () => {
      const remaining = target - Date.now();
      setLeft(remaining);
      if (remaining <= 0) router.refresh();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [revealAt, router]);
  const when = new Date(revealAt).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return (
    <Shell>
      <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-ink text-brand">
        <LockKeyhole className="h-9 w-9" />
      </span>
      <h1 className="display mt-6 text-5xl">{to ? `${to}, un cadeau vous attend` : "Un cadeau vous attend"}</h1>
      {from && <p className="mt-3 font-semibold">De la part de {from}</p>}
      <div className="mt-8 grid grid-cols-4 gap-2" suppressHydrationWarning>
        {parts(left ?? 0).map((part) => (
          <div key={part.label} className="rounded-2xl bg-white/90 py-4">
            <p className="display text-3xl tabular-nums">{left === null ? "–" : part.value}</p>
            <p className="mt-1 text-xs font-semibold text-muted">{part.label}</p>
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm font-medium" suppressHydrationWarning>
        Il s&apos;ouvre le {when}.
      </p>
      <Link href="/?ref=gift" className="mt-8 inline-block text-sm font-semibold underline">
        Créer mon propre Wrap
      </Link>
    </Shell>
  );
}

/** After the reveal date: the gift card, then the slides. */
export function GiftIntro({ to, from, message, onOpen }: { to: string; from: string; message: string; onOpen: () => void }) {
  return (
    <Shell>
      <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-ink text-brand">
        <GiftIcon className="h-9 w-9" />
      </span>
      <h1 className="display mt-6 text-5xl">{to ? `Pour ${to}` : "Un cadeau pour vous"}</h1>
      {message && <p className="mt-6 whitespace-pre-line rounded-3xl bg-white p-6 text-left text-lg leading-snug">{message}</p>}
      {from && <p className="mt-4 font-semibold">{from}</p>}
      <button type="button" onClick={onOpen} className="btn btn-primary mt-8 w-full py-4 text-base">
        <GiftIcon className="h-5 w-5" />
        Ouvrir mon cadeau
      </button>
    </Shell>
  );
}
