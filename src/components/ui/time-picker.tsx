"use client";

import * as React from "react";
import { X } from "lucide-react";

const HOURS = [
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12",
];

const BASE_MINUTES = ["00", "15", "30", "45"];

interface ParsedTime {
  hour: string;
  minute: string;
  period: "AM" | "PM";
}

function parseTimeString(value?: string): ParsedTime | null {
  if (!value) return null;
  const match = value.trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return null;
  const hNum = Math.min(12, Math.max(1, Number(match[1]) || 12));
  const mNum = Math.min(59, Math.max(0, Number(match[2]) || 0));
  const period = match[3].toUpperCase() === "PM" ? "PM" : "AM";
  return {
    hour: String(hNum).padStart(2, "0"),
    minute: String(mNum).padStart(2, "0"),
    period,
  };
}

function formatTimeParts(t: ParsedTime): string {
  return `${t.hour}:${t.minute} ${t.period}`;
}

function addHoursToTime(t: ParsedTime, hoursToAdd: number): ParsedTime {
  let h24 = Number(t.hour) % 12;
  if (t.period === "PM") h24 += 12;
  const next24 = (h24 + hoursToAdd) % 24;
  const nextPeriod: "AM" | "PM" = next24 >= 12 ? "PM" : "AM";
  const next12 = next24 % 12 === 0 ? 12 : next24 % 12;
  return {
    hour: String(next12).padStart(2, "0"),
    minute: t.minute,
    period: nextPeriod,
  };
}

interface TimePickerProps {
  value: string;
  onChange: (formatted: string) => void;
  ariaLabel?: string;
}

export function TimePicker({ value, onChange, ariaLabel }: TimePickerProps) {
  const parsed = parseTimeString(value);
  const hour = parsed?.hour ?? "";
  const minute = parsed?.minute ?? "";
  const period = parsed?.period ?? "";

  const minuteOptions =
    minute && !BASE_MINUTES.includes(minute)
      ? [...BASE_MINUTES, minute].sort()
      : BASE_MINUTES;

  function updatePart(next: Partial<ParsedTime>) {
    const h = next.hour ?? (hour || "09");
    const m = next.minute ?? (minute || "00");
    const p = next.period ?? (period || "AM");
    onChange(formatTimeParts({ hour: h, minute: m, period: p }));
  }

  return (
    <div
      className="flex h-9 w-full items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-xs"
      aria-label={ariaLabel}
    >
      <select
        value={hour}
        onChange={(e) => {
          if (!e.target.value) {
            onChange("");
            return;
          }
          updatePart({ hour: e.target.value });
        }}
        className="min-w-0 flex-1 bg-transparent py-1 text-xs font-medium text-slate-800 focus:outline-none tabular-nums"
        aria-label="Hour"
      >
        <option value="">HH</option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span className="text-slate-400">:</span>
      <select
        value={minute}
        onChange={(e) => {
          if (!e.target.value) {
            onChange("");
            return;
          }
          updatePart({ minute: e.target.value });
        }}
        className="min-w-0 flex-1 bg-transparent py-1 text-xs font-medium text-slate-800 focus:outline-none tabular-nums"
        aria-label="Minute"
      >
        <option value="">MM</option>
        {minuteOptions.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <select
        value={period}
        onChange={(e) => {
          if (!e.target.value) {
            onChange("");
            return;
          }
          updatePart({ period: e.target.value as "AM" | "PM" });
        }}
        className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-[#0F2942] focus:outline-none"
        aria-label="AM or PM"
      >
        <option value="">--</option>
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          title="Clear time"
          aria-label="Clear time"
          className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

interface TimeRangePickerProps {
  value: string;
  onChange: (formattedRange: string) => void;
  autoDurationHours?: number;
}

export function TimeRangePicker({
  value,
  onChange,
  autoDurationHours,
}: TimeRangePickerProps) {
  const parts = value ? value.split(/\s*-\s*/) : [];
  const startVal = parts[0] ?? "";
  const endVal = parts[1] ?? "";

  function handleStartChange(nextStart: string) {
    if (!nextStart) {
      onChange("");
      return;
    }
    if (autoDurationHours && !endVal) {
      const parsedStart = parseTimeString(nextStart);
      if (parsedStart) {
        const autoEnd = formatTimeParts(
          addHoursToTime(parsedStart, autoDurationHours)
        );
        onChange(`${nextStart} - ${autoEnd}`);
        return;
      }
    }
    onChange(endVal ? `${nextStart} - ${endVal}` : nextStart);
  }

  function handleEndChange(nextEnd: string) {
    if (!nextEnd) {
      onChange(startVal);
      return;
    }
    onChange(startVal ? `${startVal} - ${nextEnd}` : nextEnd);
  }

  return (
    <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[1fr_auto_1fr]">
      <TimePicker
        value={startVal}
        onChange={handleStartChange}
        ariaLabel="Start time"
      />
      <span className="text-center text-[11px] font-semibold text-slate-400">
        to
      </span>
      <TimePicker
        value={endVal}
        onChange={handleEndChange}
        ariaLabel="End time"
      />
    </div>
  );
}
