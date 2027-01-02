"use client";

import * as React from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { EVENT_TYPES } from "@/config/event-forms";
import { formatDate, getTodayISO } from "@/lib/format";
import type { Booking, EventTypeKey, HallCode } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface PvrAvailabilitySearchProps {
  bookings: Booking[];
  onBookNow: (params: {
    eventType: EventTypeKey;
    hall: HallCode;
    eventDate: string;
  }) => void;
}

export function PvrAvailabilitySearch({
  bookings,
  onBookNow,
}: PvrAvailabilitySearchProps) {
  const todayIso = getTodayISO();
  const [eventType, setEventType] = React.useState<EventTypeKey>("Hindu Wedding");
  const [hall, setHall] = React.useState<HallCode>("NK1");
  const [eventDate, setEventDate] = React.useState(todayIso);
  const [datePickerOpen, setDatePickerOpen] = React.useState(false);
  const [pickerMonth, setPickerMonth] = React.useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const datePickerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!datePickerOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        datePickerRef.current &&
        !datePickerRef.current.contains(e.target as Node)
      ) {
        setDatePickerOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDatePickerOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [datePickerOpen]);

  const hallBookingByDate = React.useMemo(() => {
    const map = new Map<string, Booking>();
    for (const b of bookings) {
      if (b.hall === hall && b.bookingStatus !== "Cancelled") {
        map.set(b.eventDate, b);
      }
    }
    return map;
  }, [bookings, hall]);

  const pickerYear = pickerMonth.getFullYear();
  const pickerMonthIndex = pickerMonth.getMonth();
  const pickerMonthLabel = pickerMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const pickerCells = React.useMemo(() => {
    const daysInMonth = new Date(pickerYear, pickerMonthIndex + 1, 0).getDate();
    const firstDay = new Date(pickerYear, pickerMonthIndex, 1).getDay();
    const cells: Array<{ day: number | null; iso?: string }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(pickerMonthIndex + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ day: d, iso: `${pickerYear}-${mm}-${dd}` });
    }
    while (cells.length % 7 !== 0) cells.push({ day: null });
    return cells;
  }, [pickerYear, pickerMonthIndex]);

  const selectedBooking = eventDate
    ? hallBookingByDate.get(eventDate)
    : undefined;

  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        {/* Clean Minimal Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-300/80 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-[#0F2942]">
              <CalendarDays className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Hall Availability &amp; Quick Booking
              </h2>
              <p className="text-xs text-slate-500">
                Select event type, hall, and date to check live availability
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Real-time overlap validation
          </span>
        </div>

        {/* Clean 4-column Filter Grid */}
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Event Type
            </label>
            <div className="relative">
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventTypeKey)}
                className="h-10 w-full appearance-none rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-sm text-slate-900 transition-colors focus:border-[#0F2942] focus:outline-none"
              >
                {EVENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Hall
            </label>
            <div className="relative">
              <select
                value={hall}
                onChange={(e) => {
                  setHall(e.target.value as HallCode);
                }}
                className="h-10 w-full appearance-none rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-sm text-slate-900 transition-colors focus:border-[#0F2942] focus:outline-none"
              >
                {(["NK1", "NK2"] as HallCode[]).map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div className="relative md:col-span-3" ref={datePickerRef}>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Event Date
            </label>
            <button
              type="button"
              onClick={() => setDatePickerOpen((prev) => !prev)}
              className="flex h-10 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-300 focus:border-[#0F2942] focus:outline-none cursor-pointer"
            >
              <span className="tabular-nums">
                {eventDate ? formatDate(eventDate) : "Select date"}
              </span>
              <CalendarDays className="h-4 w-4 text-slate-400" />
            </button>

            {datePickerOpen && (
              <div className="absolute top-full left-0 z-30 mt-1.5 w-72 max-w-[calc(100vw-3rem)] rounded-xl border border-slate-300 bg-white p-3 shadow-lg">
                <div className="mb-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setPickerMonth(new Date(pickerYear, pickerMonthIndex - 1, 1))
                    }
                    className="rounded-md p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-semibold text-slate-900">
                    {pickerMonthLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPickerMonth(new Date(pickerYear, pickerMonthIndex + 1, 1))
                    }
                    className="rounded-md p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold text-slate-400">
                  {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                    <div key={d} className="py-1">
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {pickerCells.map((cell, idx) => {
                    if (!cell.day || !cell.iso) {
                      return <div key={`empty-${idx}`} className="h-8" />;
                    }
                    const booking = hallBookingByDate.get(cell.iso);
                    const isPast = cell.iso < todayIso;
                    const isSelected = cell.iso === eventDate;
                    const isHold = booking?.bookingStatus === "Hold";
                    const isBooked = Boolean(booking && !isHold);

                    let cellClass =
                      "bg-white text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer";
                    if (isPast) {
                      cellClass =
                        "bg-slate-50 text-slate-300 cursor-not-allowed";
                    } else if (isBooked) {
                      cellClass =
                        "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer";
                    } else if (isHold) {
                      cellClass =
                        "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer";
                    }

                    if (isSelected && !isPast) {
                      cellClass += " ring-2 ring-[#0F2942] font-semibold";
                    }

                    const titleText = isPast
                      ? "Past date"
                      : booking
                        ? `${isHold ? "Hold" : "Booked"}: ${booking.eventName} (${booking.customerName})`
                        : `${hall} Available`;

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={isPast}
                        title={titleText}
                        onClick={() => {
                          if (!cell.iso || isPast) return;
                          setEventDate(cell.iso);
                          setDatePickerOpen(false);
                        }}
                        className={`relative flex h-8 items-center justify-center rounded-md text-xs tabular-nums transition-colors ${cellClass}`}
                      >
                        {cell.day}
                        {!isPast && (isBooked || isHold) && (
                          <span
                            className={`absolute bottom-0.5 h-1 w-1 rounded-full ${
                              isHold ? "bg-amber-500" : "bg-rose-500"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-end md:col-span-2">
            <Button
              type="button"
              variant="primary"
              className="h-10 w-full rounded-lg"
              title={
                selectedBooking
                  ? `${hall} is ${selectedBooking.bookingStatus} on ${formatDate(eventDate)}`
                  : `Book ${hall}`
              }
              onClick={() =>
                onBookNow({
                  eventType,
                  hall,
                  eventDate,
                })
              }
              disabled={!eventDate || Boolean(selectedBooking)}
            >
              Book
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
