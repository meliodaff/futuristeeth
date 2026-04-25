export type AppNotification = {
  notification_id: string;
  display_id?: string | null;
  type?: string | null;
  title?: string | null;
  message: string;
  related_id?: string | null;
  related_type?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at?: string | null;
};

type NotificationsPayload = {
  success?: boolean;
  data?: AppNotification[];
  error?: string;
};

export async function fetchNotifications(limit = 20): Promise<AppNotification[]> {
  const response = await fetch(`/api/notifications?limit=${limit}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  const payload = (await response.json()) as NotificationsPayload;

  if (!response.ok || !payload.success) {
    throw new Error(payload.error || "Failed to fetch notifications.");
  }

  return payload.data || [];
}

export async function markAllNotificationsRead(): Promise<void> {
  const response = await fetch("/api/notifications", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({ mark_all: true }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    error?: string;
  };

  if (!response.ok || !payload.success) {
    throw new Error(payload.error || "Failed to mark notifications as read.");
  }
}

export function formatRelativeTime(timestamp?: string | null): string {
  if (!timestamp) return "Just now";

  const then = new Date(timestamp).getTime();
  const now = Date.now();

  if (!Number.isFinite(then)) return "Just now";

  const deltaSec = Math.max(0, Math.floor((now - then) / 1000));
  if (deltaSec < 60) return "Just now";

  const deltaMin = Math.floor(deltaSec / 60);
  if (deltaMin < 60) return `${deltaMin} minute${deltaMin === 1 ? "" : "s"} ago`;

  const deltaHour = Math.floor(deltaMin / 60);
  if (deltaHour < 24) return `${deltaHour} hour${deltaHour === 1 ? "" : "s"} ago`;

  const deltaDay = Math.floor(deltaHour / 24);
  return `${deltaDay} day${deltaDay === 1 ? "" : "s"} ago`;
}
