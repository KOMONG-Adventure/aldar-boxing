import type { Metadata } from "next";
import AddMemberModal from "@/components/AddMemberModal";

export const metadata: Metadata = {
  title: "Сурагчийн бүртгэл | ALDAR Boxing",
  robots: { index: false, follow: false },
};

export default function RegistrationPage() {
  return (
    <main className="min-h-screen bg-[var(--club-background)] px-3 py-6 sm:px-4 sm:py-10">
      <p className="mb-5 text-center text-sm font-extrabold tracking-wider text-white">ALDAR BOXING CLUB</p>
      <a href="/etseg-eh" className="mx-auto mb-5 block max-w-lg rounded-xl border border-zinc-700 p-3 text-center text-sm text-white">Эцэг эхийн аккаунт нээх / Миний хүүхдүүд</a>
      <AddMemberModal publicRegistration />
    </main>
  );
}
