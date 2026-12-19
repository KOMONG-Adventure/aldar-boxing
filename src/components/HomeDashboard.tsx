"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import AddMemberModal from "@/components/AddMemberModal";
import PortalAdmin from "@/components/PortalAdmin";
import NotificationsModal from "@/components/NotificationsModal";
import SettingsModal from "@/components/SettingsModal";
import MemberDetailModal from "@/components/MemberDetailModal";
import ChildPortal from "@/components/ChildPortal";
import AttendanceManager from "@/components/AttendanceManager";
import AddSessionModal from "@/components/AddSessionModal";
import PaymentOverview from "@/components/PaymentOverview";
import FinanceManager from "@/components/FinanceManager";

import { billingToday, DEFAULT_PAYMENT_DUE_DAY, monthlyDueDate, paymentEndDate, studentPaymentState } from "@/lib/billing";
import { 
  Users, Calendar, CreditCard, Search,
  Trash2, CheckCircle2, AlertCircle, Clock,
  RefreshCw, ChevronRight, UserCheck,
  Phone, FileSpreadsheet, QrCode, DollarSign, MessageCircle
} from "lucide-react";
import { Member, SessionItem, AttendanceRecord, AppNotification, AppSettings, FinancialLog } from "@/lib/db";

export default function Home({ canManageFinance, teacherId, openChat = false, openPeople = false }: { canManageFinance: boolean; openPeople?: boolean; teacherId?: string; openChat?: boolean }) {
  const [activeTab, setActiveTab] = useState<"members" | "schedule" | "billing" | "finance" | "people" | "chat">(openPeople && canManageFinance ? "people" : canManageFinance?"members":openChat?"chat":"schedule");
  const [direction, setDirection] = useState<"forward" | "back" | null>(null);
  function switchTab(id: typeof activeTab, button: HTMLButtonElement) {
    if (id === activeTab) return;
    const previous = button.parentElement?.querySelector<HTMLElement>('[aria-current="page"] .nav-lens');
    const lens = button.querySelector<HTMLElement>(".nav-lens");
    const from = previous?.getBoundingClientRect();
    const to = button.getBoundingClientRect();
    const vertical = window.matchMedia("(min-width: 1024px)").matches;
    setDirection(from && (vertical ? from.top > to.top : from.left > to.left) ? "back" : "forward");
    if (from && lens && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      lens.getAnimations().forEach(animation => animation.cancel());
      const x = from.left - to.left, y = from.top - to.top;
      lens.animate([
        { transform: `translate(${x}px,${y}px) scale(${from.width/to.width},${from.height/to.height})` },
        { transform: `translate(${x * .32}px,${y * .32}px) ${vertical ? "scale(.95,1.18)" : "scale(1.18,.95)"}`, offset: .42 },
        { transform: "translate(0,0) scale(1)" },
      ], { duration: 410, easing: "cubic-bezier(.2,.75,.25,1)" });
    }
    window.scrollTo({top: 0, behavior: "instant"});
    if (id === "people" || activeTab === "people") {
      window.history.replaceState(null, "", id === "people" ? "/admin-parents" : "/");
    }
    setActiveTab(id);
  }
  const [members, setMembers] = useState<Member[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [rosterId, setRosterId] = useState<string | null>(null);
  const selectedClass = sessions.find(item => item.id === rosterId);
  const showClasses = canManageFinance && activeTab === "members" && (rosterId === null || (rosterId !== "" && !selectedClass));
  const enrolledIds = selectedClass ? new Set(selectedClass.enrolledMemberIds) : null;
  const roster = enrolledIds ? members.filter(member => enrolledIds.has(member.id)) : members;
  function openRoster(id: string | null) {
    setRosterId(id);
    setSearchQuery("");
    setFilterPayment("all");
    setFilterLevel("all");
    window.scrollTo({top: 0, behavior: "instant"});
  }
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [financials, setFinancials] = useState<FinancialLog[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    clubName: "ALDAR BOXING CLUB",
    coachName: "",
    monthlyFee: 100000,
    paymentDueDay: DEFAULT_PAYMENT_DUE_DAY,
    gymOpenTime: "07:00",
    gymCloseTime: "22:00",
    smsNotification: false,
    currency: "₮"
  });

  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [memberTab, setMemberTab] = useState<"profile" | "payments" | "card">("profile");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterLevel, setFilterLevel] = useState("all");
  const [filterPayment, setFilterPayment] = useState<"all" | "paid" | "unpaid">("all");
  const [loading, setLoading] = useState(true);
  const [memberLoadError, setMemberLoadError] = useState("");
  const attendanceCounts = new Map<string, number>();
  for (const record of attendances) {
    if (record.status !== "present") continue;
    attendanceCounts.set(record.memberId, (attendanceCounts.get(record.memberId) ?? 0) + 1);
  }

  // Бүх өгөгдлийг татах
  const fetchAllData = async () => {
    try {
      setLoading(true);
      setMemberLoadError("");
      const [membersRes, attRes, settRes, finRes] = await Promise.all([
        fetch("/api/members"),
        fetch("/api/attendance"),
        canManageFinance ? fetch("/api/settings") : null,
        canManageFinance ? fetch("/api/financials") : null
      ]);
      if ([membersRes, attRes, settRes, finRes].some(response => response?.status === 401)) {
        window.location.replace("/bagsh");
        return;
      }
      if ([attRes, settRes, finRes].some(response => response && !response.ok)) {
        throw new Error("Мэдээлэл шинэчлэхэд алдаа гарлаа.");
      }

      if (membersRes.ok) {
        const memData = await membersRes.json();
        setMembers(memData);
        setSelectedMember(current => current ? memData.find((item: Member) => item.id === current.id) || null : null);
      } else {
        const errorData = await membersRes.json().catch(() => null);
        setMemberLoadError(errorData?.error || "Сурагчдын бүртгэлтэй холбогдож чадсангүй. Дахин шинэчилнэ үү.");
      }
      if (attRes.ok) {
        const attData = await attRes.json();
        setSessions(attData.sessions || []);
        setAttendances(attData.allAttendances || attData.attendances || []);
      }
      if (settRes?.ok) {
        const settData = await settRes.json();
        setNotifications(settData.notifications || []);
        if (settData.settings) setSettings(settData.settings);
      }
      if (finRes?.ok) {
        const finData = await finRes.json();
        setFinancials(finData);
      }
    } catch (e) {
      console.error(e);
      setMemberLoadError("Сурагчдын бүртгэл татахад алдаа гарлаа. Дахин шинэчилнэ үү.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The initial data request also updates loading and error feedback.
    fetchAllData();
  }, []);

  // Excel тайлан татах функц
  const exportToExcel = async () => {
try {
    const dataToExport = roster.map((m, idx) => ({
      "№": idx + 1,
      "Овог": m.lastName || "",
      "Нэр": m.name,
      "Утас": m.phone,
      "Регистр": m.registerNumber || "",
      "Хүйс": m.gender,
      "Түвшин": m.level,
      "Жин /кг/": m.weight || "",
      "Өндөр /см/": m.height || "",
      "Цусны бүлэг": m.bloodType || "",
      "Дүүрэг": m.district || "",
      "Төлбөрийн төлөв": (canManageFinance ? ["active", "expiring"].includes(studentPaymentState(m).kind) : m.status === "PAID") ? "Төлсөн" : "Төлөөгүй",
      ...(canManageFinance ? { "Эхэлсэн огноо": m.paymentDate, "Дуусах огноо": m.expireDate } : {}),
      "Ирцийн тоо": attendanceCounts.get(m.id) ?? 0,
      "Тулааны рекорд": `${m.fights?.filter(f => f.result === 'WIN').length || 0}W - ${m.fights?.filter(f => f.result === 'LOSS').length || 0}L`,
      "Асран хамгаалагч": m.guardians?.map(g => `${g.name} (${g.relation} - ${g.phone})`).join("; ") || ""
    }));


    const {default:writeExcelFile}=await import("write-excel-file/browser");
    const headers=Object.keys(dataToExport[0]||{"Нэр":""});
    await writeExcelFile([headers,...dataToExport.map(row=>headers.map(key=>String(row[key as keyof typeof row]??"")))]).toFile("Boxing_Club_Members_"+new Date().toISOString().slice(0,10)+".xlsx");
    }catch{alert("Excel файл үүсгэж чадсангүй. Дахин оролдоно уу.");}

  };

  // Сурагч устгах
  const handleDeleteMember = async (id: string, name: string) => {
    if (!confirm(`"${name}" сурагчийн бүртгэлийг системээс бүрэн устгах уу?`)) return;
    try {
      const res = await fetch(`/api/members?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Устгах боломжгүй байна.");
      if (res.ok) {
        setMembers(members.filter((m) => m.id !== id));
        setSessions(current => current.map(s => ({...s, enrolledMemberIds:s.enrolledMemberIds.filter(mid => mid !== id)})));
        if (selectedMember?.id === id) setSelectedMember(null);
      }
    } catch (err) {
      alert("Устгахад алдаа гарлаа");
    }
  };

  const filteredMembers = roster.filter((m) => {
    const paid = (canManageFinance ? ["active", "expiring"].includes(studentPaymentState(m).kind) : m.status === "PAID");
    const fullName = `${m.lastName || ""} ${m.name}`.toLowerCase();
    const matchesQuery = fullName.includes(searchQuery.toLowerCase()) || m.phone.includes(searchQuery);
    const matchesLevel = filterLevel === "all" || m.level === filterLevel;
    const matchesPayment = 
      filterPayment === "all" 
        ? true 
        : filterPayment === "paid" 
        ? paid
        : !paid;
    return matchesQuery && matchesLevel && matchesPayment;
  });

  const today = billingToday();
  const thisMonthDue = monthlyDueDate(today, settings.paymentDueDay);
  const nextDue = thisMonthDue < today ? monthlyDueDate(today, settings.paymentDueDay, 1) : thisMonthDue;
  const paidCount = roster.filter(m => (canManageFinance ? ["active", "expiring"].includes(studentPaymentState(m, today).kind) : m.status === "PAID")).length;
  const unpaidCount = roster.length - paidCount;

  return (
    <div className="min-h-screen bg-[var(--club-background)] text-zinc-100 font-sans selection:bg-red-600 selection:text-white pb-24 lg:pb-8">
      
      {/* --- TOP HEADER --- */}
      <header className="sticky top-0 z-40 bg-[var(--club-background)]/90 backdrop-blur-md border-b border-zinc-800/80 px-4 py-3">
        <div className="max-w-screen-xl mx-auto flex flex-wrap items-center justify-between gap-y-2">
          
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Image src="/aldar-club-logo.webp" width={44} height={44} alt="" unoptimized
              className="h-11 w-11 shrink-0 object-contain" />
            <div className="min-w-0">
              <h1 className="truncate text-sm sm:text-base font-extrabold tracking-tight text-white">
                {settings.clubName}
              </h1>
            </div>
          </div>

          <div className="club-tools flex shrink-0 items-center gap-0 sm:gap-2">
            <button
              onClick={fetchAllData}
              disabled={loading}
              aria-label="Шинэчлэх"
              title="Шинэчлэх"
              className="p-2.5 rounded-2xl bg-[var(--club-panel)] border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 transition"
            >
              <RefreshCw size={17} className={loading ? "animate-spin text-red-500" : ""} />
            </button>
            <NotificationsModal
              admin={canManageFinance}
              notifications={notifications} 
              onRefresh={fetchAllData} 
            />
            <SettingsModal
              admin={canManageFinance}
              settings={settings} 
              onRefresh={fetchAllData} 
              disabled={loading || !!memberLoadError}
            />
          </div>

        </div>
      </header>

      {/* --- MAIN BODY --- */}
      <main className="club-content mx-auto w-full max-w-3xl space-y-5 px-4 pt-5 sm:px-6 lg:max-w-none lg:px-10 lg:pt-8">
        {memberLoadError && <p role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{memberLoadError}</p>}
        
        <section key={activeTab} data-direction={direction} className="club-section space-y-5">
        <div className="club-heading flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {{ members: showClasses ? "Анги" : selectedClass?.title || "Сурагчид", schedule: canManageFinance ? "Хуваарь ба ирц" : "Удирдаж буй анги", chat: "Чат", billing: "Төлбөрийн хяналт", finance: "Санхүү", people: "Бүртгэлтэй хүмүүс" }[activeTab]}
          </h2>
          {showClasses && <AddSessionModal members={members} onSessionAdded={fetchAllData} />}
          {activeTab === "members" && !showClasses && !selectedClass && <AddMemberModal canManageFinance={canManageFinance} onMemberAdded={fetchAllData} />}
          {activeTab === "members" && selectedClass && <AddSessionModal session={selectedClass} members={members} onSessionAdded={fetchAllData} />}
        </div>
        {showClasses && <div className="class-directory">
          <button type="button" className="all-rosters" onClick={()=>openRoster("")}>
            <Users size={18} /> Бүх сурагч <b>{loading ? "…" : members.length}</b><ChevronRight size={16} />
          </button>
          {loading ? <p role="status">Ангиудыг татаж байна…</p> : sessions.length === 0 && <p>Одоогоор анги бүртгээгүй байна.</p>}
          {sessions.map(s => <button type="button" key={s.id} className="class-lens" onClick={()=>openRoster(s.id)}>
            <span className="class-title"><strong>{s.title}</strong><ChevronRight size={18} /></span>
            <span className="class-coach"><UserCheck size={17} /><span>Хариуцсан багш <b>{s.coach.trim() || "Томилоогүй"}</b></span></span>
            <span className="class-times"><Clock size={15} />{s.time || "Хуваарь оруулаагүй"}</span>
            <span className="class-capacity"><Users size={15} />{s.enrolledMemberIds.length} сурагч · {s.capacity} суудал</span>
          </button>)}
        </div>}
        {activeTab === "members" && canManageFinance && !showClasses && <button type="button" onClick={()=>openRoster(null)} className="py-2 text-sm font-semibold text-red-400">← Ангиуд</button>}
        {activeTab === "members" && !showClasses && (
          <div className="payment-segments" role="group" aria-label="Төлбөрөөр шүүх">
            {([
              ["all","Нийт сурагч",roster.length],
              ["paid","Төлсөн",paidCount],
              ["unpaid","Төлөөгүй",unpaidCount],
            ] as const).map(([key,label,count]) => (
              <button key={key} type="button" data-filter={key} aria-pressed={filterPayment === key}
                onClick={() => setFilterPayment(key)}>
                <span>{label}</span>
                <strong>{loading ? "—" : count}</strong>
              </button>
            ))}
          </div>
        )}
        {/* --- ТАБ 1: ХУВААРЬ & ИРЦИЙН ШИНЭЧЛЭГДСЭН СИСТЕМ --- */}
        {activeTab === "schedule" && (
          <AttendanceManager
            sessions={canManageFinance ? sessions : sessions.filter(s => s.teacherId === teacherId)}
            members={members}
            attendances={attendances}
            onAttendanceSaved={(sessionId, date, ids, records) => {
              setAttendances(current => [
                ...records,
                ...current.filter(row => row.sessionId !== sessionId || row.date !== date || !ids.includes(row.memberId)),
              ]);
            }}
            onRefresh={fetchAllData}
          />
        )}

        {/* --- ТАБ 2: ГИШҮҮДИЙН ЖАГСААЛТ --- */}
        {activeTab === "members" && !showClasses && (
          <div className="space-y-3">
            <div className="directory-tools">
              <div className="relative min-w-0">
                <Search aria-hidden size={17} />
                <input type="search" aria-label="Сурагчийн нэр, утсаар хайх" placeholder="Хайх" value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)} />
              </div>
              <select aria-label="Түвшнээр шүүх" value={filterLevel} onChange={e => setFilterLevel(e.target.value)}>
                <option value="all">Бүх түвшин</option>
                <option value="Beginner">Анхан</option>
                <option value="Intermediate">Дунд</option>
                <option value="Advanced">Ахисан</option>
                <option value="Fighter">Тамирчин</option>
              </select>
              <button type="button" onClick={exportToExcel} title="Excel татах" aria-label="Excel татах">
                <FileSpreadsheet size={19} />
              </button>
            </div>
            {(searchQuery || filterLevel !== "all" || filterPayment !== "all") && (
              <div className="flex items-center justify-between px-2 text-sm text-zinc-300">
                <span role="status">{filteredMembers.length} сурагч</span>
                <button className="py-2 font-semibold text-red-400" onClick={() => {
                  setSearchQuery(""); setFilterLevel("all"); setFilterPayment("all");
                }}>Шүүлтүүр арилгах</button>
              </div>
            )}

            {/* Гишүүдийн жагсаалт */}
            <div className="space-y-2">
              {filteredMembers.length === 0 ? (
                <div className="text-center py-12 bg-[var(--club-panel)] rounded-3xl border border-zinc-800/80 text-zinc-500 text-xs">
                  {loading ? "Сурагчдын мэдээллийг татаж байна…" : selectedClass && !roster.length ? "Ангид сурагч нэмэхийн тулд ангийн засах товчийг дарна уу." : members.length ? "Тохирох сурагч олдсонгүй. Хайлт, шүүлтүүрээ шалгана уу." : "Сурагч бүртгээгүй байна. «Сурагч нэмэх» товчоор бүртгэнэ үү."}
                </div>
              ) : (
                filteredMembers.map((m) => {
                  const paymentState = studentPaymentState(m, today);
                  const isPaid = canManageFinance ? paymentState.kind === "active" || paymentState.kind === "expiring" : m.status === "PAID";
                  const isExpired = canManageFinance && paymentState.kind === "expired";
                  const expiring = canManageFinance && paymentState.kind === "expiring";
                  const lastExpiry = canManageFinance && !isPaid
                    ? (isExpired ? m.expireDate : m.paymentHistory?.find(payment => payment.expireDate < today && paymentEndDate(payment.expireDate, 0) === payment.expireDate)?.expireDate)
                    : undefined;
                  const fights = m.fights || [];
                  const wins = fights.filter(f => f.result === "WIN").length;
                  const losses = fights.filter(f => f.result === "LOSS").length;

                  return (
                    <div
                      key={m.id}
                      className="member-list-card bg-[var(--club-panel)] hover:bg-[var(--club-raised)] transition border border-zinc-800/80 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 group"
                    >
                      <div 
                        onClick={() => setSelectedMember(m)}
                        className="member-list-identity flex items-center gap-3 min-w-0 cursor-pointer flex-1 basis-36"
                      >
                        {m.avatarUrl ? (
                          <img
                            src={m.avatarUrl}
                            alt={m.name}
                            className="member-list-avatar w-11 h-11 rounded-2xl object-cover border border-zinc-700/80 shrink-0 group-hover:border-red-500/60 transition"
                          />
                        ) : (
                          <div className="member-list-avatar w-11 h-11 rounded-2xl bg-zinc-800/90 border border-zinc-700/60 flex items-center justify-center font-bold text-white text-sm shrink-0 group-hover:border-red-500/60 transition">
                            {m.name.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="truncate">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-white truncate">
                              {m.lastName ? `${m.lastName} ` : ""}{m.name}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 font-medium">
                              {{Beginner:"Анхан", Intermediate:"Дунд", Advanced:"Ахисан", Fighter:"Тамирчин"}[m.level] || m.level}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 mt-0.5 flex items-center gap-2">
                            <span><Phone className="inline-block" size={12} /> {m.phone}</span>
                            <span>•</span>
                            <span className="text-zinc-400">{attendanceCounts.get(m.id) ?? 0} удаа ирсэн</span>
                            {fights.length > 0 && (
                              <span className="text-[10px] bg-amber-500/15 text-amber-400 px-1.5 py-0.5 rounded font-bold">
                                🏆 {wins}W - {losses}L
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="member-list-footer">
                        <dl className="member-list-details">
                          {[
                            { id: "class", label: "Анги", value: sessions.filter(s => m.assignedSessionIds?.includes(s.id)).map(s => s.title).join(", ") },
                            { id: "joined", label: "Элссэн", value: m.joinedDate },
                            { id: "weight", label: "Жин", value: m.weight?.trim() ? `${m.weight} кг` : "" },
                            { id: "height", label: "Өндөр", value: m.height?.trim() ? `${m.height} см` : "" },
                          ].filter(field => field.value).map(field => (
                            <div key={field.id} data-member-field={field.id}>
                              <dt>{field.label}</dt>
                              <dd>{field.value}</dd>
                            </div>
                          ))}
                        </dl>
                      <div className="member-list-actions ml-auto flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => { setMemberTab("card"); setSelectedMember(m); }}
                          className="p-1.5 bg-zinc-800/70 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl border border-zinc-700/50 transition"
                          title="QR үнэмлэх, тулааны түүх"
                        >
                          <QrCode size={15} />
                        </button>

                        <div className="flex flex-col items-end gap-1">
                        <button
                          disabled={!canManageFinance}
                          onClick={() => { setMemberTab("payments"); setSelectedMember(m); }}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center gap-1 ${
                            expiring
                              ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                              : isPaid && !isExpired
                              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                              : "bg-red-500/15 border-red-500/30 text-red-400 hover:bg-red-500/25"
                          }`}
                        >
                          {expiring ? (
                            <><Clock size={13} /> Дуусаж байна</>
                          ) : isPaid && !isExpired ? (
                            <>
                              <CheckCircle2 size={13} /> Төлсөн
                            </>
                          ) : (
                            <>
                              <AlertCircle size={13} /> {isExpired ? "Дууссан" : "Төлөөгүй"}
                            </>
                          )}
                        </button>
                        {expiring && (
                          <span className="text-right text-[10px] text-amber-400">
                            {paymentState.daysLeft === 0 ? "Өнөөдөр дуусна" : `${paymentState.daysLeft} хоног үлдсэн`} · {m.expireDate}
                          </span>
                        )}
                        {lastExpiry && <span className="text-right text-[10px] text-zinc-400">{lastExpiry}-нд дууссан</span>}
                        {canManageFinance && !isPaid && <span className="text-right text-[10px] text-zinc-400">Төлөх өдөр <time className="whitespace-nowrap">{nextDue}</time></span>}
                        </div>
                        
                        {canManageFinance && <button
                          onClick={() => handleDeleteMember(m.id, m.name)}
                          className="p-1.5 text-zinc-500 hover:text-red-400 transition rounded-lg hover:bg-zinc-800"
                          title="Устгах"
                        >
                          <Trash2 size={16} />
                        </button>}
                      </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Төлбөрийн хугацааны хяналт */}
        {!canManageFinance && activeTab === "chat" && <ChildPortal teacher />}
        {canManageFinance && activeTab === "people" && <PortalAdmin />}
        {canManageFinance && activeTab === "billing" && (
          <PaymentOverview members={members} loading={loading} onPayment={member => { setMemberTab("payments"); setSelectedMember(member); }} />
        )}

        {/* --- ТАБ 4: САНХҮҮ & ТӨЛБӨРИЙН КАСС --- */}
        {canManageFinance && activeTab === "finance" && (
          <FinanceManager 
            financials={financials} 
            monthlyFee={settings.monthlyFee}
            onRefresh={fetchAllData}
          />
        )}

        </section>
      </main>

      <nav aria-label="Үндсэн цэс" className="club-navigation">
        {([
          { id: "members", label: canManageFinance ? "Анги" : "Сурагчид", icon: Users, admin: true },
          { id: "schedule", label: canManageFinance?"Ирц":"Удирдаж буй анги", icon: Calendar, admin: false },
          { id: "billing", label: "Төлбөр", icon: CreditCard, admin: true },
          { id: "finance", label: "Санхүү", icon: DollarSign, admin: true },
          { id: "people", label: "Хүмүүс", icon: UserCheck, admin: true },
          { id: "chat", label: "Чат", icon: MessageCircle, admin: false },
        ] as const).filter(item => item.id === "chat" ? !canManageFinance : !item.admin || canManageFinance).map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-current={activeTab === id ? "page" : undefined} onClick={event => { if(id === "members" && canManageFinance) openRoster(null); switchTab(id, event.currentTarget); }}>
            <i aria-hidden="true" className="nav-lens" />
            <Icon size={20} /><span>{label}</span>
          </button>
        ))}
      </nav>
      {/* Сурагчийн дэлгэрэнгүй & QR Pass & Тулааны түүх модаль цонх */}
      {selectedMember && (
        <MemberDetailModal
          member={selectedMember}
          canManageFinance={canManageFinance}
          initialTab={memberTab}
          paymentDueDay={settings.paymentDueDay}
          members={members}
          onClose={() => { setSelectedMember(null); setMemberTab("profile"); }}

          onRefresh={fetchAllData}
        />
      )}
    </div>
  );
}
