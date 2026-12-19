"use client";
import Image from "next/image";
import {
  RefreshCw,
  Bell,
  Settings,
  Users,
  Calendar,
  CreditCard,
  UserRound,
  ChevronRight,
  Clock,
  MessageCircle,
} from "lucide-react";

import { billingToday } from "@/lib/billing";

import { useEffect, useState } from "react";
import TeacherControls from "./TeacherControls";
import AppearanceControl from "./AppearanceControl";
import ClubInstall from "./ClubInstall";
import ChildPortal from "./ChildPortal";
import UserInbox from "./UserInbox";
import AddMemberModal from "./AddMemberModal";
type Child = {
  id: string;
  name: string;
  last_name: string;
  phone: string;
  birth_date: string;
  blood_type: string;
  gender: string;
  weight: string;
  height: string;
  district: string;
  address_detail: string;
  avatarUrl: string;
};
type Att = {
  id: string;
  student_id: string;
  date: string;
  status: string;
  check_in_time: string;
  check_out_time: string | null;
  sessions: { title: string } | null;
};
type Data = {
  paymentInstructions: {
    bank: string;
    account: string;
    recipient: string;
    dueDay: number;
  };
  profile: { name: string; username: string };
  children: Child[];
  classes: {
    student_id: string;
    sessions: {
      id: string;
      title: string;
      coach: string;
      session_time_slots: {
        day_of_week: number;
        start_time: string;
        end_time: string;
      }[];
    } | null;
  }[];
  attendance: Att[];
  payments: {
    id: string;
    student_id: string;
    amount: number;
    start_date: string;
    expire_date: string;
    period_months: number;
  }[];
};
const labels: Record<string, string> = {
  last_name: "Овог",
  name: "Нэр",
  phone: "Утас",
  birth_date: "Төрсөн өдөр",
  gender: "Хүйс",
  blood_type: "Цусны бүлэг",
  weight: "Жин (кг)",
  height: "Өндөр (см)",
  district: "Дүүрэг",
  address_detail: "Хаяг",
};
export default function ParentDashboard() {
  const [tab, setTab] = useState("classes"),
    [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [editing, setEditing] = useState<Child | null>(null),
    [busy, setBusy] = useState(false),
    [adding, setAdding] = useState(false);
  const [refreshing, refresh] = useState(false);
  const [unread, setUnread] = useState(0);
  function navigate(next: string) {
    setTab(next);
    setNotice("");
    setError("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function load() {
    const r = await fetch("/api/parent-portal", { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    setData(d);
  }
  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const r = await fetch("/api/parent-portal", { cache: "no-store" });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        if (active) setData(d);
      } catch (e) {
        if (active)
          setError(e instanceof Error ? e.message : "Холболтын алдаа.");
      }
    }
    void poll();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <main className="family-home min-h-screen text-white">
      <div className="family-container space-y-5" data-view={tab}>
        <header className="family-header">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src="/aldar-club-logo.webp"
              alt=""
              width={44}
              height={44}
              unoptimized
            />
            <strong className="truncate text-sm font-extrabold">
              ALDAR BOXING CLUB
            </strong>
          </div>
          <div className="club-tools flex shrink-0">
            <button
              type="button"
              aria-label="Шинэчлэх"
              disabled={refreshing}
              aria-busy={refreshing}
              onClick={() => {
                refresh(true);
                setError("");
                load()
                  .catch(() => setError("Шинэчилж чадсангүй."))
                  .finally(() => refresh(false));
              }}
            >
              <RefreshCw size={18} />
            </button>
            <button
              type="button"
              aria-label="Мэдэгдэл"
              className="relative"
              onClick={() => navigate("notifications")}
            >
              <Bell size={18} />
              {unread > 0 && <span className="family-badge">{unread}</span>}
            </button>
            <button
              type="button"
              aria-label="Тохиргоо"
              onClick={() => navigate("settings")}
            >
              <Settings size={18} />
            </button>
          </div>
        </header>
        <div key={tab} className="family-heading">
          <h1>
            {
              {
                classes: "Анги",
                attendance: "Ирц",
                payments: "Төлбөр",
                children: "Мэдээлэл", chat: "Чат",
                notifications: "Мэдэгдэл",
                settings: "Тохиргоо",
              }[tab]
            }
          </h1>
        </div>
        <nav
          className="family-navigation"
          data-tab={tab}
          aria-label="Үндсэн цэс"
        >
          {(
            [
              ["classes", "Анги", Users],
              ["attendance", "Ирц", Calendar],
              ["payments", "Төлбөр", CreditCard],
              ["children", "Мэдээлэл", UserRound],
              ["chat", "Чат", MessageCircle],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => navigate(key)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <div className="family-inbox" hidden={tab !== "notifications"}>
          <UserInbox onUnreadChange={setUnread} />
        </div>
        <div key={"panel-"+tab} className="family-panel space-y-4">
        {tab === "chat" && <ChildPortal chatOnly />}
        {tab === "classes" && (
          <section className="class-directory">
            {data && (
              <button
                className="all-rosters"
                onClick={() => navigate("children")}
              >
                <Users size={18} />
                Миний хүүхдүүд <b>{data.children.length}</b>
                <ChevronRight size={18} />
              </button>
            )}
            {!data ? (
              <p>Уншиж байна…</p>
            ) : !data.classes.length ? (
              <p>Бүртгэлтэй анги алга.</p>
            ) : (
              data.classes.map((c) => (
                <article
                  key={c.student_id + c.sessions?.id}
                  className="class-lens"
                >
                  <h2 className="class-title flex items-center justify-between font-bold">
                    {c.sessions?.title}
                  </h2>
                  <p className="class-coach flex items-center gap-2">
                    <UserRound size={16} />
                    {data.children.find((s) => s.id === c.student_id)?.name} ·
                    Багш {c.sessions?.coach || "Томилоогүй"}
                  </p>
                  {c.sessions?.session_time_slots.map((t) => (
                    <p
                      key={t.day_of_week}
                      className="class-times flex items-center gap-2"
                    >
                      <Clock size={15} />
                      {
                        ["", "Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"][
                          t.day_of_week
                        ]
                      }{" "}
                      · {t.start_time.slice(0, 5)}–{t.end_time.slice(0, 5)}
                    </p>
                  ))}
                </article>
              ))
            )}
          </section>
        )}
        {tab === "attendance" && (
          <section className="space-y-3">
            {data?.attendance.map((a) => (
              <article
                key={a.id}
                className="rounded-2xl border border-zinc-500/25 p-4"
              >
                <strong>
                  {data.children.find((c) => c.id === a.student_id)?.name} ·{" "}
                  {a.date}
                </strong>
                <p className="mt-2 text-sm">
                  {a.sessions?.title} ·{" "}
                  {a.status === "present"
                    ? "Ирсэн " +
                      a.check_in_time +
                      " · Явсан " +
                      (a.check_out_time || "Бүртгээгүй")
                    : a.status === "sick"
                      ? "Өвчтэй"
                      : "Тасалсан"}
                </p>
              </article>
            ))}
            {data && !data.attendance.length && <p>Ирц бүртгэгдээгүй.</p>}
          </section>
        )}
        {tab === "payments" && (
          <section className="space-y-3">
            <details className="settings-tile">
              <summary>
                <span className="settings-tile-icon">
                  <CreditCard size={20} />
                </span>
                <strong>Төлбөр хийх</strong>
                <span className="settings-tile-description">
                  Банкны шилжүүлгээр төлөх
                </span>
              </summary>
              <div className="space-y-3 p-4 text-sm">
                {!data ? (
                  <p>Уншиж байна…</p>
                ) : data.paymentInstructions.account ? (
                  <>
                    <p>
                      Банк · <strong>{data.paymentInstructions.bank}</strong>
                    </p>
                    <p>
                      Данс / IBAN ·{" "}
                      <strong className="break-all">
                        {data.paymentInstructions.account}
                      </strong>
                    </p>
                    <p>Хүлээн авагч · {data.paymentInstructions.recipient}</p>
                    <button
                      className="rounded-xl border border-zinc-500/30 px-4 py-2"
                      onClick={() => {
                        if (!navigator.clipboard) {
                          setError("Дансны дугаарыг сонгож хуулна уу.");
                          return;
                        }
                        navigator.clipboard
                          .writeText(data.paymentInstructions.account)
                          .then(() => setNotice("Дансны дугаар хууллаа."))
                          .catch(() => setError("Хуулж чадсангүй."));
                      }}
                    >
                      Данс хуулах
                    </button>
                    <p>
                      Гүйлгээний утгад хүүхдийн овог, нэр, төлж буй сараа бичнэ
                      үү.
                    </p>
                    <p>
                      Сар бүрийн {data.paymentInstructions.dueDay}-нд төлнө.
                      Шилжүүлэг хийсний дараа админ төлбөрийг баталгаажуулна.
                    </p>
                  </>
                ) : (
                  <p>Төлбөрийн дансны мэдээллийг клубээс авна уу.</p>
                )}
              </div>
            </details>
            <h2 className="pt-2 text-sm font-semibold">Төлбөрийн түүх</h2>
            {data?.payments.map((p) => (
              <article
                key={p.id}
                className="rounded-2xl border border-zinc-500/25 p-4"
              >
                <strong>
                  {data.children.find((c) => c.id === p.student_id)?.name} ·{" "}
                  {Number(p.amount).toLocaleString()}₮
                </strong>
                <p className="mt-2 text-sm">
                  {p.period_months} сар · {p.start_date} — {p.expire_date}
                </p>
                <p className="mt-1 text-xs">
                  {p.start_date > billingToday()
                    ? "Удахгүй эхэлнэ"
                    : p.expire_date >= billingToday()
                      ? "Хүчинтэй"
                      : "Дууссан"}
                </p>
              </article>
            ))}
            {data && !data.payments.length && <p>Төлбөр бүртгэгдээгүй.</p>}
          </section>
        )}
        {tab === "children" &&
          (!data ? (
            <p role="status">Уншиж байна…</p>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setAdding(!adding);
                  setError("");
                  setNotice("");
                }}
                className="w-full rounded-xl bg-red-600 p-3 font-bold text-white"
              >
                {adding ? "Буцах" : "+ Хүүхэд бүртгүүлэх"}
              </button>
              {adding && (
                <AddMemberModal
                  publicRegistration
                  parentRegistration
                  onMemberAdded={() => {
                    setAdding(false);
                    setNotice(
                      "Хүүхэд амжилттай бүртгэгдэж, таны аккаунттай холбогдлоо.",
                    );
                    load().catch(() =>
                      setError(
                        "Жагсаалтыг шинэчлэхийн тулд хуудсыг дахин нээнэ үү.",
                      ),
                    );
                  }}
                />
              )}
              {!data.children.length && (
                <p className="py-8 text-center text-zinc-400">
                  Хүүхэд бүртгээгүй байна. «Хүүхэд бүртгүүлэх» товчоор нэмнэ үү.
                </p>
              )}
              {data.children.map((child) => (
                <article
                  key={child.id}
                  className="rounded-2xl border border-zinc-800 bg-[var(--club-panel)] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {child.avatarUrl && (
                        <img
                          src={child.avatarUrl}
                          alt=""
                          className="size-16 rounded-xl object-cover"
                        />
                      )}
                      <h2 className="font-bold break-words">
                        {child.last_name} {child.name}
                      </h2>
                    </div>
                    <button
                      className="text-sm underline"
                      onClick={() => {
                        setEditing({ ...child });
                        setNotice("");
                      }}
                    >
                      Засах
                    </button>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    {Object.entries(labels)
                      .filter(([k]) => !["name", "last_name"].includes(k))
                      .map(([key, label]) => (
                        <div key={key}>
                          <dt className="text-xs text-zinc-400">{label}</dt>
                          <dd className="break-words">
                            {key === "gender"
                              ? { male: "Эрэгтэй", female: "Эмэгтэй" }[
                                  child.gender
                                ] ||
                                child.gender ||
                                "—"
                              : key === "blood_type" &&
                                  child.blood_type === "unknown"
                                ? "Мэдэхгүй"
                                : child[key as keyof Child] || "—"}
                          </dd>
                        </div>
                      ))}
                  </dl>
                  <h3 className="mt-5 text-sm font-bold">Төлбөрийн түүх</h3>
                  <div className="mt-2 max-h-60 space-y-2 overflow-auto">
                    {data.payments
                      ?.filter((p) => p.student_id === child.id)
                      .map((p) => (
                        <div
                          key={p.id}
                          className="rounded-xl border border-zinc-500/20 p-3 text-sm"
                        >
                          <strong>
                            {Number(p.amount).toLocaleString()}₮ ·{" "}
                            {p.period_months} сар
                          </strong>
                          <p className="mt-1 text-xs">
                            {p.start_date} — {p.expire_date} ·{" "}
                            {p.start_date > billingToday()
                              ? "Удахгүй эхэлнэ"
                              : p.expire_date >= billingToday()
                                ? "Хүчинтэй"
                                : "Дууссан"}
                          </p>
                        </div>
                      ))}
                    {!data.payments?.some((p) => p.student_id === child.id) && (
                      <p className="text-sm opacity-70">
                        Төлбөр бүртгэгдээгүй.
                      </p>
                    )}
                  </div>
                  <h3 className="mt-5 border-t border-zinc-800 pt-4 text-sm font-bold">
                    Ирсэн / явсан түүх
                  </h3>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {data.attendance
                      .filter((a) => a.student_id === child.id)
                      .map((a) => (
                        <div
                          key={a.id}
                          className="rounded-xl bg-[var(--club-raised)] p-3 text-xs"
                        >
                          <p className="font-semibold">
                            {a.date} · {a.sessions?.title}
                          </p>
                          <p className="mt-1">
                            {a.status === "present"
                              ? `Ирсэн ${a.check_in_time} · Явсан ${a.check_out_time || "Бүртгээгүй"}`
                              : a.status === "sick"
                                ? "Өвчтэй"
                                : "Тасалсан"}
                          </p>
                        </div>
                      ))}
                    {!data.attendance.some(
                      (a) => a.student_id === child.id,
                    ) && (
                      <p className="text-sm text-zinc-400">
                        Ирцийн бүртгэл алга.
                      </p>
                    )}
                  </div>
                </article>
              ))}
              {editing && (
                <form
                  className="space-y-3 rounded-2xl border border-zinc-500 p-4"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    setBusy(true);
                    setError("");
                    try {
                      const r = await fetch("/api/parent-portal", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(editing),
                      });
                      const d = await r.json();
                      if (!r.ok) throw new Error(d.error);
                      await load();
                      setEditing(null);
                      setNotice("Хүүхдийн мэдээлэл хадгалагдлаа.");
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "Алдаа.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <h2 className="font-bold">Хүүхдийн мэдээлэл засах</h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {Object.entries(labels).map(([key, label]) => (
                      <label key={key} className="text-sm">
                        {label}
                        <input
                          required={["name", "phone"].includes(key)}
                          type={key === "birth_date" ? "date" : "text"}
                          maxLength={250}
                          value={editing[key as keyof Child] || ""}
                          onChange={(e) =>
                            setEditing({ ...editing, [key]: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-3">
                    <button
                      disabled={busy}
                      className="flex-1 rounded-xl bg-white p-3 font-bold text-black"
                    >
                      {busy ? "Хадгалж байна…" : "Хадгалах"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditing(null)}
                    >
                      Болих
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        {tab === "settings" && (
          <div className="settings-actions">
            <AppearanceControl />
            <ClubInstall />
            <TeacherControls action="logout" />
          </div>
        )}
        {tab === "settings" && data && (
          <form
            className="space-y-4 rounded-2xl border border-zinc-800 p-5"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const body = Object.fromEntries(new FormData(form));
              setBusy(true);
              setError("");
              try {
                const r = await fetch("/api/account-settings", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(body),
                });
                const d = await r.json();
                if (!r.ok) throw new Error(d.error);
                form.reset();
                await load();
                setNotice("Тохиргоо хадгалагдлаа.");
              } catch (e) {
                setError(e instanceof Error ? e.message : "Алдаа.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <p className="text-sm text-zinc-400">
              Нэвтрэх нэр: {data.profile.username}
            </p>
            <label className="block text-sm">
              Таны нэр
              <input
                name="name"
                required
                maxLength={100}
                defaultValue={data.profile.name}
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3"
              />
            </label>
            <label className="block text-sm">
              Одоогийн нууц үг
              <input
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                maxLength={128}
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3"
              />
            </label>
            <label className="block text-sm">
              Шинэ нууц үг
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3"
              />
            </label>
            <button
              disabled={busy}
              className="w-full rounded-xl bg-white p-3 font-bold text-black"
            >
              {busy ? "Хадгалж байна…" : "Хадгалах"}
            </button>
            <button
              type="button"
              className="w-full rounded-xl border border-zinc-700 p-3 text-sm"
              onClick={async () => {
                if (typeof Notification === "undefined") {
                  setNotice("Энэ хөтөч системийн мэдэгдэл дэмжихгүй.");
                  return;
                }
                const permission = await Notification.requestPermission();
                localStorage.setItem(
                  "aldar-browser-notifications",
                  String(permission === "granted"),
                );
                setNotice(
                  permission === "granted"
                    ? "Сайт нээлттэй үед мэдэгдэл харуулна."
                    : "Мэдэгдлийг сайтын цэснээс харна.",
                );
              }}
            >
              Хөтчийн мэдэгдэл зөвшөөрөх
            </button>
            <p className="text-xs text-zinc-400">
              Мэдэгдэл сайт нээлттэй үед шинэчлэгдэнэ. SMS илгээхгүй.
            </p>
          </form>
        )}
        </div>
      </div>
    </main>
  );
}
