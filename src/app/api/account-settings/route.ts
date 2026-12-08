import { NextResponse } from "next/server";
import { authorizeTeacher, saveTeacherSession } from "@/lib/teacher-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
export async function PATCH(request: Request) {
  const actor = await authorizeTeacher(request, false, true);
  if (actor instanceof NextResponse) return actor;
  try {
    const body = await request.json();
    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.length > 100
    )
      return NextResponse.json(
        { error: "Нэрээ зөв оруулна уу." },
        { status: 400 },
      );
    const db = getSupabaseAdmin();
    if (body.newPassword) {
      if (
        typeof body.newPassword !== "string" ||
        body.newPassword.length < 10 ||
        body.newPassword.length > 128 ||
        typeof body.currentPassword !== "string"
      )
        return NextResponse.json(
          {
            error:
              "Одоогийн нууц үг болон 10-аас доошгүй тэмдэгттэй шинэ нууц үг оруулна уу.",
          },
          { status: 400 },
        );
      const profile = await db
        .from("teacher_profiles")
        .select("login_email")
        .eq("user_id", actor.user_id)
        .single();
      if (profile.error) throw profile.error;
      const verify = await getSupabaseAdmin().auth.signInWithPassword({
        email: profile.data.login_email,
        password: body.currentPassword,
      });
      if (verify.error || !verify.data.session)
        return NextResponse.json(
          { error: "Одоогийн нууц үг буруу." },
          { status: 400 },
        );
      const result = await db.auth.admin.updateUserById(actor.user_id, {
        password: body.newPassword,
      });
      await db.auth.admin.signOut(verify.data.session.access_token, "local");
      if (result.error) throw result.error;
      const login = await getSupabaseAdmin().auth.signInWithPassword({
        email: profile.data.login_email,
        password: body.newPassword,
      });
      if (login.error || !login.data.session)
        throw login.error || new Error("Session");
      await saveTeacherSession(login.data.session);
    }
    const saved = await db
      .from("teacher_profiles")
      .update({ name: body.name.trim() })
      .eq("user_id", actor.user_id);
    if (saved.error) throw saved.error;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Тохиргоо хадгалж чадсангүй." },
      { status: 400 },
    );
  }
}
