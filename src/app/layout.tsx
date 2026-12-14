import type { Metadata } from "next";
import { AuthProvider } from "@/frontend/AuthContext";
import { Navbar } from "@/frontend/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_APP_NAME ?? "CricPulse Live Scorer",
  description:
    "Cricket Score Tracker built with Next.js, MySQL, and Prisma.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f5f6f4] text-zinc-900 antialiased">
        <AuthProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
