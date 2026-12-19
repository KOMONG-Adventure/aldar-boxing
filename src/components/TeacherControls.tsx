"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { LogOut, UserPlus, X, Copy, LoaderCircle } from "lucide-react";

export default function TeacherControls({ action, compact = false }: { action: "invite" | "logout"; compact?: boolean }) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const createTeacher = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/teacher", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", name, username, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Бүртгэл үүсгэж чадсангүй.");
      setSuccess(`${data.username} — хүсэлт илгээгдлээ. Тохиргооноос зөвшөөрнө үү.`);
      setName(""); setUsername(""); setPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Холболтын алдаа.");
    } finally { setBusy(false); }
  };
  const run = async () => {
    setBusy(true);
    try {
      const subscription = action === "logout" && "serviceWorker" in navigator
        ? await navigator.serviceWorker.getRegistration().then(worker => worker?.pushManager?.getSubscription()).catch(() => null)
        : null;
      const response = await fetch("/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, pushEndpoint: subscription?.endpoint }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Үйлдэл амжилтгүй.");
      if (action === "logout") {
        await subscription?.unsubscribe().catch(() => false);
        window.location.replace("/bagsh");
      }
      else {
        setLink(window.location.origin + data.path);
        setCopied(false);
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "Холболтын алдаа.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {action === "invite" ? <button
        type="button"
        disabled={busy}
        onClick={() => { setOpen(true); setError(""); setSuccess(""); }}
        aria-label="Багш нэмэх"
        title="Багш нэмэх"
        className={compact ? "p-2 text-zinc-400 hover:text-white disabled:opacity-50" : "w-full flex items-center gap-2 rounded-2xl border border-zinc-700 px-3 py-3 text-sm font-semibold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"}
      >
        <UserPlus size={18} />
        {!compact && "Багш нэмэх"}
      </button> :
      <button
        type="button"
        disabled={busy}
        onClick={run}
        aria-label="Гарах"
        title="Гарах"
        className="p-2 text-zinc-400 hover:text-white disabled:opacity-50"
      >
        <LogOut size={18} /> Гарах
      </button>}
      {open && createPortal(
        <div className="fixed inset-0 z-[60] bg-black/80 p-4 grid place-items-center text-white">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Багш нэмэх"
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Багш нэмэх</h2>
              <button disabled={busy} aria-label="Хаах" onClick={() => { setOpen(false); setLink(""); setPassword(""); }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={createTeacher} className="space-y-3">
              <label className="block text-sm">Багшийн нэр
                <input autoFocus required maxLength={100} value={name} onChange={e => setName(e.target.value)} disabled={busy} className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3" />
              </label>
              <label className="block text-sm">Нэвтрэх нэр
                <input required minLength={3} maxLength={40} pattern="[a-zA-Z0-9._\u002d]{3,40}" title="3–40 латин үсэг, тоо, цэг, доогуур зураас" autoComplete="off" autoCapitalize="none" value={username} onChange={e => setUsername(e.target.value)} disabled={busy} className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3" />
              </label>
              <label className="block text-sm">Нууц үг
                <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3" />
                <span className="text-xs text-zinc-400">10-аас доошгүй тэмдэгт</span>
              </label>
              {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
              {success && <p role="status" className="text-sm text-emerald-400">{success}</p>}
              <button disabled={busy} className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 p-3 font-semibold disabled:opacity-50">
                {busy ? <LoaderCircle size={18} className="animate-spin" /> : <UserPlus size={18} />}
                {busy ? "Түр хүлээнэ үү…" : "Аккаунт үүсгэх"}
              </button>
            </form>
            <button type="button" disabled={busy} onClick={run} className="w-full rounded-xl border border-zinc-700 p-3 text-sm disabled:opacity-50">Эсвэл урилгын холбоос үүсгэх</button>
            {link && <>
            <p className="text-sm text-zinc-400">
              Багш энэ холбоосоор өөрийн нэвтрэх нэр, нууц үгийг үүсгэнэ. Урилга
              48 цагийн дотор нэг удаа ашиглагдана.
            </p>
            <input
              aria-label="Урилгын холбоос"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
              className="w-full min-w-0 rounded-xl bg-zinc-950 p-3 text-sm"
            />
            <button
              className="w-full flex justify-center items-center gap-2 rounded-xl bg-red-600 p-3"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                } catch {
                  alert("Холбоосыг сонгон хуулна уу.");
                }
              }}
            >
              <Copy size={16} />
              {copied ? "Хууллаа" : "Холбоос хуулах"}
            </button>
            <a href={link} target="_blank" rel="noopener noreferrer" className="block rounded-xl border border-zinc-700 p-3 text-center text-sm hover:bg-zinc-800">
              Бүртгэлийн хуудас нээх
            </a>
            </>}
          </div>
        </div>
      , document.body)}
    </>
  );
}
