"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type Props = {
  storageKey?: string;
  forceOnMount?: boolean;
  durationMs?: number;
  label?: string;
};

export default function LogoPageTransition({
  storageKey = "futuristeeth-logo-transition",
  forceOnMount = false,
  durationMs = 5000,
  label = "Saving up your medical history...",
}: Props) {
  const [show, setShow] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    if (forceOnMount) {
      setShow(true);

      const mountedTimer = window.setTimeout(() => {
        setShow(false);
      }, durationMs);

      return () => window.clearTimeout(mountedTimer);
    }

    const shouldAnimate = sessionStorage.getItem(storageKey) === "1";
    if (!shouldAnimate) return;

    sessionStorage.removeItem(storageKey);
    setShow(true);

    const timer = window.setTimeout(() => {
      setShow(false);
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [durationMs, forceOnMount, mounted, storageKey]);

  useEffect(() => {
    if (!mounted) return;

    document.body.classList.toggle("logo-transition-active", show);

    return () => {
      document.body.classList.remove("logo-transition-active");
    };
  }, [mounted, show]);

  if (!mounted || !show) return null;

  return createPortal(
    <div className="logo-transition-overlay" aria-hidden="true">
      <div className="logo-transition-logo-wrap">
        <div className="logo-transition-logo">
          <Image
            src="/futuristeeth-logo-2.png"
            alt="Futuristeeth"
            width={140}
            height={140}
            priority
          />
        </div>
        <p className="logo-transition-label">{label}</p>
      </div>
    </div>,
    document.body,
  );
}
