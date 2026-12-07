import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getParent, saveParentSession } from "@/lib/parent-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  try {
    const parent = await getParent();
    if (!parent) return NextResponse.json({ parent: null, children: [] }, { headers: { "Cache-Control": "no-store" } });
    const { data, error } = await getSupabaseAdmin().from("students")
      .select("id,last_name,name,birth_date,level,created_at").eq("parent_user_id", parent.user_id).order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ parent, children: data }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Мэдээлэл татаж чадсангүй." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Хүсэлт зөвшөөрөгдөөгүй." }, { status: 403 });
  try {
    const body = await request.json();
    const client = getSupabaseAdmin();
    if (body.action === "logout") {
      const jar = await cookies();
      const token = jar.get("parent_access")?.value;
      if (token) await client.auth.admin.signOut(token, "local");
      jar.delete("parent_access"); jar.delete("parent_refresh");
      return NextResponse.json({ success: true });
    }
    if (!["signup", "login"].includes(body.action)) return NextResponse.json({ error: "Үйлдэл буруу." }, { status: 400 });
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[0-9]{8}$/.test(phone) || password.length < (body.action === "signup" ? 10 : 1) || password.length > 128)
      return NextResponse.json({ error: "8 оронтой утасны дугаар, бүртгүүлэхдээ 10-аас доошгүй тэмдэгттэй нууц үг оруулна уу." }, { status: 400 });
    if (body.action === "signup") {
      if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 100)
        return NextResponse.json({ error: "Нэрээ оруулна уу." }, { status: 400 });
      const email = `${randomUUID()}@parents.aldar.invalid`;
      const created = await client.auth.admin.createUser({ email, password, email_confirm: true });
      if (created.error || !created.data.user) return NextResponse.json({ error: "Аккаунт үүсгэж чадсангүй. Нууц үгээ шалгана уу." }, { status: 400 });
      const profile = await client.from("parent_profiles").insert({ user_id: created.data.user.id, phone, name: body.name.trim(), login_email: email });
      if (profile.error) {
        await client.auth.admin.deleteUser(created.data.user.id);
        return NextResponse.json({ error: "Бүртгэж чадсангүй. Бүртгэлтэй дугаар бол нэвтэрнэ үү." }, { status: 400 });
      }
    }
    const { data: profile, error } = await client.from("parent_profiles").select("login_email").eq("phone", phone).maybeSingle();
    if (error) throw error;
    const login = await client.auth.signInWithPassword({ email: profile?.login_email || "unknown@parents.aldar.invalid", password });
    if (login.error || !profile || !login.data.session)
      return NextResponse.json({ error: "Утасны дугаар эсвэл нууц үг буруу." }, { status: 401 });
    await saveParentSession(login.data.session);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Сервертэй холбогдож чадсангүй." }, { status: 503 });
  }
}
