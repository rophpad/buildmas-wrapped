"use client";

import dynamic from "next/dynamic";

/** SlideStage needs the browser (canvas): load it on the client only. */
export const LazySlide = dynamic(() => import("./SlideStage"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-ink/10" />,
});
