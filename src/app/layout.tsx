import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "LoL Coach",
  description: "개인용 리그 오브 레전드 통계 + AI 코치",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <nav className="top-nav" aria-label="메뉴">
          <Link href="/">경기</Link>
          <Link href="/stats">통계</Link>
          <Link href="/weekly">주간 리포트</Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
