"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CoachButton({ matchId }: { matchId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function coach() {
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch(`/api/matches/${matchId}/coach`, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json()) as { error?: string };
        setError(body.error ?? "코칭을 받지 못했습니다.");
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
    <div className="coach-request">
      <button type="button" onClick={coach} disabled={busy}>
        {busy ? "분석 중… (30초쯤 걸릴 수 있어요)" : "AI 코칭 받기"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
