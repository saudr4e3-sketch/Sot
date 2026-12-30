import type { Metadata } from "next";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "جلسة قهوة | مزاد المحنكين وتحدي الصور وتخمين الصور",
  description: "جلسة قهوة: ثلاث ألعاب مع خوياك، مزاد المحنكين وتحدي الصور وتخمين الصور",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
