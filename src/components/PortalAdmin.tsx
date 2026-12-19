"use client";
import { useEffect, useState } from "react";
type Student = { id: string; name: string; last_name: string };
type Account = {
  user_id: string;
  name: string;
  username: string;
  role: "super_admin" | "teacher" | "parent" | "child";
  pending: boolean;
  request_data: Record<string, string> | null;
  child_id: string | null;
  enabled: boolean;
};
type StudentLink = { parent_id: string; student_id: string };
export default function PortalAdmin({
  mode = "people",
}: {
  mode?: "people" | "accounts" | "send" | "child" | "parent" | "requests";
}) {
  const [accountRole, setAccountRole] = useState(
    mode === "child" ? "child" : "parent",
  );
  const [classes, setClasses] = useState<
    { id: string; title: string; coach: string; teacher_id: string | null }[]
  >([]);
  const [revision, reload] = useState(0);
  async function update(body: Record<string, string>) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const r = await fetch("/api/parent-accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw Error((await r.json()).error);
      reload((v) => v + 1);
      setNotice("Хадгаллаа.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Алдаа.");
    } finally {
      setBusy(false);
    }
  }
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
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (mode === "send") return;
    fetch("/api/parent-accounts")
      .then(async (r) => {
        const d = await r.json();
        if (r.status === 401) { window.location.replace("/bagsh"); return; }
        if (!r.ok) throw new Error(d.error);
        setStudents(d.students);
        setClasses(d.classes);
        setAccounts(d.accounts);
        setLinks(d.links);
        setCurrentUserId(d.currentUserId);setLoaded(true);
      })
      .catch((e) => setError(e.message));
  }, [revision, mode]);
  if (!loaded && mode !== "send") return <p role="status" className="p-3 text-sm">{error || "Уншиж байна…"}</p>;
  const input =
    "mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3";
  return (
    <div className="people-panel space-y-5">
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {mode === "people" &&
        (["super_admin", "teacher", "parent", "child"] as const).map((role) => (
          <section key={role} className="space-y-2">
            <h2 className="font-bold">
              {role === "super_admin"
                ? "Супер админ"
                : role === "teacher"
                  ? "Багш"
                  : role === "child"
                    ? "Хүүхэд"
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
                    <h3 className="font-semibold">
                      {account.name}
                      {account.pending ? " · Хүлээгдэж буй" : ""}
                    </h3>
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
      {["accounts", "child", "parent", "requests"].includes(mode) && (
        <>
          {(mode === "accounts" || mode === "requests") && (
            <section className="space-y-3">
              <button
                type="button"
                className="float-right text-xs underline"
                onClick={() => reload((v) => v + 1)}
              >
                Шинэчлэх
              </button>
              <h3 className="font-bold">
                Эрхийн хүсэлт · {accounts.filter((a) => a.pending).length}
              </h3>
              {accounts
                .filter((a) => a.pending)
                .map((a) => (
                  <form
                    key={a.user_id}
                    className="space-y-2 rounded-xl border border-zinc-700 p-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void update({
                        id: a.user_id,
                        action: "approve",
                        studentId: String(
                          new FormData(e.currentTarget).get("student") || "",
                        ),
                      });
                    }}
                  >
                    <strong>{a.name}</strong>
                    <p>
                      {a.username} ·{" "}
                      {
                        {
                          teacher: "Багш",
                          child: "Хүүхэд",
                          parent: "Эцэг эх",
                          super_admin: "Админ",
                        }[a.role]
                      }
                    </p>
                    {a.role === "parent" && (
                      <p>
                        Холбосон хүүхэд ·{" "}
                        {students
                          .filter((s) =>
                            links.some(
                              (l) =>
                                l.parent_id === a.user_id &&
                                l.student_id === s.id,
                            ),
                          )
                          .map((s) => s.last_name + " " + s.name)
                          .join(", ") || "Байхгүй"}
                      </p>
                    )}
                    {a.request_data && (
                      <dl className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-500/10 p-3 text-xs">
                        {Object.entries({
                          last_name: "Хүүхдийн овог",
                          child_name: "Хүүхдийн нэр",
                          birth_date: "Төрсөн өдөр",
                          register_number: "Регистр",
                          gender: "Хүйс",
                          blood_type: "Цусны бүлэг",
                          weight: "Жин",
                          height: "Өндөр",
                          district: "Дүүрэг",
                          address_detail: "Хаяг",
                          guardian_name: "Асран хамгаалагч",
                          guardian_phone: "Утас",
                          relation: "Хамаарал",
                        }).map(([k, label]) => (
                          <div key={k}>
                            <dt className="opacity-60">{label}</dt>
                            <dd className="break-words">
                              {k==="gender"?({male:"Эрэгтэй",female:"Эмэгтэй"}[a.request_data?.[k]||""]||a.request_data?.[k]):k==="blood_type"&&a.request_data?.[k]==="unknown"?"Мэдэхгүй":a.request_data?.[k]}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {(a.role === "child" || a.request_data) && (
                      <select
                        className={input}
                        name="student"
                        required={!a.request_data}
                        defaultValue=""
                      >
                        <option value="">
                          {a.request_data
                            ? "Шинэ сурагч үүсгэх"
                            : "Сурагчтай холбох"}
                        </option>
                        {students
                          .filter(
                            (s) => !accounts.some((x) => x.child_id === s.id),
                          )
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.last_name} {s.name}
                            </option>
                          ))}
                      </select>
                    )}
                    <div className="flex gap-4">
                      <button
                        disabled={busy}
                        className="rounded-xl bg-emerald-700 px-3 py-2 text-white"
                      >
                        Зөвшөөрөх
                      </button>
                      <button
                        disabled={busy}
                        type="button"
                        onClick={() => {
                          if (confirm("Хүсэлтийг татгалзах уу?"))
                            void update({ id: a.user_id, action: "reject" });
                        }}
                      >
                        Татгалзах
                      </button>
                    </div>
                  </form>
                ))}
              <details>
                <summary className="cursor-pointer py-2 font-bold">
                  Ангийн чат · Багш холбох
                </summary>
                {classes.map((c) => (
                  <label key={c.id} className="mt-3 block">
                    {c.title} · {c.coach}
                    <select
                      disabled={busy}
                      className={input}
                      value={c.teacher_id || ""}
                      onChange={(e) =>
                        void update({
                          action: "assign",
                          id: c.id,
                          teacherId: e.target.value,
                        })
                      }
                    >
                      <option value="">Багш сонгох</option>
                      {accounts
                        .filter((a) => a.role === "teacher" && a.enabled)
                        .map((a) => (
                          <option key={a.user_id} value={a.user_id}>
                            {a.name} · {a.username}
                          </option>
                        ))}
                    </select>
                  </label>
                ))}
              </details>
            </section>
          )}
          {mode !== "requests" && (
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
                      role: accountRole,
                    }),
                  });
                  const d = await r.json();
                  if (!r.ok) throw new Error(d.error);
                  form.reset();
                  setSelected([]);
                  setNotice(
                    "Хүсэлт илгээгдлээ. Тохиргооны «Эрхийн хүсэлт» хэсгээс зөвшөөрнө үү.",
                  );
                  const list = await fetch("/api/parent-accounts");
                  const data = await list.json();
                  if (list.ok) {
                    setLinks(data.links);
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
              <h2 className="font-bold">
                {accountRole === "child" ? "Хүүхдийн" : "Эцэг эхийн"} аккаунт
                үүсгэх
              </h2>
              {mode === "accounts" && (
                <label className="block">
                  Аккаунтын төрөл
                  <select
                    aria-label="Аккаунтын төрөл"
                    className={input}
                    value={accountRole}
                    onChange={(e) => {
                      setAccountRole(e.target.value);
                      setSelected([]);
                    }}
                  >
                    <option value="parent">Эцэг эх</option>
                    <option value="child">Хүүхэд</option>
                  </select>
                </label>
              )}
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
                  {accountRole === "child"
                    ? "Сурагч сонгох · заавал"
                    : "Бүртгэлтэй хүүхэд холбох · заавал биш"}{" "}
                  ({selected.length})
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
                    .filter(
                      (s) =>
                        accountRole !== "child" ||
                        !accounts.some((a) => a.child_id === s.id),
                    )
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
                                ? accountRole === "child"
                                  ? [s.id]
                                  : [...selected, s.id]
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
                disabled={
                  busy || (accountRole === "child" && selected.length !== 1)
                }
                className="w-full rounded-xl bg-white p-3 font-bold text-black disabled:opacity-40"
              >
                {busy ? "Хүлээнэ үү…" : "Аккаунт үүсгэх"}
              </button>
            </form>
          )}
        </>
      )}
      {mode === "send" && (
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
                body: new FormData(form),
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
          <label className="block">
            Зураг · 3 МБ хүртэл
            <input
              className={input}
              type="file"
              name="image"
              accept="image/png,image/jpeg,image/webp"
            />
          </label>
          <label className="block text-sm">
            Хүлээн авагч
            <select name="audience" className={input}>
              <option value="child">Бүх хүүхэд</option>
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
      )}
    </div>
  );
}
