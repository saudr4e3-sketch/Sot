import type { Metadata } from "next";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "مزاد المحنكين | زايد واخطف النجوم",
  description: "مزاد لاعبين 1 ضد 1: زايد بذكاء، القوة مخفية، والمحاكاة النهائية تحسمها",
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
