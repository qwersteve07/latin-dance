import { useEffect, useState } from "react";
import { segClass } from "./styles";
import ChipButton from "./ChipButton";

type Period = { id: string; name: string; hours: number[] };

const START_PERIODS: Period[] = [
  { id: "morning", name: "早上", hours: [6, 7, 8, 9, 10, 11] },
  { id: "afternoon", name: "下午", hours: [12, 13, 14, 15, 16, 17] },
  { id: "evening", name: "晚上", hours: [18, 19, 20, 21, 22, 23] },
];
const END_PERIODS: Period[] = [
  { id: "afternoon", name: "下午", hours: [12, 13, 14, 15, 16, 17] },
  { id: "evening", name: "晚上", hours: [18, 19, 20, 21, 22, 23] },
  { id: "late", name: "深夜（隔天）", hours: [0, 1, 2, 3, 4, 5] },
];
const MINUTES = [0, 15, 30, 45];
const DURATIONS = [2, 2.5, 3, 3.5, 4, 4.5];

const pad = (n: number) => String(n).padStart(2, "0");
export const toMinutes = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const fromMinutes = (mins: number) => `${pad(Math.floor((mins % 1440) / 60))}:${pad(mins % 60)}`;
export const durationMinutes = (startAt: string, endAt: string) => {
  const s = toMinutes(startAt);
  const e = toMinutes(endAt);
  if (s === null || e === null) return null;
  return e > s ? e - s : e + 1440 - s;
};
export const formatEnd = (startAt: string, endAt: string) => {
  const s = toMinutes(startAt);
  const e = toMinutes(endAt);
  if (e === null) return "";
  return s !== null && e <= s ? `${endAt} 隔天` : endAt;
};

const periodOf = (periods: Period[], t: string, fallback: string) => {
  const mins = toMinutes(t);
  if (mins === null) return fallback;
  return periods.find((p) => p.hours.includes(Math.floor(mins / 60)))?.id || fallback;
};

function HourMinuteGrid({ periods, value, onChange, defaultPeriod, tone }: {
  periods: Period[];
  value: string;
  onChange: (v: string) => void;
  defaultPeriod: string;
  tone: "light" | "dark";
}) {
  const [period, setPeriod] = useState(() => periodOf(periods, value, defaultPeriod));
  useEffect(() => {
    if (value) setPeriod(periodOf(periods, value, defaultPeriod));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const mins = toMinutes(value);
  const hour = mins === null ? null : Math.floor(mins / 60);
  const minute = mins === null ? null : mins % 60;
  const hours = periods.find((p) => p.id === period)!.hours;

  return (
    <div className="flex flex-col gap-2.5">
      <div className={`flex gap-1 self-start rounded-[10px] p-1 ${tone === "light" ? "bg-[var(--se-muted)]" : "bg-[var(--se-muted-2)]"}`}>
        {periods.map((p) => (
          <button type="button" key={p.id} className={segClass(period === p.id)} onClick={() => setPeriod(p.id)}>{p.name}</button>
        ))}
      </div>
      <div className="grid grid-cols-6 gap-2 max-sm:grid-cols-3">
        {hours.map((h) => (
          <ChipButton key={h} on={hour === h} px={0} onClick={() => onChange(`${pad(h)}:${pad(minute ?? 0)}`)}>{h} 點</ChipButton>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {MINUTES.map((m) => (
          <ChipButton key={m} on={minute === m} px={0} onClick={() => onChange(`${pad(hour ?? hours[0])}:${pad(m)}`)}>:{pad(m)}</ChipButton>
        ))}
      </div>
    </div>
  );
}

export function StartTimePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <HourMinuteGrid periods={START_PERIODS} value={value} onChange={onChange} defaultPeriod="afternoon" tone="light" />;
}

export function EndTimePicker({ startAt, value, onChange }: { startAt: string; value: string; onChange: (v: string) => void }) {
  const start = toMinutes(startAt);
  const dur = durationMinutes(startAt, value);
  const matchesDuration = dur !== null && DURATIONS.includes(dur / 60);
  const [mode, setMode] = useState<"duration" | "custom">(value && !matchesDuration ? "custom" : "duration");
  useEffect(() => {
    if (value && !matchesDuration) setMode("custom");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-1 self-start rounded-[10px] bg-[var(--se-muted)] p-1">
        <button type="button" className={segClass(mode === "duration")} onClick={() => setMode("duration")}>選長度</button>
        <button type="button" className={segClass(mode === "custom")} onClick={() => setMode("custom")}>自訂結束時間</button>
      </div>
      {mode === "duration" ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-6 gap-2 max-sm:grid-cols-3">
            {DURATIONS.map((d) => {
              const end = start === null ? null : start + d * 60;
              return (
                <ChipButton
                  key={d}
                  on={dur === d * 60}
                  disabled={end === null}
                  h="auto"
                  px={0}
                  py={6}
                  onClick={() => end !== null && onChange(fromMinutes(end))}
                >
                  <span className="flex flex-col items-center gap-0.5 leading-tight">
                    <span className="text-xs font-normal opacity-75">{d} 小時</span>
                    <span className="text-[15px] font-bold">{end === null ? "--:--" : fromMinutes(end) + (end >= 1440 ? " 隔天" : "")}</span>
                  </span>
                </ChipButton>
              );
            })}
          </div>
          <div className="text-[13px] text-[var(--se-text-3)]">{start === null ? "先選開始時間，結束時間會依長度算好。" : "依開始時間算好結束時間，過午夜會標「隔天」。"}</div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 rounded-xl bg-[var(--se-subtle)] p-3.5">
          <HourMinuteGrid periods={END_PERIODS} value={value} onChange={onChange} defaultPeriod="evening" tone="dark" />
          <div className="text-[13px] text-[var(--se-text-3)]">「深夜」是隔天凌晨 0–5 點，給跳到很晚的場次用。</div>
        </div>
      )}
    </div>
  );
}
