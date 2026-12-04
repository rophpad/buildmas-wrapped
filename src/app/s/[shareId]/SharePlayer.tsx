"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { StoryPlayer } from "@/components/player/StoryPlayer";
import { track } from "@/lib/analytics";
import type { Gift, Wrap } from "@/lib/wrap/types";
import { GiftIntro } from "./GiftGate";

export function SharePlayer({ wrap, gift }: { wrap: Wrap; gift?: Gift | null }) {
  const [opened, setOpened] = useState(!gift);
  useEffect(() => {
    track("visit_from_share");
  }, []);
  if (gift && !opened) return <GiftIntro to={gift.to} from={gift.from} message={gift.message} onOpen={() => setOpened(true)} />;
  return (
    <StoryPlayer
      wrap={wrap}
      watermark={wrap.hideCredit ? "none" : "credit"}
      endCard={
        <Link href="/?ref=share" className="btn w-full bg-white py-3.5 text-base text-ink shadow-float hover:bg-white/90">
          <Sparkles className="h-4 w-4 text-brand-deep" />
          Créez le vôtre
        </Link>
      }
    />
  );
}
