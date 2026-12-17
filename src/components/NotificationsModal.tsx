"use client";

import React, { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Bell, Check, Info, AlertTriangle, CheckCircle, Trash2 } from "lucide-react";
import { AppNotification } from "@/lib/db";
import UserInbox from "./UserInbox";

interface NotificationsModalProps {
  admin: boolean;
  notifications: AppNotification[];
  onRefresh: () => void;
}

const subscribe = () => () => {};
export default function NotificationsModal({ notifications, onRefresh, admin }: NotificationsModalProps) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [personalUnread, setPersonalUnread] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const unreadCount = admin ? notifications.filter(n => !n.read).length : 0;
  const totalUnread = unreadCount + personalUnread;

  const markAllAsRead = async () => {
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read' })
      });
      if (!response.ok) throw new Error("Мэдэгдэл шинэчлэх боломжгүй.");
      onRefresh();
    } catch (e) {
      alert("Мэдэгдэл шинэчлэхэд алдаа гарлаа.");
    }
  };

  return (
    <div className="relative">
      {/* Мэдэгдлийн товч */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Мэдэгдэл"
        className="relative p-2.5 rounded-2xl bg-[var(--club-panel)] border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition"
      >
        <Bell size={18} />
        {totalUnread > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
            {totalUnread > 99 ? "99+" : totalUnread}
          </span>
        )}
      </button>

      {/* Попап дэлгэц */}
      {mounted && createPortal(
        <>
          <div hidden={!isOpen}
            className="fixed inset-0 z-50 bg-black/25"
            onClick={() => setIsOpen(false)} 
          />
          <div hidden={!isOpen} role="dialog" aria-label="Мэдэгдлүүд" className="fixed inset-x-4 top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto sm:left-auto sm:w-96 bg-[var(--club-raised)] border border-zinc-800 rounded-3xl shadow-2xl z-50 p-4 text-xs animate-in fade-in">
            <button type="button" className="mb-2 ml-auto block p-2 text-sm" onClick={()=>setIsOpen(false)}>Хаах</button>
            <UserInbox onUnreadChange={setPersonalUnread} />
            {admin && <>
            <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-1.5 font-bold text-white text-sm">
                <Bell size={16} className="text-red-500" />
                Клубын сануулга
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="text-[11px] text-zinc-400 hover:text-red-400 flex items-center gap-1 transition"
                >
                  <Check size={13} /> Бүгдийг уншсан болгох
                </button>
              )}
            </div>

            <div className="mt-3 space-y-2 max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-center py-6 text-zinc-500 text-xs">Мэдэгдэл байхгүй байна</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-2xl border transition flex items-start gap-2.5 ${
                      !n.read 
                        ? 'bg-[var(--club-raised)] border-zinc-700/80 text-white'
                        : 'bg-[var(--club-panel)] border-zinc-800/60 text-zinc-400'
                    }`}
                  >
                    <div className="mt-0.5">
                      {n.type === 'alert' && <AlertTriangle size={15} className="text-red-500" />}
                      {n.type === 'success' && <CheckCircle size={15} className="text-emerald-500" />}
                      {n.type === 'info' && <Info size={15} className="text-blue-500" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-zinc-200">{n.title}</span>
                        <span className="text-[10px] text-zinc-500">{n.time}</span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">{n.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>}
          </div>
        </>
      , document.body)}
    </div>
  );
}
