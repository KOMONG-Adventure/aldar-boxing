import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./glass.css";
import { RestoreAppearance } from "@/components/AppearanceControl";
import { ClubWorker } from "@/components/ClubInstall";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ALDAR BOXING CLUB",
  description: "ALDAR Boxing клубын бүртгэл, хуваарь, ирц",
  appleWebApp: { capable: true, title: "Aldar Boxing", statusBarStyle: "default" },
  icons: { apple: "/aldar-180.png", icon: "/aldar-192.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="mn"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><RestoreAppearance /><ClubWorker />{children}</body>
    </html>
  );
}
