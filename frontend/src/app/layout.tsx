import type { Metadata } from "next";
import "@/styles/globals.css";
import PlatformChrome from "@/components/PlatformChrome";

export const metadata: Metadata = {
  title: "جلسة حنكة | ألعاب الجمعات",
  description: "جلسة حنكة: مزاد وحروف وشنكرة وفيود وصور وفنية ومحتال وتحنيكة مع خوياك",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}<PlatformChrome /></body>
    </html>
  );
}
