import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LoL Coach",
  description: "개인용 리그 오브 레전드 통계 + AI 코치",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
