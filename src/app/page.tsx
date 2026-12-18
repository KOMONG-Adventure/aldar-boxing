import ChildPortal from "@/components/ChildPortal";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import HomeDashboard from "@/components/HomeDashboard";
import { getTeacher } from "@/lib/teacher-auth";
import ParentDashboard from "@/components/ParentDashboard";

async function TeacherDashboard() {
  const teacher = await getTeacher();
  if (!teacher) redirect("/bagsh");
  if (teacher.role === "child") return <ChildPortal />;
  if (teacher.role === "parent") return <ParentDashboard />;
  return <HomeDashboard canManageFinance={teacher.role === "super_admin"} />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-zinc-950 p-6 text-zinc-400">
          Түр хүлээнэ үү…
        </main>
      }
    >
      <TeacherDashboard />
    </Suspense>
  );
}
