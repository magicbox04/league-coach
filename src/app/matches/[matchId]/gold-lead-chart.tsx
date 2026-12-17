"use client";

import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GoldPoint } from "@/lib/metrics";

export function GoldLeadChart({ data, hasOpponent }: { data: GoldPoint[]; hasOpponent: boolean }) {
  return (
    <div className="chart" aria-label="골드 리드 그래프">
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="minute" type="number" domain={[0, "dataMax"]} unit="분" tick={{ fill: "var(--muted)" }} />
          <YAxis tick={{ fill: "var(--muted)" }} width={56} />
          <Tooltip
            formatter={(value) => Number(value).toLocaleString("ko-KR")}
            labelFormatter={(minute) => `${minute}분`}
            contentStyle={{ background: "var(--bg)", borderColor: "var(--border)" }}
          />
          <Legend />
          <ReferenceLine y={0} stroke="var(--muted)" />
          <Line name="팀 골드 차이" dataKey="teamGoldDiff" stroke="var(--win)" dot={false} strokeWidth={2} />
          {hasOpponent && (
            <Line name="라인 상대 골드 차이" dataKey="laneGoldDiff" stroke="var(--accent)" dot={false} strokeWidth={2} />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
