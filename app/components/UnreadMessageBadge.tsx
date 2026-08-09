"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageRuntime";

export default function UnreadMessageBadge({ initialCount }: { initialCount: number }) {
  const { t } = useLanguage();
  const [count, setCount] = useState(initialCount);

  useEffect(() => {
    async function refresh() {
      const response = await fetch("/api/my-space/messages/unread", { cache: "no-store" });
      if (response.ok) {
        const data = (await response.json()) as { unreadCount: number };
        setCount(data.unreadCount);
      }
    }
    const interval = window.setInterval(() => void refresh(), 15_000);
    return () => window.clearInterval(interval);
  }, []);

  if (count < 1) return null;
  return (
    <span className="absolute right-4 top-4 min-w-6 rounded-full bg-red-600 px-1.5 py-0.5 text-center text-xs font-bold text-white" aria-label={t(`${count} unread messages`)}>
      {count > 99 ? "99+" : count}
    </span>
  );
}
