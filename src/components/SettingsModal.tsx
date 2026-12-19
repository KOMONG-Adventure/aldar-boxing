"use client";

import React, { useState } from "react";
import PortalAdmin from "./PortalAdmin";
import ChatPushControl from "./ChatPushControl";
import ChildPortal from "./ChildPortal";
import TeacherControls from "./TeacherControls";
import AppearanceControl from "./AppearanceControl";
import ClubInstall from "./ClubInstall";
import { createPortal } from "react-dom";
import { UserPlus, Users, ShieldCheck, Send, Settings, X, Save, DollarSign, BellRing } from "lucide-react";
import { AppSettings } from "@/lib/db";

interface SettingsModalProps {
  admin: boolean;
  settings: AppSettings;
  onRefresh: () => void;
  disabled?: boolean;
}

export default function SettingsModal({
  settings,
  onRefresh,
  admin,
  disabled = false,
}: SettingsModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_settings", settings: form }),
      });
      if (!response.ok) throw new Error("Тохиргоо хадгалах боломжгүй.");
      onRefresh();
      setIsOpen(false);
    } catch {
      alert("Тохиргоо хадгалахад алдаа гарлаа");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Тохиргооны товч */}
      <button
        onClick={() => {
          setForm(settings);
          setIsOpen(true);
        }}
        aria-label="Тохиргоо"
        className="p-2.5 rounded-2xl bg-[var(--club-panel)] border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition"
      >
        <Settings size={18} />
      </button>

      {/* Попап */}
      {isOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Клубын тохиргоо"
              className="bg-[var(--club-panel)] border border-zinc-800 rounded-3xl w-full max-w-md max-h-[90dvh] overflow-y-auto text-white shadow-2xl p-6 relative"
            >
              <div className="flex justify-between items-center pb-4 border-b border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-red-600/20 text-red-500 rounded-xl">
                    <Settings size={18} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold">Тохиргоо</h3>
                  </div>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  aria-label="Тохиргоо хаах"
                  className="text-zinc-400 hover:text-white p-1 rounded-lg"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="settings-actions">
                <AppearanceControl />
                <ClubInstall />
                {admin && <TeacherControls action="invite" />}

                <TeacherControls action="logout" />
                <ChatPushControl />
              </div>
              {admin ? (
                <div className="settings-tiles">
{[

 ["parent","Эцэг эх, хүүхдийн аккаунт","Гэр бүлийн нэгдсэн нэвтрэх эрх"],
 ["requests","Эрхийн хүсэлт","Хүсэлтийг шалгаж зөвшөөрөх"],
 ["send","Мэдэгдэл илгээх","Зураг, мэдээлэл хүргэх"]
].map(([mode,title,description])=><details className="settings-tile" key={mode}>
<summary><span className="settings-tile-icon">{mode==="child"?<UserPlus size={18}/>:mode==="parent"?<Users size={18}/>:mode==="requests"?<ShieldCheck size={18}/>:<Send size={18}/>}</span><strong>{title}</strong><span className="settings-tile-description">{description}</span></summary>
<div className="settings-tile-content"><PortalAdmin mode={mode as "child"|"parent"|"requests"|"send"}/></div>
</details>)}
</div>
              ) : (
                <details className="mt-3">
                  <summary className="cursor-pointer py-3 font-bold">
                    Сурагчдын чат
                  </summary>
                  <ChildPortal teacher />
                </details>
              )}
              {admin && !disabled && (
                <details className="settings-tile mt-3">
                  <summary><span className="settings-tile-icon"><Settings size={18}/></span><strong>Клуб, төлбөрийн тохиргоо</strong><span className="settings-tile-description">Клубын мэдээлэл, сарын төлбөр</span></summary>
                  <form
                    onSubmit={handleSave}
                    className="mt-5 space-y-4 text-xs"
                  >
                    {([["paymentBank","Банк"],["paymentAccount","Данс / IBAN"],["paymentRecipient","Данс эзэмшигч"]] as const).map(([key,label])=><label key={key} className="block">{label}<input maxLength={120} className="mt-2 w-full rounded-xl border border-zinc-700 bg-[var(--club-raised)] p-3" value={form[key]||""} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
                    <div>
                      <label className="text-zinc-300 font-medium mb-1.5 block">
                        Клубын нэр
                      </label>
                      <input
                        type="text"
                        value={form.clubName}
                        onChange={(e) =>
                          setForm({ ...form, clubName: e.target.value })
                        }
                        className="w-full bg-[var(--club-raised)] border border-zinc-700/80 rounded-xl py-2.5 px-3 text-white focus:outline-none focus:border-red-500"
                      />
                    </div>

                    <div>
                      <label className="text-zinc-300 font-medium mb-1.5 block">
                        Ахлах дасгалжуулагч
                      </label>
                      <input
                        type="text"
                        value={form.coachName}
                        onChange={(e) =>
                          setForm({ ...form, coachName: e.target.value })
                        }
                        className="w-full bg-[var(--club-raised)] border border-zinc-700/80 rounded-xl py-2.5 px-3 text-white focus:outline-none focus:border-red-500"
                      />
                    </div>

                    <div>
                      <label className="text-zinc-300 font-medium mb-1.5 block">
                        Сарын төлбөр (₮)
                      </label>
                      <div className="relative">
                        <DollarSign
                          className="absolute left-3 top-2.5 text-zinc-500"
                          size={16}
                        />
                        <input
                          type="number"
                          value={form.monthlyFee}
                          readOnly
                          className="w-full bg-[var(--club-raised)] border border-zinc-700/80 rounded-xl py-2.5 pl-9 pr-3 text-white focus:outline-none focus:border-red-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="payment-due-day"
                        className="mb-1.5 block font-medium text-zinc-300"
                      >
                        Сар бүр төлбөр хураах өдөр
                      </label>
                      <select
                        id="payment-due-day"
                        value={form.paymentDueDay}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            paymentDueDay: Number(event.target.value),
                          })
                        }
                        className="w-full rounded-xl border border-zinc-700/80 bg-[var(--club-raised)] px-3 py-2.5 text-white"
                      >
                        {Array.from(
                          { length: 31 },
                          (_, index) => index + 1,
                        ).map((day) => (
                          <option key={day} value={day}>
                            {day}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1.5 text-zinc-400">
                        Сонгосон өдөр тухайн сард байхгүй бол сарын сүүлийн өдөр
                        хураана.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-zinc-300 font-medium mb-1.5 block">
                          Нээх цаг
                        </label>
                        <input
                          type="time"
                          value={form.gymOpenTime}
                          onChange={(e) =>
                            setForm({ ...form, gymOpenTime: e.target.value })
                          }
                          className="w-full bg-[var(--club-raised)] border border-zinc-700/80 rounded-xl py-2 px-3 text-white focus:outline-none focus:border-red-500"
                        />
                      </div>
                      <div>
                        <label className="text-zinc-300 font-medium mb-1.5 block">
                          Хаах цаг
                        </label>
                        <input
                          type="time"
                          value={form.gymCloseTime}
                          onChange={(e) =>
                            setForm({ ...form, gymCloseTime: e.target.value })
                          }
                          className="w-full bg-[var(--club-raised)] border border-zinc-700/80 rounded-xl py-2 px-3 text-white focus:outline-none focus:border-red-500"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-3 bg-[var(--club-raised)] rounded-2xl border border-zinc-800">
                      <div className="flex items-center gap-2">
                        <BellRing size={16} className="text-red-500" />
                        <div>
                          <span className="font-semibold text-white block">
                            Төлбөрийн сануулга
                          </span>
                          <span className="text-[10px] text-zinc-400">
                            Хугацаа дуусахад аппын мэдэгдэлд харуулах
                          </span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={form.smsNotification}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            smsNotification: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-red-600 rounded cursor-pointer"
                      />
                    </div>

                    <div className="pt-3">
                      <button
                        type="submit"
                        disabled={saving}
                        className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-2xl shadow-lg shadow-red-600/30 flex items-center justify-center gap-2 transition"
                      >
                        <Save size={16} />
                        {saving ? "Хадгалж байна..." : "Тохиргоог хадгалах"}
                      </button>
                    </div>
                  </form>
                </details>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
