"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  href: string;
  children: React.ReactNode;
  className?: string;
  targetId: string;
  disabled?: boolean;
  transitionStorageKey?: string;
};

export default function MobileNavButton({
  href,
  children,
  className,
  targetId,
  disabled = false,
  transitionStorageKey = "futuristeeth-logo-transition",
}: Props) {
  const router = useRouter();
  const [navigating, setNavigating] = useState(false);

  const handleClick = () => {
    if (disabled || navigating) return;

    setNavigating(true);
    const shell = document.getElementById(targetId);
    shell?.classList.add("mobile-page-leave");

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
