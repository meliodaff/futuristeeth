"use client";

import { useEffect, useState } from "react";

type EnterDirection = "from-left" | "from-right";

const PAGE_TRANSITION_DIRECTION_KEY =
  "futuristeeth-page-transition-direction";

type Props = {
  id: string;
  className?: string;
  children: React.ReactNode;
  consumeTransitionDirection?: boolean;
};

export default function MobilePageShell({
  id,
  className,
  children,
  consumeTransitionDirection = true,
}: Props) {
  const [enterDirectionClass, setEnterDirectionClass] = useState(
    "mobile-page-enter-from-right",
  );

  useEffect(() => {
    const savedDirection = sessionStorage.getItem(
      PAGE_TRANSITION_DIRECTION_KEY,
    ) as EnterDirection | null;

    if (savedDirection === "from-left") {
      setEnterDirectionClass("mobile-page-enter-from-left");
    } else {
      setEnterDirectionClass("mobile-page-enter-from-right");
    }

    if (consumeTransitionDirection) {
      sessionStorage.removeItem(PAGE_TRANSITION_DIRECTION_KEY);
    }
  }, [consumeTransitionDirection]);

  return (
    <div
      id={id}
      data-patient-page-shell="true"
      className={`${enterDirectionClass} ${className ?? ""}`}
    >
      {children}
    </div>
  );
}
