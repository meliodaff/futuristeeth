"use client";

import { useEffect, useState } from "react";
import LogoPageTransition from "./LogoPageTransition";

type Props = {
  children: React.ReactNode;
  delayMs?: number;
  triggerStorageKey?: string;
};

export default function DelayedRecordsReveal({
  children,
  delayMs = 5000,
  triggerStorageKey = "futuristeeth-trigger-records-reveal",
}: Props) {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const shouldDelay = sessionStorage.getItem(triggerStorageKey) === "1";
    if (!shouldDelay) {
      setIsReady(true);
      return;
    }

    sessionStorage.removeItem(triggerStorageKey);

    const timer = window.setTimeout(() => {
      setIsReady(true);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [delayMs, triggerStorageKey]);

  if (!isReady) {
    return (
      <>
        <LogoPageTransition forceOnMount durationMs={delayMs} />
        <div className="min-h-[260px]" aria-hidden="true" />
      </>
    );
  }

  return <div className="records-content-reveal">{children}</div>;
}
