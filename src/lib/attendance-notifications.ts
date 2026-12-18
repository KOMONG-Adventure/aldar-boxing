import "server-only";
import { getSupabaseAdmin } from "./supabase/server";
import type { AttendanceRecord } from "./db";
export async function notifyAttendance(
  senderId: string,
  records: AttendanceRecord[],
  checkout = false,
) {
  const db = getSupabaseAdmin();
  if (!records.length) return;
  const links = await db
    .from("student_parent_links")
    .select("parent_id,student_id")
    .in(
      "student_id",
      records.map((r) => r.memberId),
    );
  if (links.error) throw links.error;
  const children=await db.from("teacher_profiles").select("user_id,child_id").eq("role","child").eq("enabled",true).in("child_id",records.map(r=>r.memberId));
  if(children.error)throw children.error;
  links.data.push(...children.data.map(c=>({parent_id:c.user_id,student_id:c.child_id})));
  const rows = records.flatMap((r) =>
    links.data
      .filter((l) => l.student_id === r.memberId)
      .map((l) => ({
        recipient_id: l.parent_id,
        sender_id: senderId,
        title: "Хүүхдийн ирцийн мэдэгдэл",
        message: `${r.memberName} · ${r.date} · ${r.sessionTitle || "Бэлтгэл"}\n${checkout ? "Явсан: " + r.checkOutTime : r.status === "present" ? "Ирсэн: " + r.checkInTime : r.status === "sick" ? "Өвчтэй" : "Тасалсан"}`,
        event_key: `${r.id}:${checkout ? "checkout" : r.status}:${checkout ? r.checkOutTime : r.checkInTime}`,
      })),
  );
  if (rows.length) {
    const result = await db
      .from("user_notifications")
      .upsert(rows, {
        onConflict: "recipient_id,event_key",
        ignoreDuplicates: true,
      });
    if (result.error) throw result.error;
  }
}
