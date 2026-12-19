
import { redirect } from "next/navigation";
import { Suspense } from "react";
import HomeDashboard from "@/components/HomeDashboard";
import { getTeacher } from "@/lib/teacher-auth";
import ParentDashboard from "@/components/ParentDashboard";

async function TeacherDashboard({openChat}:{openChat:boolean}) {
  const teacher = await getTeacher();
  if (!teacher) redirect("/bagsh");
  if (teacher.role === "child") return <ParentDashboard openChat={openChat} />;
  if (teacher.role === "parent") return <ParentDashboard openChat={openChat} />;
  return <HomeDashboard openChat={openChat} teacherId={teacher.user_id} canManageFinance={teacher.role === "super_admin"} />;
}

async function DashboardRoute({searchParams}:{searchParams:Promise<{tab?:string}>}) {
  return <TeacherDashboard openChat={(await searchParams).tab==="chat"} />;
}

export default function Home({searchParams}:{searchParams:Promise<{tab?:string}>}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-zinc-950 p-6 text-zinc-400">
          Түр хүлээнэ үү…
        </main>
      }
    >
      <DashboardRoute searchParams={searchParams} />
    </Suspense>
  );
}
