"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** AI 분석 API를 POST로 부르고, 끝나면 화면을 새로 고친다. 실패하면 이유를 보여 준다. */
export function AiRequestButton({ url, label }: { url: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function request() {
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch(url, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json()) as { error?: string };
        setError(body.error ?? "AI 분석을 받지 못했습니다.");
        return;
      }
      router.refresh();
    } catch {
      setError("서버에 연결할 수 없습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ai-request">
      <button type="button" onClick={request} disabled={busy}>
        {busy ? "분석 중… (30초쯤 걸릴 수 있어요)" : label}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
