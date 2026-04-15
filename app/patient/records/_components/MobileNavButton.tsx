"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

const PAGE_TRANSITION_DIRECTION_KEY = "futuristeeth-page-transition-direction";
const MEDICAL_HISTORY_SAVING_KEY = "futuristeeth-medical-history-saving";
const MEDICAL_HISTORY_SAVING_EVENT =
  "futuristeeth-medical-history-saving-change";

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
  const [isSaveLocked, setIsSaveLocked] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const syncLock = () => {
      setIsSaveLocked(
        sessionStorage.getItem(MEDICAL_HISTORY_SAVING_KEY) === "1",
      );
    };

    const onSavingChange = () => syncLock();

    syncLock();
    window.addEventListener(MEDICAL_HISTORY_SAVING_EVENT, onSavingChange);

    return () => {
      window.removeEventListener(MEDICAL_HISTORY_SAVING_EVENT, onSavingChange);
    };
  }, []);

  const handleClick = () => {
    if (isSaveLocked) {
      toast.loading("Please wait, medical history is still saving...", {
        id: "patient-nav-save-lock",
      });
      return;
    }

    if (disabled || navigating) return;

    setNavigating(true);
    const shell = document.getElementById(targetId);
    const leaveClass =
      direction === "back"
        ? "mobile-page-leave-to-right"
        : "mobile-page-leave-to-left";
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
      disabled={disabled || navigating || isSaveLocked}
      className={className}
    >
      {isSaveLocked ? "Saving..." : children}
    </button>
  );
}
