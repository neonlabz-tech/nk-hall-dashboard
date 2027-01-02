"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getTodayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Booking, HallCode } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface HallAvailabilityCalendarProps {
  hall: HallCode;
  bookings: Booking[];
  onSelectBookedDate: (booking: Booking) => void;
  onSelectAvailableDate: (hall: HallCode, eventDate: string) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function HallAvailabilityCalendar({
  hall,
  bookings,
  onSelectBookedDate,
  onSelectAvailableDate,
}: HallAvailabilityCalendarProps) {
  const [viewDate, setViewDate] = React.useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const todayIso = getTodayISO();
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const bookingByDate = React.useMemo(() => {
    const map = new Map<string, Booking>();
    for (const b of bookings) {
      if (b.hall === hall && b.bookingStatus !== "Cancelled") {
        map.set(b.eventDate, b);
      }
    }
    return map;
  }, [bookings, hall]);

  const monthLabel = viewDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const cells: Array<{ day: number | null; iso?: string }> = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month + 1).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    cells.push({ day: d, iso: `${year}-${mm}-${dd}` });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null });
  }

  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  let bookedCount = 0;
  let holdCount = 0;
  for (const [iso, b] of bookingByDate.entries()) {
    if (iso.startsWith(monthPrefix)) {
      if (b.bookingStatus === "Hold") holdCount++;
      else bookedCount++;
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-col gap-3 space-y-0 bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <span className="inline-flex h-6 items-center rounded-md bg-[#0F2942] px-2 text-[11px] font-semibold tracking-wide text-white">
              {hall}
            </span>
            <span>{hall} Availability Calendar</span>
          </CardTitle>
          <p className="mt-1 text-[11px] text-slate-500">
            {bookedCount} booked &bull; {holdCount} on hold &bull; Click any available date to book {hall}
          </p>
        </div>

        <div className="flex w-full items-center justify-between gap-1 rounded-lg border border-slate-300 bg-white p-0.5 sm:w-auto">
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month - 1, 1))}
            className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[110px] text-center text-xs font-semibold text-slate-800">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month + 1, 1))}
            className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </CardHeader>

      <CardContent className="p-4">
        <div className="overflow-hidden rounded-lg border border-slate-300">
          <div className="grid grid-cols-7 border-b border-slate-300 bg-slate-50 text-center text-[11px] font-semibold text-slate-500">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-2">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-px bg-slate-200/80">
            {cells.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                const isTrailingEmpty = idx >= firstDayOfWeek + daysInMonth;
                return (
                  <div
                    key={`empty-${idx}`}
                    className={cn(
                      "h-14",
                      isTrailingEmpty ? "bg-white" : "bg-slate-50/60"
                    )}
                  />
                );
              }

              const booking = bookingByDate.get(cell.iso);
              const isPast = cell.iso < todayIso;
              const isToday = cell.iso === todayIso;
              const isAvailableFuture = !booking && !isPast;

              let cellBg =
                "bg-white text-slate-800 hover:bg-emerald-50/70 cursor-pointer";
              let statusText = "Available";
              let statusBadgeClass = "text-emerald-700 font-medium";

              if (booking) {
                if (booking.bookingStatus === "Hold") {
                  cellBg =
                    "bg-amber-50 text-amber-950 hover:bg-amber-100/80 cursor-pointer";
                  statusText = "Hold";
                  statusBadgeClass =
                    "rounded bg-amber-500/15 px-1 text-amber-800 font-semibold";
                } else {
                  cellBg =
                    "bg-rose-50 text-rose-950 hover:bg-rose-100/80 cursor-pointer";
                  statusText = "Booked";
                  statusBadgeClass =
                    "rounded bg-rose-500/15 px-1 text-rose-700 font-semibold";
                }
              } else if (isPast) {
                cellBg = "bg-slate-50/90 text-slate-400";
                statusText = "";
                statusBadgeClass = "";
              }

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={!booking && isPast}
                  onClick={() => {
                    if (booking) {
                      onSelectBookedDate(booking);
                    } else if (isAvailableFuture && cell.iso) {
                      onSelectAvailableDate(hall, cell.iso);
                    }
                  }}
                  title={
                    booking
                      ? `${cell.iso} (${hall}) - Already ${booking.bookingStatus}: ${booking.customerName} (Click to view details)`
                      : isPast
                        ? `${cell.iso} - Past date`
                        : `${cell.iso} (${hall}) - Available (Click to book ${hall} on this date)`
                  }
                  className={cn(
                    "relative flex h-14 flex-col items-start justify-between p-1.5 text-left transition-colors disabled:cursor-default",
                    cellBg,
                    isToday && "ring-2 ring-inset ring-[#0F2942]"
                  )}
                >
                  <span
                    className={cn(
                      "text-xs font-semibold tabular-nums leading-none",
                      isToday && "text-[#0F2942]"
                    )}
                  >
                    {cell.day}
                  </span>

                  {statusText ? (
                    <span
                      className={cn(
                        "text-[10px] leading-tight truncate max-w-full",
                        statusBadgeClass
                      )}
                    >
                      {statusText}
                    </span>
                  ) : (
                    <span className="h-1 w-1 rounded-full bg-slate-300" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-emerald-500" />
              Available (Click to book)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-rose-500" />
              Booked (Click to view)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-amber-500" />
              Hold
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-slate-300" />
              Past
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
