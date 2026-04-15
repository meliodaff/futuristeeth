"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const PAGE_TRANSITION_DIRECTION_KEY =
  "futuristeeth-page-transition-direction";

type Direction = "forward" | "back";

type Props = {
  href: string;
  children: React.ReactNode;
  className?: string;
  targetId: string;
  disabled?: boolean;
  direction?: Direction;
  transitionStorageKey?: string;
};

export default function MobileNavButton({
  href,
  children,
  className,
  targetId,
  disabled = false,
  direction = "forward",
  transitionStorageKey = "futuristeeth-logo-transition",
}: Props) {
  const router = useRouter();
  const [navigating, setNavigating] = useState(false);

  const handleClick = () => {
    if (disabled || navigating) return;

    setNavigating(true);
    const shell = document.getElementById(targetId);
    const leaveClass =
      direction === "back" ? "mobile-page-leave-to-right" : "mobile-page-leave-to-left";
    shell?.classList.add(leaveClass);

    const enterDirection = direction === "back" ? "from-left" : "from-right";
    sessionStorage.setItem(PAGE_TRANSITION_DIRECTION_KEY, enterDirection);

    window.setTimeout(() => {
      router.push(href);
    }, 165);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || navigating}
      className={className}
    >
      {children}
    </button>
  );
}
