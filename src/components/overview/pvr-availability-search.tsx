"use client";

import * as React from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Search,
  XCircle,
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
  const [eventType, setEventType] = React.useState<EventTypeKey>("Tamil Wedding");
  const [hall, setHall] = React.useState<HallCode>("NK1");
  const [eventDate, setEventDate] = React.useState(todayIso);
  const [checking, setChecking] = React.useState(false);
  const [result, setResult] = React.useState<{
    checkedKey: string;
    available: boolean;
    status: "Available" | "Booked" | "Hold";
    conflictingBooking?: Booking;
  } | null>(null);

  const quickAvailableDates = React.useMemo(() => {
    const blocked = new Set(
      bookings
        .filter((b) => b.hall === hall && b.bookingStatus !== "Cancelled")
        .map((b) => b.eventDate)
    );
    const dates: string[] = [];
    const cursor = new Date(`${todayIso}T00:00:00`);
    let guard = 0;
    while (dates.length < 6 && guard < 60) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      const iso = `${y}-${m}-${d}`;
      if (!blocked.has(iso)) {
        dates.push(iso);
      }
      cursor.setDate(cursor.getDate() + 1);
      guard++;
    }
    return dates;
  }, [bookings, hall, todayIso]);

  async function checkAvailability(targetHall = hall, targetDate = eventDate) {
    if (!targetDate) return;
    setChecking(true);
    try {
      const res = await fetch(
        `/api/availability?hall=${encodeURIComponent(targetHall)}&date=${encodeURIComponent(targetDate)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        available: boolean;
        status: "Available" | "Booked" | "Hold";
        conflictingBooking?: Booking;
      };
      setResult({
        checkedKey: `${targetHall}-${targetDate}`,
        ...data,
      });
    } finally {
      setChecking(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        {/* Clean Minimal Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0F2942]">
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
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as EventTypeKey)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 transition-colors focus:border-[#0F2942] focus:outline-none"
            >
              {EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Hall
            </label>
            <div className="grid h-10 grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 p-1">
              {(["NK1", "NK2"] as HallCode[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setHall(h);
                    setResult(null);
                  }}
                  className={`rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    hall === h
                      ? "bg-[#0F2942] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Event Date
            </label>
            <input
              type="date"
              min={todayIso}
              value={eventDate}
              onChange={(e) => {
                setEventDate(e.target.value);
                setResult(null);
              }}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <Button
              type="button"
              variant="primary"
              className="h-10 w-full rounded-lg"
              onClick={() => checkAvailability()}
              disabled={checking || !eventDate}
            >
              <Search className="h-3.5 w-3.5" />
              {checking ? "Checking..." : "Check"}
            </Button>
          </div>
        </div>

        {/* Subtle Available Date Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-slate-500">
            Next open dates ({hall}):
          </span>
          {quickAvailableDates.map((iso) => (
            <button
              key={iso}
              type="button"
              onClick={() => {
                setEventDate(iso);
                checkAvailability(hall, iso);
              }}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                eventDate === iso
                  ? "border-[#0F2942] bg-[#0F2942] text-white"
                  : "border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-slate-900"
              }`}
            >
              {formatDate(iso)}
            </button>
          ))}
        </div>

        {/* Clean Status Result Bar */}
        {result && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 ${
              result.available
                ? "border-emerald-200 bg-emerald-50/60 text-slate-900"
                : "border-rose-200 bg-rose-50/60 text-slate-900"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {result.available ? (
                <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="h-4.5 w-4.5 shrink-0 text-rose-600" />
              )}
              <div className="text-xs">
                <p className="font-semibold text-slate-900">
                  {result.available
                    ? `${hall} is available on ${formatDate(eventDate)}`
                    : `${hall} is ${result.status} on ${formatDate(eventDate)}`}
                </p>
                <p className="mt-0.5 text-slate-600">
                  {result.available
                    ? `Proceed to open the Tamil booking form for ${eventType}.`
                    : `Reserved by ${result.conflictingBooking?.customerName} (${result.conflictingBooking?.id}). Choose another date or hall.`}
                </p>
              </div>
            </div>

            {result.available && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() =>
                  onBookNow({
                    eventType,
                    hall,
                    eventDate,
                  })
                }
              >
                Book {hall}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
