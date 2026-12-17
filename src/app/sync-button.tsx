"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface SyncState {
  busy: boolean;
  message?: string;
  error?: boolean;
}

export function SyncButton() {
  const router = useRouter();
  const [state, setState] = useState<SyncState>({ busy: false });

  async function sync() {
    setState({ busy: true });
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const body = (await res.json()) as { newMatches?: number; error?: string };
      if (!res.ok) {
        setState({ busy: false, error: true, message: body.error ?? "동기화에 실패했습니다." });
        return;
      }
      setState({ busy: false, message: `새 경기 ${body.newMatches}판을 받았습니다.` });
      router.refresh();
    } catch {
      setState({ busy: false, error: true, message: "서버에 연결할 수 없습니다." });
    }
  }

  return (
    <div className="sync">
      <button type="button" onClick={sync} disabled={state.busy}>
        {state.busy ? "동기화 중…" : "동기화"}
      </button>
      {state.message && (
        <p role={state.error ? "alert" : "status"} className={state.error ? "error" : "muted"}>
          {state.message}
        </p>
      )}
    </div>
  );
}
