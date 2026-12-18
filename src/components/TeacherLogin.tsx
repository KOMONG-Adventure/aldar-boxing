"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import ClubInstall from "./ClubInstall";

export default function TeacherLogin({ invite }: { invite: string }) {
  const [submitted, done] = useState(false);
  const [requesting, toggle] = useState(false);
  const signup = invite || requesting;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (invite) return;
    fetch("/api/teacher")
      .then((r) => r.json())
      .then((data) => {
        if (data.teacher) window.location.replace("/");
      })
      .catch(() => setError("Сервертэй холбогдож чадсангүй."));
  }, [invite]);
  return (
    <main className="min-h-screen bg-[var(--club-background)] text-white grid place-items-center p-4">
      <form
        className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[var(--club-panel)] p-6 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          const fields = Object.fromEntries(new FormData(event.currentTarget));
          try {
            const response = await fetch("/api/teacher", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...fields,
                invite,
                action: invite ? "setup" : requesting ? "request" : "login",
              }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            if (signup) {
              done(true);
              setError(
                "Хүсэлт илгээгдлээ. Супер админ зөвшөөрсний дараа нэвтэрнэ үү.",
              );
              return;
            }
            window.location.replace("/");
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Нэвтрэхэд алдаа гарлаа.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="flex items-center gap-3">
          <Image
            src="/aldar-club-logo.webp"
            width={52}
            height={52}
            alt=""
            unoptimized
          />
          <p className="text-sm font-bold tracking-wide">ALDAR BOXING CLUB</p>
        </div>
        <h1 className="font-bold text-2xl tracking-tight">
          {invite
            ? "Багшийн эрх үүсгэх"
            : requesting
              ? "Эрхийн хүсэлт"
              : "Нэвтрэх"}
        </h1>
        {signup && (
          <label className="block text-sm">
            Овог нэр
            <input
              name="name"
              required
              maxLength={100}
              autoComplete="name"
              className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3"
            />
          </label>
        )}
        <label className="block text-sm">
          {requesting ? "Утасны дугаар · Нэвтрэх нэр" : "Нэвтрэх нэр"}
          <input
            name="username"
            required
            pattern="[a-zA-Z0-9._\-]{3,40}"
            autoComplete="username"
            className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3"
          />
        </label>
        {signup && (
          <p className="text-xs text-zinc-400">
            {requesting ? (
              <select
                name="role"
                aria-label="Эрх"
                className="w-full rounded-xl bg-[var(--club-raised)] p-3 text-sm"
              >
                <option value="child">Хүүхэд</option>
                <option value="parent">Эцэг эх</option>
              </select>
            ) : (
              "3–40 латин үсэг, тоо ашиглана."
            )}
          </p>
        )}
        {requesting && (
          <fieldset
            disabled={busy || submitted}
            className="grid grid-cols-2 gap-3"
          >
            <legend className="mb-3 font-semibold">Хүүхдийн мэдээлэл</legend>
            {[
              ["last_name", "Хүүхдийн овог", "text"],
              ["child_name", "Хүүхдийн нэр", "text"],
              ["birth_date", "Төрсөн өдөр", "date"],
              ["register_number", "Регистр", "text"],
              ["weight", "Жин · кг", "number"],
              ["height", "Өндөр · см", "number"],
              ["district", "Дүүрэг / аймаг", "text"],
              ["address_detail", "Гэрийн хаяг", "text"],
              ["guardian_name", "Асран хамгаалагчийн нэр", "text"],
              ["guardian_phone", "Асран хамгаалагчийн утас", "tel"],
              ["relation", "Хамаарал · Аав, ээж", "text"],
            ].map(([name, label, type]) => (
              <label key={name} className="min-w-0 text-xs">
                {label}
                <input
                  className="mt-1 w-full min-w-0 rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3"
                  name={name}
                  type={type}
                  required
                  maxLength={180}
                  min={type === "number" ? "1" : undefined}
                  max={type === "number" ? "300" : undefined}
                  step={type === "number" ? "0.1" : undefined}
                  pattern={type === "tel" ? "[0-9]{8}" : undefined}
                />
              </label>
            ))}
            <label className="text-xs">
              Хүйс
              <select
                required
                name="gender"
                defaultValue=""
                className="mt-1 w-full rounded-xl bg-[var(--club-raised)] p-3"
              >
                <option value="" disabled>
                  Сонгох
                </option>
                <option value="male">Эрэгтэй</option>
                <option value="female">Эмэгтэй</option>
              </select>
            </label>
            <label className="text-xs">
              Цусны бүлэг
              <select
                required
                name="blood_type"
                defaultValue=""
                className="mt-1 w-full rounded-xl bg-[var(--club-raised)] p-3"
              >
                <option value="" disabled>
                  Сонгох
                </option>
                {["O", "A", "B", "AB"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
                <option value="unknown">Мэдэхгүй</option>
              </select>
            </label>
            <p className="col-span-2 text-xs opacity-70">
              Мэдээллийг админ шалгаж зөвшөөрсний дараа хүүхдийн бүртгэл,
              нэвтрэх эрх идэвхжинэ.
            </p>
          </fieldset>
        )}
        <label className="block text-sm">
          Нууц үг
          <input
            name="password"
            type="password"
            required
            minLength={signup ? 10 : undefined}
            maxLength={128}
            autoComplete={signup ? "new-password" : "current-password"}
            className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3"
          />
        </label>
        {signup && (
          <p className="text-xs text-zinc-400">
            Нууц үг хамгийн багадаа 10 тэмдэгт байна.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className={
              submitted ? "text-sm text-emerald-500" : "text-sm text-red-400"
            }
          >
            {error}
          </p>
        )}
        <button
          disabled={busy || submitted}
          className="w-full rounded-xl bg-red-600 p-3 font-bold disabled:opacity-50"
        >
          {submitted
            ? "Илгээгдсэн"
            : busy
              ? "Түр хүлээнэ үү…"
              : signup
                ? "Хүсэлт илгээх"
                : "Нэвтрэх"}
        </button>
        {!signup && (
          <button
            type="button"
            className="w-full py-2 text-sm"
            onClick={() => {
              toggle(true);
              setError("");
            }}
          >
            Эрх авах хүсэлт гаргах
          </button>
        )}
        {signup && (
          <a className="block text-center text-sm text-zinc-400" href="/bagsh">
            Нэвтрэх рүү буцах
          </a>
        )}
        {!invite && <ClubInstall />}
      </form>
    </main>
  );
}
