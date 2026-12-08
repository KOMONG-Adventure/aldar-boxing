"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
type Student = { id: string; name: string; last_name: string };
type Account = {
  user_id: string;
  name: string;
  username: string;
  role: "super_admin" | "teacher" | "parent";
  enabled: boolean;
};
type StudentLink = { parent_id: string; student_id: string };
export default function PortalAdmin() {
  const [students, setStudents] = useState<Student[]>([]),
    [accounts, setAccounts] = useState<Account[]>([]),
    [links, setLinks] = useState<StudentLink[]>([]),
    [currentUserId, setCurrentUserId] = useState(""),
    [deletingId, setDeletingId] = useState(""),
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
        setAccounts(d.accounts);
        setLinks(d.links);
        setCurrentUserId(d.currentUserId);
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
        <h1 className="text-xl font-bold">Бүртгэлтэй хүмүүс</h1>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {(["super_admin", "teacher", "parent"] as const).map((role) => (
          <section key={role} className="space-y-2">
            <h2 className="font-bold">
              {role === "super_admin"
                ? "Супер админ"
                : role === "teacher"
                  ? "Багш"
                  : "Эцэг эх"}{" "}
              ({accounts.filter((a) => a.role === role).length})
            </h2>
            {accounts
              .filter((a) => a.role === role)
              .map((account) => (
                <article
                  key={account.user_id}
                  className="rounded-2xl border border-zinc-800 bg-[var(--club-panel)] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">{account.name}</h3>
                    {account.user_id === currentUserId ? (
                      <span className="text-xs text-zinc-400">Та</span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || !!deletingId}
                        aria-label={account.name + " аккаунт устгах"}
                        className="shrink-0 rounded-lg border border-red-500/30 px-3 py-2 text-xs text-red-400 disabled:opacity-40"
                        onClick={async () => {
                          if (
                            !confirm(
                              `"${account.name}" (${account.username}) аккаунтыг бүрмөсөн устгах уу? Нэвтрэх эрх болон аккаунтын холбоос устна. Сурагчдын бүртгэл хадгалагдана.`,
                            )
                          )
                            return;
                          setDeletingId(account.user_id);
                          setError("");
                          setNotice("");
                          try {
                            const response = await fetch(
                              "/api/parent-accounts?id=" +
                                encodeURIComponent(account.user_id),
                              {
                                method: "DELETE",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  confirmation: account.username,
                                }),
                              },
                            );
                            const result = await response.json();
                            if (!response.ok) {
                              if (result.disabled)
                                setAccounts((previous) =>
                                  previous.map((a) =>
                                    a.user_id === account.user_id
                                      ? { ...a, enabled: false }
                                      : a,
                                  ),
                                );
                              throw new Error(
                                result.error || "Устгаж чадсангүй.",
                              );
                            }
                            setAccounts((previous) =>
                              previous.filter(
                                (a) => a.user_id !== account.user_id,
                              ),
                            );
                            setLinks((previous) =>
                              previous.filter(
                                (l) => l.parent_id !== account.user_id,
                              ),
                            );
                            setNotice("Аккаунт устгагдлаа.");
                          } catch (e) {
                            setError(
                              e instanceof Error
                                ? e.message
                                : "Холболтын алдаа.",
                            );
                          } finally {
                            setDeletingId("");
                          }
                        }}
                      >
                        {deletingId === account.user_id
                          ? "Устгаж байна…"
                          : "Устгах"}
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Нэвтрэх нэр: {account.username}
                    {!account.enabled && " · Идэвхгүй"}
                  </p>
                  {role === "parent" && (
                    <div className="mt-3 space-y-1 border-t border-zinc-800 pt-3 text-sm">
                      <p className="text-xs text-zinc-400">Хүүхдүүд</p>
                      {students
                        .filter((student) =>
                          links.some(
                            (link) =>
                              link.parent_id === account.user_id &&
                              link.student_id === student.id,
                          ),
                        )
                        .map((child) => (
                          <p key={child.id}>
                            {child.last_name} {child.name}
                          </p>
                        ))}
                      {!links.some(
                        (link) => link.parent_id === account.user_id,
                      ) && (
                        <p className="text-zinc-400">
                          Хүүхэд бүртгээгүй байна.
                        </p>
                      )}
                    </div>
                  )}
                </article>
              ))}
            {!accounts.some((a) => a.role === role) && (
              <p className="text-sm text-zinc-400">Одоогоор бүртгэл алга.</p>
            )}
          </section>
        ))}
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
              if (list.ok) {
                setAccounts(data.accounts);
                setLinks(data.links);
                setStudents(data.students);
              }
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
