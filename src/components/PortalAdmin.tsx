"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
type Student = { id: string; name: string; last_name: string };
type Parent = { user_id: string; name: string; username: string };
export default function PortalAdmin() {
  const [students, setStudents] = useState<Student[]>([]),
    [parents, setParents] = useState<Parent[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState("");
  useEffect(() => {
    fetch("/api/parent-accounts")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setStudents(d.students);
        setParents(d.parents);
      })
      .catch((e) => setError(e.message));
  }, []);
  const input =
    "mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3";
  return (
    <main className="min-h-screen bg-[var(--club-background)] p-4 text-white">
      <div className="mx-auto max-w-xl space-y-5">
        <Link href="/" className="text-sm underline">
          ← Буцах
        </Link>
        <h1 className="text-xl font-bold">Эцэг эх ба мэдэгдэл</h1>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <form
          className="space-y-4 rounded-2xl border border-zinc-800 p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            setBusy(true);
            setError("");
            setNotice("");
            try {
              const r = await fetch("/api/parent-accounts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...Object.fromEntries(new FormData(form)),
                  studentIds: selected,
                }),
              });
              const d = await r.json();
              if (!r.ok) throw new Error(d.error);
              form.reset();
              setSelected([]);
              setNotice(
                "Эцэг эхийн аккаунт үүслээ. Нэгдсэн нэвтрэх хуудсаар орно.",
              );
              const list = await fetch("/api/parent-accounts");
              const data = await list.json();
              if (list.ok) setParents(data.parents);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Алдаа.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2 className="font-bold">Эцэг эхийн аккаунт үүсгэх</h2>
          <label className="block text-sm">
            Нэр
            <input name="name" required maxLength={100} className={input} />
          </label>
          <label className="block text-sm">
            Нэвтрэх нэр
            <input
              name="username"
              required
              minLength={3}
              maxLength={40}
              autoComplete="off"
              className={input}
            />
          </label>
          <label className="block text-sm">
            Нууц үг
            <input
              name="password"
              required
              type="password"
              minLength={10}
              maxLength={128}
              autoComplete="new-password"
              className={input}
            />
          </label>
          <fieldset>
            <legend className="text-sm font-semibold">
              Бүртгэлтэй хүүхэд холбох · заавал биш ({selected.length})
            </legend>
            <input
              aria-label="Хүүхэд хайх"
              placeholder="Хүүхдийн нэрээр хайх"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={input}
            />
            <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
              {students
                .filter((s) =>
                  (s.last_name + " " + s.name)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-3 rounded-xl p-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(s.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, s.id]
                            : selected.filter((id) => id !== s.id),
                        )
                      }
                    />
                    {s.last_name} {s.name}
                  </label>
                ))}
            </div>
          </fieldset>
          <button
            disabled={busy}
            className="w-full rounded-xl bg-white p-3 font-bold text-black disabled:opacity-40"
          >
            {busy ? "Хүлээнэ үү…" : "Аккаунт үүсгэх"}
          </button>
        </form>
        <section className="space-y-2">
          <h2 className="font-bold">
            Эцэг эхийн аккаунтууд ({parents.length})
          </h2>
          {parents.map((p) => (
            <div
              key={p.user_id}
              className="rounded-xl border border-zinc-800 p-3 text-sm"
            >
              {p.name} · {p.username}
            </div>
          ))}
        </section>
        <form
          className="space-y-3 rounded-2xl border border-zinc-800 p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            setBusy(true);
            setError("");
            setNotice("");
            try {
              const r = await fetch("/api/user-notifications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(Object.fromEntries(new FormData(form))),
              });
              const d = await r.json();
              if (!r.ok) throw new Error(d.error);
              form.reset();
              setNotice(`${d.count} аккаунтад мэдэгдэл илгээлээ.`);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Алдаа.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2 className="font-bold">Мэдэгдэл илгээх</h2>
          <label className="block text-sm">
            Хүлээн авагч
            <select name="audience" className={input}>
              <option value="parent">Бүх эцэг эх</option>
              <option value="teacher">Бүх багш</option>
            </select>
          </label>
          <label className="block text-sm">
            Гарчиг
            <input name="title" required maxLength={120} className={input} />
          </label>
          <label className="block text-sm">
            Мэдэгдэл
            <textarea
              name="message"
              required
              maxLength={2000}
              rows={4}
              className={input}
            />
          </label>
          <button
            disabled={busy}
            className="w-full rounded-xl bg-white p-3 font-bold text-black"
          >
            {busy ? "Илгээж байна…" : "Илгээх"}
          </button>
        </form>
      </div>
    </main>
  );
}
