"use client";
import { useEffect, useRef, useState } from "react";
type Notice = {
  id: string;
  title: string;
  image?: string;
  message: string;
  created_at: string;
  read_at: string | null;
};
export default function UserInbox({
  onUnreadChange,
}: { onUnreadChange?: (count: number) => void } = {}) {
  const [items, setItems] = useState<Notice[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    onUnreadChange?.(items.filter((item) => !item.read_at).length);
  }, [items, onUnreadChange]);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const r = await fetch("/api/user-notifications", { cache: "no-store" });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        if (!active) return;
        if (
          seen.current &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted" &&
          localStorage.getItem("aldar-browser-notifications") === "true"
        ) {
          for (const item of data as Notice[])
            if (!item.read_at && !seen.current.has(item.id))
              try {
                new Notification(item.title, {
                  body: item.message,
                  tag: item.id,
                });
              } catch {
                /* Mobile browsers may only support service worker notifications. */
              }
        }
        seen.current = new Set((data as Notice[]).map((n) => n.id));
        setItems(data);
        setError("");
      } catch (e) {
        if (active)
          setError(e instanceof Error ? e.message : "Холболтын алдаа.");
      }
    }
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold">
          Мэдэгдэл ({items.filter((i) => !i.read_at).length})
        </h2>
        <button
          disabled={busy || !items.some((i) => !i.read_at)}
          className="text-xs underline disabled:opacity-40"
          onClick={async () => {
            setBusy(true);
            try {
              const r = await fetch("/api/user-notifications", {
                method: "PATCH",
              });
              if (!r.ok) throw new Error("Хадгалж чадсангүй.");
              setItems(
                items.map((i) => ({ ...i, read_at: new Date().toISOString() })),
              );
            } catch (e) {
              setError(e instanceof Error ? e.message : "Алдаа.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Уншсан болгох
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      {!items.length && !error && (
        <p className="py-6 text-sm text-zinc-400">Одоогоор мэдэгдэл алга.</p>
      )}
      {items.map((item) => (
        <article
          key={item.id}
          className={`rounded-2xl border p-4 ${item.read_at ? "border-zinc-800" : "border-zinc-400"}`}
        >
          <h3 className="font-semibold">{item.title}</h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">
            {item.message}
          </p>
          {item.image && (
            <a href={item.image} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                loading="lazy"
                alt={item.title}
                className="mt-3 max-h-60 rounded-xl object-contain"
              />
            </a>
          )}
          <time className="mt-3 block text-xs text-zinc-400">
            {new Date(item.created_at).toLocaleString("mn-MN", {
              timeZone: "Asia/Ulaanbaatar",
            })}
          </time>
        </article>
      ))}
    </section>
  );
}
