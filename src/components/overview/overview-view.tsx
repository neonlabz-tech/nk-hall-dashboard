"use client";

import * as React from "react";
import {
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Eye,
  Search,
  Wallet,
} from "lucide-react";
import { formatCurrency, formatDate, getTodayISO } from "@/lib/format";
import type {
  Booking,
  EventCategoryConfig,
  EventTypeKey,
  HallCode,
} from "@/types";
import {
  Badge,
  getBookingStatusVariant,
  getPaymentStatusVariant,
} from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { BookingDetailsModal } from "@/components/bookings/booking-details-modal";
import { TamilBookingFormModal } from "@/components/bookings/tamil-booking-form-modal";
import { HallAvailabilityCalendar } from "@/components/overview/hall-availability-calendar";
import { PvrAvailabilitySearch } from "@/components/overview/pvr-availability-search";

export function OverviewView() {
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [eventConfigs, setEventConfigs] = React.useState<EventCategoryConfig[]>(
    []
  );
  const [loading, setLoading] = React.useState(true);

  const [search, setSearch] = React.useState("");
  const [hallFilter, setHallFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");

  const [detailsBookingId, setDetailsBookingId] = React.useState<string | null>(
    null
  );
  const [bookingModalState, setBookingModalState] = React.useState<{
    open: boolean;
    eventType: EventTypeKey;
    hall: HallCode;
    eventDate: string;
  }>({
    open: false,
    eventType: "Tamil Wedding",
    hall: "NK1",
    eventDate: getTodayISO(),
  });

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bookings");
      if (!res.ok) return;
      const data = (await res.json()) as {
        bookings: Booking[];
        eventConfigs: EventCategoryConfig[];
      };
      setBookings(data.bookings);
      setEventConfigs(data.eventConfigs);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const todayIso = getTodayISO();

  const stats = React.useMemo(() => {
    const active = bookings.filter((b) => b.bookingStatus !== "Cancelled");
    const totalBookings = bookings.length;
    const upcomingEvents = active.filter((b) => b.eventDate >= todayIso).length;
    const confirmedBookings = bookings.filter(
      (b) => b.bookingStatus === "Confirmed"
    ).length;
    const pendingBookings = bookings.filter(
      (b) => b.bookingStatus === "Pending"
    ).length;
    const totalPaymentsCollected = bookings.reduce(
      (sum, b) => sum + b.totalPaid,
      0
    );
    const outstandingBalances = active.reduce(
      (sum, b) => sum + b.remainingBalance,
      0
    );

    return [
      {
        label: "Total Bookings",
        value: String(totalBookings),
        meta: `${active.length} active reservations`,
        icon: CalendarCheck,
      },
      {
        label: "Upcoming Events",
        value: String(upcomingEvents),
        meta: "Scheduled ahead",
        icon: CalendarClock,
      },
      {
        label: "Confirmed Bookings",
        value: String(confirmedBookings),
        meta: `${totalBookings ? Math.round((confirmedBookings / totalBookings) * 100) : 0}% confirmation rate`,
        icon: CheckCircle2,
      },
      {
        label: "Pending Bookings",
        value: String(pendingBookings),
        meta: "Awaiting confirmation",
        icon: Clock3,
      },
      {
        label: "Payments Collected",
        value: formatCurrency(totalPaymentsCollected),
        meta: "Recorded collections",
        icon: Wallet,
        accent: "text-emerald-700",
      },
      {
        label: "Outstanding Balances",
        value: formatCurrency(outstandingBalances),
        meta: "Across active bookings",
        icon: AlertCircle,
        accent: "text-amber-700",
      },
    ];
  }, [bookings, todayIso]);

  const upcomingRows = React.useMemo(() => {
    return bookings
      .filter((b) => b.eventDate >= todayIso && b.bookingStatus !== "Cancelled")
      .filter((b) => {
        if (hallFilter && b.hall !== hallFilter) return false;
        if (statusFilter && b.bookingStatus !== statusFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            b.id.toLowerCase().includes(q) ||
            b.eventName.toLowerCase().includes(q) ||
            b.customerName.toLowerCase().includes(q) ||
            b.eventType.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
      .slice(0, 5);
  }, [bookings, todayIso, hallFilter, statusFilter, search]);

  return (
    <div className="space-y-6">
      {/* Unified Executive KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">
                    {stat.label}
                  </p>
                  <Icon className="h-4 w-4 text-slate-400" />
                </div>
                <p
                  className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
                    stat.accent ?? "text-slate-900"
                  }`}
                >
                  {loading ? "-" : stat.value}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">{stat.meta}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Clean Hall Availability Search */}
      <PvrAvailabilitySearch
        bookings={bookings}
        onBookNow={({ eventType, hall, eventDate }) =>
          setBookingModalState({
            open: true,
            eventType,
            hall,
            eventDate,
          })
        }
      />

      {/* Separate NK1 and NK2 Availability Calendars */}
      <div className="grid gap-6 xl:grid-cols-2">
        <HallAvailabilityCalendar
          hall="NK1"
          bookings={bookings}
          onSelectBookedDate={(b) => setDetailsBookingId(b.id)}
          onSelectAvailableDate={(selectedHall, selectedDate) =>
            setBookingModalState({
              open: true,
              eventType: "Tamil Wedding",
              hall: selectedHall,
              eventDate: selectedDate,
            })
          }
        />
        <HallAvailabilityCalendar
          hall="NK2"
          bookings={bookings}
          onSelectBookedDate={(b) => setDetailsBookingId(b.id)}
          onSelectAvailableDate={(selectedHall, selectedDate) =>
            setBookingModalState({
              open: true,
              eventType: "Tamil Wedding",
              hall: selectedHall,
              eventDate: selectedDate,
            })
          }
        />
      </div>

      {/* Current & Upcoming Events Table */}
      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Current &amp; Upcoming Events</CardTitle>
            <p className="text-xs text-slate-500">
              Active reservations scheduled from today onward across NK1 &amp; NK2
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, event, client..."
                className="h-8 rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <Select
              value={hallFilter}
              onChange={(e) => setHallFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#0F2942] focus:outline-none"
            >
              <option value="">All Halls</option>
              <option value="NK1">NK1</option>
              <option value="NK2">NK2</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#0F2942] focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Pending">Pending</option>
              <option value="Hold">Hold</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                  <th className="px-5 py-3">Booking ID</th>
                  <th className="px-4 py-3">Event Name</th>
                  <th className="px-4 py-3">Event Type</th>
                  <th className="px-4 py-3">Hall</th>
                  <th className="px-4 py-3">Event Date</th>
                  <th className="px-4 py-3">Event Time</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-5 py-10 text-center text-slate-400"
                    >
                      Loading upcoming events...
                    </td>
                  </tr>
                ) : upcomingRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-5 py-10 text-center text-slate-400"
                    >
                      No upcoming events match your filter.
                    </td>
                  </tr>
                ) : (
                  upcomingRows.map((b) => (
                    <tr
                      key={b.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-3.5 font-medium text-slate-900 tabular-nums">
                        {b.id}
                      </td>
                      <td className="font-tamil px-4 py-3.5 font-medium text-slate-800">
                        {b.eventName}
                      </td>
                      <td className="px-4 py-3.5 text-slate-500">
                        {b.eventType}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="gold">{b.hall}</Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-700 tabular-nums">
                        {formatDate(b.eventDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                        {b.eventTime}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          dot
                          variant={getPaymentStatusVariant(b.paymentStatus)}
                        >
                          {b.paymentStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          dot
                          variant={getBookingStatusVariant(b.bookingStatus)}
                        >
                          {b.bookingStatus}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDetailsBookingId(b.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <TamilBookingFormModal
        open={bookingModalState.open}
        onClose={() =>
          setBookingModalState((prev) => ({ ...prev, open: false }))
        }
        eventConfigs={eventConfigs}
        initialEventType={bookingModalState.eventType}
        initialHall={bookingModalState.hall}
        initialDate={bookingModalState.eventDate}
        onSaved={() => loadData()}
      />

      <BookingDetailsModal
        bookingId={detailsBookingId}
        onClose={() => setDetailsBookingId(null)}
      />
    </div>
  );
}
