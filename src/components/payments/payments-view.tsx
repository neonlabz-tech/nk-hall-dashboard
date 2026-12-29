"use client";

import * as React from "react";
import {
  Check,
  ChevronDown,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { formatCurrency, formatDate, getTodayISO } from "@/lib/format";
import { sanitizeNumericInput } from "@/lib/validation";
import type {
  Booking,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PaymentType,
  UserRole,
} from "@/types";
import { Badge, getPaymentStatusVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

interface EnrichedPayment extends PaymentRecord {
  bookingDate: string;
  eventDate: string;
  paymentStatus: PaymentStatus;
  totalPaidForBooking: number;
  remainingBalance: number;
}

export function PaymentsView({
  userRole,
  initialPayments = [],
  initialBookings = [],
}: {
  userRole: UserRole;
  initialPayments?: EnrichedPayment[];
  initialBookings?: Booking[];
}) {
  const { showToast } = useToast();
  const [payments, setPayments] = React.useState<EnrichedPayment[]>(initialPayments);
  const [bookings, setBookings] = React.useState<Booking[]>(initialBookings);
  const [loading, setLoading] = React.useState(initialPayments.length === 0);
  const hasMountedRef = React.useRef(false);

  // Filters
  const [bookingIdFilter, setBookingIdFilter] = React.useState("");
  const [customerNameFilter, setCustomerNameFilter] = React.useState("");
  const [bookingDateFilter, setBookingDateFilter] = React.useState("");
  const [paymentDateFilter, setPaymentDateFilter] = React.useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = React.useState("");

  // Add / Edit modal
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<EnrichedPayment | null>(null);
  const [selectedBookingId, setSelectedBookingId] = React.useState("");
  const [paymentType, setPaymentType] =
    React.useState<PaymentType>("Half Payment");
  const [paymentMethod, setPaymentMethod] =
    React.useState<PaymentMethod>("Cash");
  const [paymentAmount, setPaymentAmount] = React.useState("");
  const [paymentDate, setPaymentDate] = React.useState(getTodayISO());
  const [notes, setNotes] = React.useState("");
  const [authorizedAdjustment, setAuthorizedAdjustment] = React.useState(false);
  const [formError, setFormError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] =
    React.useState<EnrichedPayment | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const loadPayments = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (bookingIdFilter.trim())
        params.set("bookingId", bookingIdFilter.trim());
      if (customerNameFilter.trim())
        params.set("customerName", customerNameFilter.trim());
      if (bookingDateFilter) params.set("bookingDate", bookingDateFilter);
      if (paymentDateFilter) params.set("paymentDate", paymentDateFilter);
      if (paymentStatusFilter) params.set("paymentStatus", paymentStatusFilter);

      const res = await fetch(`/api/payments?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        payments: EnrichedPayment[];
        bookings: Booking[];
      };
      setPayments(data.payments);
      setBookings(data.bookings);
    } finally {
      setLoading(false);
    }
  }, [
    bookingIdFilter,
    customerNameFilter,
    bookingDateFilter,
    paymentDateFilter,
    paymentStatusFilter,
  ]);

  React.useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (initialPayments.length > 0) return;
    }
    const t = setTimeout(loadPayments, 150);
    return () => clearTimeout(t);
  }, [loadPayments, initialPayments.length]);

  const selectedBooking = bookings.find((b) => b.id === selectedBookingId);
  const [bookingDropdownOpen, setBookingDropdownOpen] = React.useState(false);
  const [bookingSearch, setBookingSearch] = React.useState("");
  const bookingDropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!bookingDropdownOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        bookingDropdownRef.current &&
        !bookingDropdownRef.current.contains(e.target as Node)
      ) {
        setBookingDropdownOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setBookingDropdownOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [bookingDropdownOpen]);

  const filteredModalBookings = React.useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        b.id.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.eventName.toLowerCase().includes(q) ||
        b.hall.toLowerCase().includes(q) ||
        b.eventDate.toLowerCase().includes(q) ||
        formatDate(b.eventDate).toLowerCase().includes(q)
    );
  }, [bookings, bookingSearch]);

  function openAddModal() {
    setEditing(null);
    setFormError("");
    setBookingSearch("");
    setBookingDropdownOpen(false);
    const firstUnpaid =
      bookings.find((b) => b.remainingBalance > 0) ?? bookings[0];
    setSelectedBookingId(firstUnpaid?.id ?? "");
    setPaymentType("Half Payment");
    setPaymentMethod("Cash");
    setPaymentAmount(
      firstUnpaid
        ? String(Math.round(firstUnpaid.remainingBalance / 2))
        : ""
    );
    setPaymentDate(getTodayISO());
    setNotes("");
    setAuthorizedAdjustment(false);
    setModalOpen(true);
  }

  function openEditModal(p: EnrichedPayment) {
    setEditing(p);
    setFormError("");
    setBookingSearch("");
    setBookingDropdownOpen(false);
    setSelectedBookingId(p.bookingId);
    setPaymentType(p.paymentType);
    setPaymentMethod(p.paymentMethod);
    setPaymentAmount(String(p.paymentAmount));
    setPaymentDate(p.paymentDate);
    setNotes(p.notes ?? "");
    setAuthorizedAdjustment(Boolean(p.authorizedAdjustment));
    setModalOpen(true);
  }

  function handlePaymentTypeChange(nextType: PaymentType) {
    setPaymentType(nextType);
    if (!editing && selectedBooking) {
      if (nextType === "Full Payment") {
        setPaymentAmount(String(selectedBooking.remainingBalance));
      } else {
        setPaymentAmount(
          String(Math.round(selectedBooking.remainingBalance / 2))
        );
      }
    }
  }

  async function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!selectedBookingId) {
      setFormError("Please select a booking.");
      return;
    }
    setSaving(true);
    try {
      const url = editing ? `/api/payments/${editing.id}` : "/api/payments";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: selectedBookingId,
          paymentAmount: Number(paymentAmount),
          paymentType,
          paymentMethod,
          paymentDate,
          notes,
          authorizedAdjustment,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || "Unable to save payment.");
        return;
      }
      showToast(
        editing
          ? `Payment ${editing.id} updated and balances recalculated.`
          : "Manual payment recorded and status updated.",
        "success"
      );
      setModalOpen(false);
      loadPayments();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePayment() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/payments/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to delete payment.", "error");
        return;
      }
      showToast(
        `Payment ${deleteTarget.id} deleted and booking balance recalculated.`,
        "success"
      );
      setDeleteTarget(null);
      loadPayments();
    } finally {
      setDeleting(false);
    }
  }

  const totalCollectedFiltered = payments.reduce(
    (sum, p) => sum + p.paymentAmount,
    0
  );

  return (
    <div className="space-y-5">
      {/* Summary & Filters */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f7f1e1] text-[#8d6b20]">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  Filtered Recorded Collections ({payments.length} transactions)
                </p>
                <p className="text-lg font-bold text-[#0F2942]">
                  {formatCurrency(totalCollectedFiltered)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setBookingIdFilter("");
                  setCustomerNameFilter("");
                  setBookingDateFilter("");
                  setPaymentDateFilter("");
                  setPaymentStatusFilter("");
                }}
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
              <Button variant="primary" onClick={openAddModal}>
                <Plus className="h-4 w-4" />
                Add Manual Payment
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={bookingIdFilter}
                onChange={(e) => setBookingIdFilter(e.target.value)}
                placeholder="Filter Booking ID"
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
              />
            </div>

            <input
              type="text"
              value={customerNameFilter}
              onChange={(e) => setCustomerNameFilter(e.target.value)}
              placeholder="Filter Customer Name"
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />

            <input
              type="date"
              value={bookingDateFilter}
              onChange={(e) => setBookingDateFilter(e.target.value)}
              title="Filter by Booking Date"
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />

            <input
              type="date"
              value={paymentDateFilter}
              onChange={(e) => setPaymentDateFilter(e.target.value)}
              title="Filter by Payment Date"
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />

            <Select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
            >
              <option value="">All Payment Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Unpaid">Unpaid</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Payments Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="px-4 py-3">Payment ID</th>
                  <th className="px-4 py-3">Booking ID</th>
                  <th className="px-4 py-3">Customer Name</th>
                  <th className="px-4 py-3">Total Booking</th>
                  <th className="px-4 py-3">Payment Amount</th>
                  <th className="px-3 py-3">Remaining</th>
                  <th className="px-3 py-3">Type / Method</th>
                  <th className="px-3 py-3">Payment Date</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      Loading payment ledger...
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No payment records match your filters.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5 font-semibold text-[#0F2942] whitespace-nowrap">
                        {p.id}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-700 whitespace-nowrap">
                        {p.bookingId}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {p.customerName}
                        </p>
                        {p.notes && (
                          <p className="text-[11px] text-slate-500 max-w-[200px] truncate">
                            {p.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        {formatCurrency(p.totalBookingAmount)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-bold text-emerald-700">
                        {formatCurrency(p.paymentAmount)}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap font-medium text-amber-700">
                        {formatCurrency(p.remainingBalance)}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-slate-800">
                          {p.paymentType}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {p.paymentMethod}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap text-slate-600">
                        {formatDate(p.paymentDate)}
                      </td>
                      <td className="px-3 py-3.5">
                        <Badge
                          variant={getPaymentStatusVariant(p.paymentStatus)}
                        >
                          {p.paymentStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit Payment"
                            onClick={() => openEditModal(p)}
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete Payment"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeleteTarget(p)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Manual Payment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? `Edit Payment Record - ${editing.id}`
            : "Record Manual Payment"
        }
        description="Payments are recorded manually and automatically update the booking's remaining balance and status."
        size="lg"
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="relative" ref={bookingDropdownRef}>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Select Booking <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              disabled={Boolean(editing)}
              onClick={() => setBookingDropdownOpen((prev) => !prev)}
              className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left text-sm text-slate-900 transition-colors hover:border-slate-300 disabled:cursor-not-allowed disabled:bg-slate-100 focus:border-[#0F2942] focus:outline-none cursor-pointer"
            >
              <span className="truncate">
                {selectedBooking
                  ? `${selectedBooking.id} - ${selectedBooking.customerName} (${selectedBooking.hall} | ${formatDate(selectedBooking.eventDate)} | Bal: ${formatCurrency(selectedBooking.remainingBalance)})`
                  : "Choose a booking..."}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>

            {bookingDropdownOpen && !editing && (
              <div className="absolute top-full left-0 z-30 mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    autoFocus
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search booking ID, customer, hall, date..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="max-h-52 space-y-1 overflow-y-auto">
                  {filteredModalBookings.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      No bookings match &ldquo;{bookingSearch}&rdquo;.
                    </p>
                  ) : (
                    filteredModalBookings.map((b) => {
                      const isSelected = b.id === selectedBookingId;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setSelectedBookingId(b.id);
                            setPaymentAmount(
                              paymentType === "Full Payment"
                                ? String(b.remainingBalance)
                                : String(Math.round(b.remainingBalance / 2))
                            );
                            setBookingDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-[#0F2942]/8 text-[#0F2942]"
                              : "hover:bg-slate-50 text-slate-800"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              {b.id} &bull; {b.customerName}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {b.eventName} &bull; {b.hall} &bull;{" "}
                              {formatDate(b.eventDate)} &bull; Bal:{" "}
                              {formatCurrency(b.remainingBalance)}
                            </p>
                          </div>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-[#0F2942]" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {selectedBooking && (
            <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Total Booking</p>
                <p className="font-bold text-[#0F2942]">
                  {formatCurrency(selectedBooking.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Paid</p>
                <p className="font-bold text-emerald-700">
                  {formatCurrency(selectedBooking.totalPaid)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Remaining Balance</p>
                <p className="font-bold text-amber-700">
                  {formatCurrency(selectedBooking.remainingBalance)}
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Payment Type <span className="text-rose-500">*</span>
              </label>
              <Select
                value={paymentType}
                onChange={(e) =>
                  handlePaymentTypeChange(e.target.value as PaymentType)
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              >
                <option value="Full Payment">Full Payment</option>
                <option value="Half Payment">
                  Half Payment (Custom amount allowed)
                </option>
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Payment Method <span className="text-rose-500">*</span>
              </label>
              <Select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              >
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Payment Amount (LKR) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                  LKR
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={paymentAmount}
                  onChange={(e) =>
                    setPaymentAmount(sanitizeNumericInput(e.target.value))
                  }
                  placeholder="Enter custom or full amount"
                  className="h-10 w-full rounded-xl border border-slate-200 pr-3 pl-12 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Numbers only (LKR). Custom amounts are allowed for Half Payment.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Payment Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Notes / Receipt Reference
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Receipt #412, BOC transfer slip verified"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          {userRole === "super_admin" && (
            <label className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={authorizedAdjustment}
                onChange={(e) => setAuthorizedAdjustment(e.target.checked)}
                className="h-4 w-4 rounded border-amber-400"
              />
              <span>
                Super Admin Authorized Adjustment (allow amount exceeding current
                remaining balance)
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving
                ? "Saving..."
                : editing
                  ? "Update Payment"
                  : "Record Payment"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeletePayment}
        loading={deleting}
        title="Delete Payment Record"
        message={`Delete payment ${deleteTarget?.id} (${formatCurrency(deleteTarget?.paymentAmount ?? 0)})? The linked booking's remaining balance and payment status will be recalculated automatically.`}
        confirmLabel="Delete Payment"
      />
    </div>
  );
}
