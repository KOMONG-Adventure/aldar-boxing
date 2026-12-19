"use client";
import { useState, useEffect, useRef } from "react";
import TeacherControls from "./TeacherControls";
import UserInbox from "./UserInbox";

type ClassInfo = {
  id: string;
  title: string;
  coach: string;
  teacher_id: string | null;
  teacher_name: string | null;
  child_id: string;
  child_name: string;
  specific_date: string | null;
  slots: { day: number; start: string; end: string }[] | null;
};
type Message = {
  id: string;
  message: string;
  from_child: boolean;
  created_at: string;
};

function Thread({ peer, teacher }: { peer: string; teacher: boolean }) {
  const [items, set] = useState<Message[]>([]),
    [error, report] = useState(""),
    [busy, wait] = useState(false),
    [revision, reload] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const url = "/api/class-chat?peer=" + encodeURIComponent(peer);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (active) set(data);
      } catch {
        if (active) report("Чат уншиж чадсангүй.");
      }
    }
    void load();
    const timer = setInterval(() => {
      if (!document.hidden && box.current?.getClientRects().length) void load();
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [url, revision]);
  const last = items.at(-1)?.id;
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [last]);
  return (
    <div className="space-y-3">
      <div
        ref={box}
        aria-live="polite"
        className="flex max-h-[42dvh] flex-col gap-2 overflow-y-auto py-2"
      >
        {!items.length && (
          <p className="text-center text-xs opacity-70">
            Харилцан яриагаа эхлүүлээрэй.
          </p>
        )}
        {items.map((m) => (
          <div
            key={m.id}
            className={
              "max-w-[85%] shrink-0 break-words rounded-2xl px-4 py-2 text-sm " +
              (m.from_child !== teacher
                ? "self-end bg-blue-700 text-white"
                : "self-start border border-zinc-500/40")
            }
          >
            {m.message}
            <time className="mt-1 block text-[10px] opacity-75">
              {new Date(m.created_at).toLocaleString("mn-MN", {
                dateStyle: "short",
                timeStyle: "short",
              })}
            </time>
          </div>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          wait(true);
          report("");
          try {
            const r = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                message: new FormData(form).get("message"),
              }),
            });
            if (!r.ok) throw Error();
            form.reset();
            reload((x) => x + 1);
          } catch {
            report("Илгээж чадсангүй.");
          } finally {
            wait(false);
          }
        }}
      >
        <input
          required
          readOnly={busy}
          maxLength={1000}
          name="message"
          placeholder="Зурвас бичих"
          className="min-w-0 flex-1 rounded-2xl border border-zinc-500/50 p-3"
        />
        <button
          disabled={busy}
          className="rounded-2xl bg-blue-700 px-3 text-sm text-white"
        >
          {busy ? "…" : "Илгээх"}
        </button>
      </form>
    </div>
  );
}
export default function ChildPortal({
  teacher = false,
  chatOnly = false,
}: {
  teacher?: boolean;
  chatOnly?: boolean;
}) {
  const [tab, select] = useState(teacher || chatOnly ? 2 : 0),
    [classes, set] = useState<ClassInfo[] | null>(null),
    [peer, pick] = useState(""),
    [error, report] = useState(""),
    [count, unread] = useState(0);
  const [contactAttempt, retryContacts] = useState(0);
  const [contactError, setContactError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/class-chat",{cache:"no-store",signal:controller.signal})
      .then(async (r) => {
        const data = await r.json();
        if (r.status === 401) { window.location.replace("/bagsh"); return; }
        if (!r.ok) throw Error(data.error || "Чат ачаалсангүй.");
        if (!controller.signal.aborted) set(data);
      })
      .catch(error => {if(!controller.signal.aborted)setContactError(error.message);});
    return () => controller.abort();
  }, [contactAttempt]);
  const [attendance, saveAttendance] = useState<
    {
      id: string;
      date: string;
      status: string;
      check_in_time: string;
      check_out_time: string;
      sessions: { title: string } | null;
    }[]
  >([]);
  useEffect(() => {
    if (teacher || chatOnly) return;
    fetch("/api/class-chat?attendance")
      .then(async (r) => {
        if (!r.ok) throw Error();
        saveAttendance(await r.json());
      })
      .catch(() => report("Ирц татаж чадсангүй."));
  }, [teacher, chatOnly]);
  const [search, setSearch] = useState("");
  const [selectedContact, setSelectedContact] = useState<ClassInfo | null>(null);
  const peers = new Map<string, string>();
  classes?.forEach((c) => {
    if (c.teacher_id)
      peers.set(
        teacher ? c.child_id : c.teacher_id,
        (teacher ? c.child_name : c.teacher_name) + " · " + c.title,
      );
  });
  const current = (peers.has(peer) ? peer : "") || Array.from(peers.keys())[0];
  if (contactError) return <div className="space-y-2"><p role="alert">{contactError}</p><button type="button" className="min-h-11 rounded-xl border px-4" onClick={() => {setContactError("");retryContacts(n=>n+1);}}>Дахин оролдох</button></div>;
  if (teacher) {
    if (error) return <p role="alert">{error}</p>;
    if (!classes) return <p role="status">Уншиж байна…</p>;
    if (selectedContact) {
      return (
        <section className="space-y-4">
          <button type="button" className="min-h-11 px-1 text-sm font-semibold"
            onClick={() => setSelectedContact(null)}>
            ← Харилцагчид руу буцах
          </button>
          <header className="min-w-0 break-words">
            <h3 className="font-bold">{selectedContact.child_name}</h3>
            <p className="text-xs text-zinc-400">{selectedContact.title}</p>
          </header>
          <Thread key={selectedContact.child_id} peer={selectedContact.child_id} teacher />
        </section>
      );
    }
    const query = search.trim().toLocaleLowerCase("mn");
    const contacts = [...new Map(classes.map(contact => [
      JSON.stringify([contact.child_id, contact.child_name, contact.id]), contact,
    ])).values()]
      .filter(contact => contact.child_name.toLocaleLowerCase("mn").includes(query))
      .sort((a, b) => a.child_name.localeCompare(b.child_name, "mn"));
    return (
      <section className="space-y-3">
        <input type="search" aria-label="Хүүхдийн нэрээр хайх" placeholder="Хүүхдийн нэрээр хайх"
          value={search} onChange={event => setSearch(event.target.value)}
          className="min-h-11 w-full rounded-2xl border border-zinc-500/30 bg-[var(--club-panel)] px-4 text-base" />
        {contacts.length === 0 && (
          <p className="p-3 text-sm text-zinc-400">
            {query ? "Хайлтад тохирох хүүхэд алга." : "Ангитай холбогдсон чатлах аккаунт алга."}
          </p>
        )}
        <ul className="space-y-2">
          {contacts.map(contact => (
            <li key={JSON.stringify([contact.child_id, contact.child_name, contact.id])}
              className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-zinc-500/30 bg-[var(--club-panel)] p-3">
              <div className="min-w-0 break-words">
                <p className="text-sm font-semibold">{contact.child_name}</p>
                <p className="mt-1 text-xs text-zinc-400">{contact.title}</p>
              </div>
              <button type="button" aria-label={contact.child_name + " — Чат"}
                className="min-h-11 shrink-0 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white"
                onClick={() => setSelectedContact(contact)}>Чат</button>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  return (
    <div
      className={
        teacher || chatOnly ? "space-y-3" : "mx-auto min-h-dvh max-w-xl space-y-5 px-4 py-7"
      }
    >
      {!teacher && !chatOnly && (
        <>
          <header className="flex items-center justify-between">
            <strong>{classes?.[0]?.child_name || "Миний булан"}</strong>
            <TeacherControls action="logout" />
          </header>
          <nav className="grid grid-cols-4 gap-1 rounded-2xl border border-zinc-500/30 bg-zinc-500/10 p-1">
            {[
              "Миний анги",
              "Мэдэгдэл" + (count ? " · " + count : ""),
              "Багш",
              "Ирц",
            ].map((name, i) => (
              <button
                key={i}
                className={
                  "rounded-xl py-3 text-sm font-semibold " +
                  (tab === i ? "bg-blue-700 text-white" : "")
                }
                onClick={() => select(i)}
              >
                {name}
              </button>
            ))}
          </nav>
          <div hidden={tab !== 1}>
            <UserInbox onUnreadChange={unread} />
          </div>
        </>
      )}
      {error ||
        (!classes
          ? "Уншиж байна…"
          : tab === 0 && !classes.length
            ? "Бүртгэлтэй анги алга."
            : null)}
      {tab === 0 &&
        classes?.map((c) => (
          <article
            key={c.id}
            className="space-y-2 rounded-3xl border border-zinc-500/30 bg-zinc-500/10 p-5"
          >
            <h2 className="text-lg font-bold">{c.title}</h2>
            <p>Багш · {c.teacher_name || c.coach}</p>
            {c.slots?.map((t) => (
              <p key={t.day} className="text-sm">
                {c.specific_date ||
                  ["", "Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"][t.day]}{" "}
                · {t.start}–{t.end}
              </p>
            ))}
          </article>
        ))}
      {tab === 3 && (
        <section className="space-y-3">
          <h2 className="font-bold">Миний ирц</h2>
          {!attendance.length && <p>Ирцийн бүртгэл алга.</p>}
          {attendance.map((a) => (
            <article
              key={a.id}
              className="rounded-2xl border border-zinc-500/30 p-4"
            >
              <strong>
                {a.date} · {a.sessions?.title}
              </strong>
              <p className="mt-2 text-sm">
                {a.status === "present"
                  ? "Ирсэн · " +
                    (a.check_in_time || "") +
                    " / Явсан · " +
                    (a.check_out_time || "Бүртгээгүй")
                  : a.status === "sick"
                    ? "Өвчтэй"
                    : "Тасалсан"}
              </p>
            </article>
          ))}
        </section>
      )}
      {tab === 2 &&
        classes &&
        (current ? (
          <>
            <select
              aria-label="Харилцагч"
              className="w-full rounded-xl bg-[var(--club-raised)] p-3"
              value={current}
              onChange={(e) => pick(e.target.value)}
            >
              {Array.from(peers, ([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <Thread key={current} peer={current} teacher={teacher} />
          </>
        ) : (
          <p>
            {teacher
              ? "Хариуцсан ангитай холбогдсон гэр бүлийн аккаунт алга."
              : "Ангийн багшийн чат холбогдоогүй байна."}
          </p>
        ))}
    </div>
  );
}
