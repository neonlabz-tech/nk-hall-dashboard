"use client";

import * as React from "react";
import {
  Ban,
  Edit3,
  Eye,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { EVENT_TYPES, isHinduWeddingEventType } from "@/config/event-forms";
import { formatCurrency, formatDate } from "@/lib/format";
import { printNKApplicationForm } from "@/lib/print-booking-form";
import type {
  Booking,
  BookingStatus,
  EventCategoryConfig,
  EventTypeKey,
  HallCode,
  UserRole,
} from "@/types";
import {
  Badge,
  getBookingStatusVariant,
  getPaymentStatusVariant,
} from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PaginationBar, paginateItems } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { BookingDetailsModal } from "@/components/bookings/booking-details-modal";
import { TamilBookingFormModal } from "@/components/bookings/tamil-booking-form-modal";
import { HallAvailabilityCalendar } from "@/components/overview/hall-availability-calendar";
import { PvrAvailabilitySearch } from "@/components/overview/pvr-availability-search";

export function BookingsView({ userRole }: { userRole: UserRole }) {
  const { showToast } = useToast();
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [allBookings, setAllBookings] = React.useState<Booking[]>([]);
  const [eventConfigs, setEventConfigs] = React.useState<EventCategoryConfig[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [quickBookDefaults, setQuickBookDefaults] = React.useState<{
    eventType: EventTypeKey;
    hall: HallCode;
    eventDate: string;
  }>({
    eventType: "Hindu Wedding",
    hall: "NK1",
    eventDate: "",
  });

  // Filters
  const [search, setSearch] = React.useState("");
  const [eventType, setEventType] = React.useState("");
  const [hall, setHall] = React.useState("");
  const [eventDate, setEventDate] = React.useState("");
  const [paymentStatus, setPaymentStatus] = React.useState("");
  const [bookingStatus, setBookingStatus] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);

  // Modals & confirmations
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingBooking, setEditingBooking] = React.useState<Booking | null>(
    null
  );
  const [detailsId, setDetailsId] = React.useState<string | null>(null);
  const [statusConfirm, setStatusConfirm] = React.useState<{
    booking: Booking;
    nextStatus: BookingStatus;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Booking | null>(null);
  const [actionLoading, setActionLoading] = React.useState(false);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [search, eventType, hall, eventDate, paymentStatus, bookingStatus]);

  const resetFilters = () => {
    setSearch("");
    setEventType("");
    setHall("");
    setEventDate("");
    setPaymentStatus("");
    setBookingStatus("");
    setCurrentPage(1);
  };

  const { paginatedItems: paginatedBookings, safePage } = React.useMemo(
    () => paginateItems(bookings, currentPage),
    [bookings, currentPage]
  );

  const loadBookings = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (eventType) params.set("eventType", eventType);
      if (hall) params.set("hall", hall);
      if (eventDate) params.set("eventDate", eventDate);
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      if (bookingStatus) params.set("bookingStatus", bookingStatus);

      const queryStr = params.toString();
      const [res, allRes] = await Promise.all([
        fetch(`/api/bookings?${queryStr}`),
        queryStr ? fetch("/api/bookings") : Promise.resolve(null),
      ]);
      if (!res.ok) return;
      const data = (await res.json()) as {
        bookings: Booking[];
        eventConfigs: EventCategoryConfig[];
      };
      setBookings(data.bookings);
      setEventConfigs(data.eventConfigs);
      if (allRes && allRes.ok) {
        const allData = (await allRes.json()) as { bookings: Booking[] };
        setAllBookings(allData.bookings);
      } else {
        setAllBookings(data.bookings);
      }
    } finally {
      setLoading(false);
    }
  }, [search, eventType, hall, eventDate, paymentStatus, bookingStatus]);

  React.useEffect(() => {
    const t = setTimeout(loadBookings, 150);
    return () => clearTimeout(t);
  }, [loadBookings]);

  async function confirmStatusUpdate() {
    if (!statusConfirm) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/bookings/${statusConfirm.booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingStatus: statusConfirm.nextStatus }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to update booking status.", "error");
        return;
      }
      showToast(
        `Booking ${statusConfirm.booking.id} marked as ${statusConfirm.nextStatus}.`,
        "success"
      );
      setStatusConfirm(null);
      loadBookings();
    } finally {
      setActionLoading(false);
    }
  }

  async function confirmDeleteBooking() {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/bookings/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to delete booking.", "error");
        return;
      }
      showToast(`Booking ${deleteTarget.id} deleted permanently.`, "success");
      setDeleteTarget(null);
      loadBookings();
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePrintBooking(bookingId: string) {
    try {
      const res = await fetch(`/api/bookings/${bookingId}`);
      if (!res.ok) {
        showToast("Unable to load booking for printing.", "error");
        return;
      }
      const data = (await res.json()) as {
        booking?: Booking;
        customer?: import("@/types").Customer | null;
        payments?: import("@/types").PaymentRecord[];
      };
      if (!data.booking) return;
      printNKApplicationForm({
        booking: data.booking,
        customer: data.customer ?? null,
        payments: data.payments ?? [],
        includeGurukkalPage: isHinduWeddingEventType(data.booking.eventType),
      });
    } catch {
      showToast("Failed to open print preview.", "error");
    }
  }

  return (
    <div className="space-y-6">
      {/* Hall Availability & Quick Booking */}
      <PvrAvailabilitySearch
        bookings={allBookings}
        onBookNow={({ eventType: selectedType, hall: selectedHall, eventDate: selectedDate }) => {
          setEditingBooking(null);
          setQuickBookDefaults({
            eventType: selectedType,
            hall: selectedHall,
            eventDate: selectedDate,
          });
          setFormOpen(true);
        }}
      />

      {/* Separate NK1 and NK2 Availability Calendars */}
      <div className="grid gap-6 xl:grid-cols-2">
        <HallAvailabilityCalendar
          hall="NK1"
          bookings={allBookings}
          onSelectBookedDate={(b) => setDetailsId(b.id)}
          onSelectAvailableDate={(selectedHall, selectedDate) => {
            setEditingBooking(null);
            setQuickBookDefaults({
              eventType: "Hindu Wedding",
              hall: selectedHall,
              eventDate: selectedDate,
            });
            setFormOpen(true);
          }}
        />
        <HallAvailabilityCalendar
          hall="NK2"
          bookings={allBookings}
          onSelectBookedDate={(b) => setDetailsId(b.id)}
          onSelectAvailableDate={(selectedHall, selectedDate) => {
            setEditingBooking(null);
            setQuickBookDefaults({
              eventType: "Hindu Wedding",
              hall: selectedHall,
              eventDate: selectedDate,
            });
            setFormOpen(true);
          }}
        />
      </div>

      {/* Existing Bookings Search & Filters */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search existing bookings by ID, Customer Name, Event Name, or Phone..."
                className="h-10 w-full rounded-xl border border-slate-300 bg-white pr-4 pl-10 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="md"
                className="w-full sm:w-auto shrink-0"
                onClick={resetFilters}
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-5">
            <Select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            >
              <option value="">All Event Types</option>
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>

            <Select
              value={hall}
              onChange={(e) => setHall(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            >
              <option value="">All Halls (NK1 &amp; NK2)</option>
              <option value="NK1">Hall NK1</option>
              <option value="NK2">Hall NK2</option>
            </Select>

            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />

            <Select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            >
              <option value="">All Payment Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Unpaid">Unpaid</option>
            </Select>

            <div className="col-span-2 md:col-span-1">
              <Select
                value={bookingStatus}
                onChange={(e) => setBookingStatus(e.target.value)}
                className="h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
              >
                <option value="">All Booking Statuses</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Pending">Pending</option>
                <option value="Hold">Hold</option>
                <option value="Cancelled">Cancelled</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bookings Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] table-fixed text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300/80 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="w-[12%] px-3 py-3">Booking</th>
                  <th className="w-[21%] px-3 py-3">Customer &amp; Event</th>
                  <th className="w-[14%] px-3 py-3">Type / Hall</th>
                  <th className="w-[15%] px-3 py-3">Schedule</th>
                  <th className="w-[15%] px-3 py-3">Amount &amp; Payment</th>
                  <th className="w-[11%] px-2.5 py-3">Status</th>
                  <th className="w-[12%] px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      Loading bookings...
                    </td>
                  </tr>
                ) : bookings.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No bookings found matching the current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedBookings.map((b) => (
                    <tr
                      key={b.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-3 py-3 align-middle">
                        <p className="truncate font-semibold text-slate-900 tabular-nums" title={b.id}>
                          {b.id}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-slate-400 tabular-nums">
                          {formatDate(b.bookingDate)}
                        </p>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <p
                          className="truncate font-medium text-slate-900"
                          title={b.customerName}
                        >
                          {b.customerName}
                        </p>
                        <p
                          className="font-tamil mt-0.5 truncate text-[11px] text-slate-500"
                          title={b.eventName}
                        >
                          {b.eventName}
                        </p>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <p
                          className="truncate font-medium text-slate-700"
                          title={b.eventType}
                        >
                          {b.eventType}
                        </p>
                        <div className="mt-1">
                          <Badge variant="gold" className="px-1.5 py-0 text-[10px]">
                            {b.hall}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <p className="truncate font-medium text-slate-800 tabular-nums">
                          {formatDate(b.eventDate)}
                        </p>
                        <p
                          className="mt-0.5 truncate text-[10px] text-slate-500"
                          title={b.eventTime}
                        >
                          {b.eventTime}
                        </p>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(b.totalAmount)}
                          </span>
                          <Badge
                            dot
                            variant={getPaymentStatusVariant(b.paymentStatus)}
                            className="px-1.5 py-0 text-[10px]"
                          >
                            {b.paymentStatus}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-[10px] text-slate-500 tabular-nums">
                          Paid: {formatCurrency(b.totalPaid)}
                        </p>
                      </td>
                      <td className="px-2.5 py-3 align-middle">
                        <Select
                          value={b.bookingStatus}
                          onChange={(e) =>
                            setStatusConfirm({
                              booking: b,
                              nextStatus: e.target.value as BookingStatus,
                            })
                          }
                          aria-label={`Change status for ${b.id}`}
                          className="h-7 rounded-md border border-slate-300 bg-white pr-7 pl-2 text-[11px] font-medium text-slate-700 focus:border-[#0F2942] focus:outline-none cursor-pointer"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Hold">Hold</option>
                          <option value="Cancelled">Cancelled</option>
                        </Select>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="View Details, Customer & Payments"
                            onClick={() => setDetailsId(b.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-[#0F2942]"
                            title="Print / Download PDF Form"
                            onClick={() => handlePrintBooking(b.id)}
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Edit Booking"
                            onClick={() => {
                              setEditingBooking(b);
                              setFormOpen(true);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          {b.bookingStatus !== "Cancelled" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Cancel Booking"
                              className="h-7 w-7 text-amber-600 hover:bg-amber-50 hover:text-amber-700"
                              onClick={() =>
                                setStatusConfirm({
                                  booking: b,
                                  nextStatus: "Cancelled",
                                })
                              }
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {userRole === "super_admin" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Delete Booking (Super Admin)"
                              className="h-7 w-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              onClick={() => setDeleteTarget(b)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && (
            <PaginationBar
              currentPage={safePage}
              totalItems={bookings.length}
              itemLabel="bookings"
              onPageChange={setCurrentPage}
            />
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <TamilBookingFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingBooking(null);
        }}
        eventConfigs={eventConfigs}
        initialEventType={quickBookDefaults.eventType}
        initialHall={quickBookDefaults.hall}
        initialDate={quickBookDefaults.eventDate}
        editingBooking={editingBooking}
        onSaved={() => loadBookings()}
      />

      <BookingDetailsModal
        bookingId={detailsId}
        onClose={() => setDetailsId(null)}
        onUpdated={() => loadBookings()}
      />

      <ConfirmDialog
        open={Boolean(statusConfirm)}
        onClose={() => setStatusConfirm(null)}
        onConfirm={confirmStatusUpdate}
        loading={actionLoading}
        variant={
          statusConfirm?.nextStatus === "Cancelled" ? "danger" : "primary"
        }
        title={
          statusConfirm?.nextStatus === "Cancelled"
            ? "Cancel Booking"
            : "Confirm Status Change"
        }
        message={
          statusConfirm?.nextStatus === "Cancelled"
            ? `Are you sure you want to cancel booking ${statusConfirm.booking.id} (${statusConfirm.booking.hall} on ${formatDate(statusConfirm.booking.eventDate)})? Cancelling will immediately release this hall date for new bookings.`
            : `Change status of booking ${statusConfirm?.booking.id} from ${statusConfirm?.booking.bookingStatus} to ${statusConfirm?.nextStatus}?`
        }
        confirmLabel={
          statusConfirm?.nextStatus === "Cancelled"
            ? "Yes, Cancel Booking"
            : "Update Status"
        }
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteBooking}
        loading={actionLoading}
        title="Delete Booking Permanently"
        message={`Permanently delete booking ${deleteTarget?.id} and its associated payment records? This action cannot be undone.`}
        confirmLabel="Delete Permanently"
      />
    </div>
  );
}
