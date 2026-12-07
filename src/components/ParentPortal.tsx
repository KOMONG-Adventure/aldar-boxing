"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Plus, UserRound, ArrowLeft } from "lucide-react";
import AddMemberModal from "./AddMemberModal";

type Parent = { name: string; phone: string };
type Child = { id: string; last_name: string; name: string; birth_date: string; level: string };
export default function ParentPortal() {
  const [parent, setParent] = useState<Parent | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [ready, setReady] = useState(false);
  const [signup, setSignup] = useState(false);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function load() {
    const response = await fetch("/api/parents", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Мэдээлэл татаж чадсангүй.");
    setParent(data.parent); setChildren(data.children);
  }
  useEffect(() => {
    let active = true;
    fetch("/api/parents", { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Мэдээлэл татаж чадсангүй.");
      if (active) { setParent(data.parent); setChildren(data.children); }
    }).catch(e => { if (active) setError(e instanceof Error ? e.message : "Холболтын алдаа."); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  return <main className="min-h-screen bg-[var(--club-background)] px-4 py-8 text-white">
    <div className="mx-auto max-w-lg space-y-5">
      <header className="text-center">
        <p className="text-xs font-bold tracking-widest text-zinc-400">ALDAR BOXING CLUB</p>
        <h1 className="mt-2 text-2xl font-bold">{parent ? "Миний хүүхдүүд" : "Эцэг эхийн хэсэг"}</h1>
      </header>
      {!ready ? <p role="status" className="text-center text-zinc-400">Уншиж байна…</p> : parent ? <>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-[var(--club-panel)] p-4">
          <div><p className="font-semibold">{parent.name}</p><p className="text-sm text-zinc-400">{parent.phone}</p></div>
          <button disabled={busy} className="text-sm text-zinc-400" onClick={async () => {
            setBusy(true); setError("");
            try {
              const response = await fetch("/api/parents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
              if (!response.ok) throw new Error("Гарч чадсангүй.");
              setParent(null); setChildren([]); setAdding(false); setNotice("");
            } catch (e) { setError(e instanceof Error ? e.message : "Холболтын алдаа."); }
            finally { setBusy(false); }
          }}>Гарах</button>
        </div>
        {adding ? <>
          <button onClick={() => setAdding(false)} className="flex items-center gap-2 text-sm text-zinc-400"><ArrowLeft size={16} />Буцах</button>
          <AddMemberModal publicRegistration parentRegistration onMemberAdded={() => {
            setAdding(false); setNotice("Хүүхдийн бүртгэл амжилттай нэмэгдлээ.");
            load().catch(() => setError("Жагсаалтыг шинэчлэхийн тулд хуудсыг дахин нээнэ үү."));
          }} />
        </> : <>
          {notice && <p role="status" className="text-sm text-emerald-400">{notice}</p>}
          {children.map(child => <article key={child.id} className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-[var(--club-panel)] p-5">
            <UserRound size={28} className="shrink-0 text-zinc-400" />
            <div className="min-w-0"><h2 className="break-words font-bold">{child.last_name} {child.name}</h2>
              <p className="mt-1 text-sm text-zinc-400">{child.birth_date} · {child.level}</p></div>
          </article>)}
          {!children.length && <p className="py-8 text-center text-sm text-zinc-400">Хүүхэд бүртгээгүй байна. Хүүхдээ нэмээд мэдээллийг нь бөглөнө үү.</p>}
          <button onClick={() => { setAdding(true); setNotice(""); setError(""); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 p-3 font-bold"><Plus size={18} />Хүүхэд нэмэх</button>
        </>}
      </> : <form className="space-y-4 rounded-2xl border border-zinc-800 bg-[var(--club-panel)] p-6" onSubmit={async event => {
        event.preventDefault(); if (busy) return;
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        setBusy(true); setError("");
        try {
          const response = await fetch("/api/parents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, action: signup ? "signup" : "login" }) });
          const data = await response.json(); if (!response.ok) throw new Error(data.error);
          await load();
        } catch (e) { setError(e instanceof Error ? e.message : "Холболтын алдаа."); }
        finally { setBusy(false); }
      }}>
        <h2 className="font-bold">{signup ? "Эцэг эх бүртгүүлэх" : "Нэвтрэх"}</h2>
        {signup && <label className="block text-sm">Таны нэр<input required name="name" maxLength={100} autoComplete="name" disabled={busy} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3" /></label>}
        <label className="block text-sm">Утасны дугаар<input required name="phone" type="tel" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} autoComplete="tel" disabled={busy} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3" /></label>
        <label className="block text-sm">Нууц үг<input required type="password" name="password" minLength={signup ? 10 : 1} maxLength={128} autoComplete={signup ? "new-password" : "current-password"} disabled={busy} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[var(--club-background)] p-3" /></label>
        {signup && <p className="text-xs text-zinc-400">Нууц үг 10-аас доошгүй тэмдэгт байна. SMS баталгаажуулалт одоогоор идэвхгүй.</p>}
        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 p-3 font-bold disabled:opacity-50">{busy && <LoaderCircle size={18} className="animate-spin" />}{busy ? "Түр хүлээнэ үү…" : signup ? "Бүртгүүлж нэвтрэх" : "Нэвтрэх"}</button>
        <button type="button" disabled={busy} onClick={() => { setSignup(!signup); setError(""); }} className="w-full text-sm text-zinc-400">{signup ? "Аккаунттай юу? Нэвтрэх" : "Шинэ аккаунт нээх"}</button>
        <a href="/bagsh" className="block text-center text-sm text-zinc-400">Багшийн нэвтрэх хэсэг</a>
      </form>}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>
  </main>;
}
