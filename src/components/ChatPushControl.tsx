"use client";
import { useState } from "react";

export default function ChatPushControl() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function change(enable: boolean) {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setStatus("Энэ хөтөч push дэмжихгүй байна. iPhone дээр аппыг Home Screen-д нэмээд тэндээс нээнэ үү.");
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      if (enable && await Notification.requestPermission() !== "granted") {
        setStatus("Мэдэгдлийн зөвшөөрлийг утасны тохиргооноос асаана уу.");
        return;
      }
      await navigator.serviceWorker.register("/club-sw.js");
      const worker = await navigator.serviceWorker.ready;
      let sub = await worker.pushManager.getSubscription();
      if (enable && !sub) {
        const config = await fetch("/api/chat-push", {cache:"no-store"});
        if (!config.ok) throw new Error();
        const {publicKey} = await config.json();
        sub = await worker.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:publicKey});
      }
      if (sub) {
        const response = await fetch("/api/chat-push", {
          method: enable ? "POST" : "DELETE",
          headers: {"Content-Type":"application/json"},
          body: JSON.stringify(sub),
        });
        if (!response.ok) throw new Error();
        if (!enable) await sub.unsubscribe();
      }
      setStatus(enable ? "Энэ төхөөрөмжид чатны push мэдэгдэл идэвхжлээ." : "Энэ төхөөрөмжийн push мэдэгдлийг унтраалаа.");
    } catch {
      setStatus("Push мэдэгдлийг тохируулж чадсангүй. Дахин оролдоно уу.");
    } finally { setBusy(false); }
  }
  return <div className="space-y-2 p-2 text-sm">
    <button type="button" className="min-h-11 rounded-xl border px-3" disabled={busy} onClick={() => void change(true)}>Чатны push асаах</button>{" "}
    <button type="button" className="min-h-11 rounded-xl px-2 underline" disabled={busy} onClick={() => void change(false)}>Унтраах</button>
    {status && <p role="status">{status}</p>}
  </div>;
}
