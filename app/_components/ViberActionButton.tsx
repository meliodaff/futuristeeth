"use client";

import type { MouseEvent } from "react";

type ViberActionButtonProps = {
  href: string;
  fallbackHref: string;
  className: string;
  children: React.ReactNode;
};

export function ViberActionButton({
  href,
  fallbackHref,
  className,
  children,
}: ViberActionButtonProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();

    if (typeof window === "undefined") {
      return;
    }

    window.location.href = href;

    window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        window.location.href = fallbackHref;
      }
    }, 1000);
  };

  return (
    <a href={href} onClick={handleClick} className={className}>
      {children}
    </a>
  );
}