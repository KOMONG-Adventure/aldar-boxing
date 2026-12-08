import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function proxy(request: NextRequest) {
  const refresh = request.cookies.get("teacher_refresh")?.value;
  if (!refresh) return NextResponse.next();
  const access = request.cookies.get("teacher_access")?.value;
  let expires = 0;
  try {
    expires =
      JSON.parse(
        Buffer.from(access?.split(".")[1] || "", "base64url").toString(),
      ).exp || 0;
  } catch {}
  // Expiry only decides whether to refresh. Route authorization always verifies the token with Auth.
  if (expires > Date.now() / 1000 + 60) return NextResponse.next();
  try {
    const { data, error } = await getSupabaseAdmin().auth.refreshSession({
      refresh_token: refresh,
    });
    if (error || !data.session) return NextResponse.next();
    request.cookies.set("teacher_access", data.session.access_token);
    request.cookies.set("teacher_refresh", data.session.refresh_token);
    const response = NextResponse.next({
      request: { headers: request.headers },
    });
    const options = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
    };
    response.cookies.set("teacher_access", data.session.access_token, {
      ...options,
      maxAge: data.session.expires_in,
    });
    response.cookies.set("teacher_refresh", data.session.refresh_token, {
      ...options,
      maxAge: 604800,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/", "/bagsh", "/admin-parents", "/api/:path*"],
};
