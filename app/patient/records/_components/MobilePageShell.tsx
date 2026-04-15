"use client";

import { useEffect, useState } from "react";

type EnterDirection = "from-left" | "from-right";

const PAGE_TRANSITION_DIRECTION_KEY =
  "futuristeeth-page-transition-direction";

type Props = {
  id: string;
  className?: string;
  children: React.ReactNode;
};

export default function MobilePageShell({ id, className, children }: Props) {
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

    sessionStorage.removeItem(PAGE_TRANSITION_DIRECTION_KEY);
  }, []);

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
