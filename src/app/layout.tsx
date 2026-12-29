import type { Metadata } from "next";
import { Noto_Sans_Tamil, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const notoSansTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-tamil",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NK Wedding Hall - Admin Dashboard",
  description:
    "Booking, Customer, Manual Payment, Hall Availability & Business Analytics Management System for NK Wedding Hall (NK1 & NK2).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${notoSansTamil.variable}`}
    >
      <body className="min-h-screen bg-[#f6f8fb] text-slate-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
