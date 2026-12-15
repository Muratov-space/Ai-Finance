import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Hamyon AI — Shaxsiy moliya va AI tahlil",
  description:
    "Tauri 2.0 Android va veb uchun shaxsiy daromad-xarajat boshqaruvi, OpenRouter Nemotron AI tahlili va doimiy to'lov push eslatmalari.",
  icons: {
    icon: "/images/app-icon.png",
    apple: "/images/app-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" className={plusJakarta.variable}>
      <body className="font-sans bg-slate-50 text-slate-900 antialiased overflow-x-hidden selection:bg-emerald-100 selection:text-emerald-900">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
