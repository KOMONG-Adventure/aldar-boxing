"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type InstallPrompt = Event & { prompt(): Promise<unknown> };
let available: InstallPrompt | null = null;

export function ClubWorker() {
  useEffect(() => {
    function ready(event: Event) {
      event.preventDefault();
      available = event as InstallPrompt;
    }
    function installed() { available = null; }
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", installed);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/club-sw.js").catch(() => {
        console.warn("Аппын офлайн хуудас идэвхжсэнгүй.");
      });
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return null;
}

export default function ClubInstall() {
  const [help, setHelp] = useState(false);
  return <>
    <button type="button" className="install-club" aria-expanded={help} onClick={async () => {
      const prompt = available;
      if (!prompt) { setHelp(!help); return; }
      available = null;
      try { await prompt.prompt(); } catch { setHelp(true); }
    }}><Download size={17}/> Апп суулгах</button>
    {help && <div className="install-help space-y-2 px-3 py-2 text-left text-xs leading-relaxed text-zinc-300">
      <p><b>iPhone</b> · Safari → Хуваалцах → Add to Home Screen → Add</p>
      <p><b>Android</b> · Chrome → ⋮ → Add to Home screen → Install</p>
      <p>Апп нь клубын үндсэн мэдээлэлтэй холбогдоно.</p>
    </div>}
  </>;
}
