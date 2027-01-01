"use client";

import * as React from "react";
import {
  CalendarCheck,
  CreditCard,
  Edit3,
  Eye,
  Phone,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  isValidAddress,
  isValidPhone,
  sanitizePhoneInput,
} from "@/lib/validation";
import type { Booking, Customer, PaymentRecord } from "@/types";
import {
  Badge,
  getBookingStatusVariant,
  getPaymentStatusVariant,
} from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import {
  DEFAULT_PAGE_SIZE,
  PaginationBar,
  paginateItems,
} from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";

interface CustomerRow extends Customer {
  bookingCount: number;
  totalPaid: number;
}

export function CustomersView() {
  const { showToast } = useToast();
  const [customers, setCustomers] = React.useState<CustomerRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_PAGE_SIZE);

  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const updatePageSize = () => {
      setPageSize(mq.matches ? 7 : DEFAULT_PAGE_SIZE);
    };
    updatePageSize();
    mq.addEventListener("change", updatePageSize);
    return () => mq.removeEventListener("change", updatePageSize);
  }, []);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const { paginatedItems: paginatedCustomers, safePage } = React.useMemo(
    () => paginateItems(customers, currentPage, pageSize),
    [customers, currentPage, pageSize]
  );

  // Add / Edit modal
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CustomerRow | null>(null);
  const [phoneCheckQuery, setPhoneCheckQuery] = React.useState("");
  const [phoneMatches, setPhoneMatches] = React.useState<CustomerRow[]>([]);
  const [formState, setFormState] = React.useState({
    fullName: "",
    address: "",
    phone1: "",
    phone2: "",
  });
  const [formError, setFormError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  // Details modal
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [detailsLoading, setDetailsLoading] = React.useState(false);
  const [detailsData, setDetailsData] = React.useState<{
    customer: Customer;
    bookings: Booking[];
    payments: PaymentRecord[];
  } | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = React.useState<CustomerRow | null>(
    null
  );
  const [deleting, setDeleting] = React.useState(false);

  const loadCustomers = React.useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const res = await fetch(`/api/customers${q}`);
      if (!res.ok) return;
      const data = (await res.json()) as { customers: CustomerRow[] };
      setCustomers(data.customers);
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    const t = setTimeout(loadCustomers, 150);
    return () => clearTimeout(t);
  }, [loadCustomers]);

  // Duplicate phone lookup inside Add Customer modal
  React.useEffect(() => {
    if (!formOpen || editing || !phoneCheckQuery.trim()) {
      setPhoneMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(
        `/api/customers?phone=${encodeURIComponent(phoneCheckQuery.trim())}`
      );
      if (res.ok) {
        const data = (await res.json()) as { customers: CustomerRow[] };
        setPhoneMatches(data.customers);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [formOpen, editing, phoneCheckQuery]);

  function openAddModal() {
    setEditing(null);
    setFormError("");
    setPhoneCheckQuery("");
    setPhoneMatches([]);
    setFormState({ fullName: "", address: "", phone1: "", phone2: "" });
    setFormOpen(true);
  }

  function openEditModal(c: CustomerRow) {
    setEditing(c);
    setFormError("");
    setFormState({
      fullName: c.fullName,
      address: c.address,
      phone1: c.phone1,
      phone2: c.phone2 ?? "",
    });
    setFormOpen(true);
  }

  async function openDetailsModal(id: string) {
    setDetailsOpen(true);
    setDetailsLoading(true);
    try {
      const res = await fetch(`/api/customers/${id}`);
      if (res.ok) {
        const data = (await res.json()) as {
          customer: Customer;
          bookings: Booking[];
          payments: PaymentRecord[];
        };
        setDetailsData(data);
      }
    } finally {
      setDetailsLoading(false);
    }
  }

  async function handleSaveCustomer(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!isValidPhone(formState.phone1)) {
      setFormError(
        "Enter a valid Sri Lankan primary phone number (e.g. 077 451 2290 or +94 77 451 2290)."
      );
      return;
    }
    if (formState.phone2.trim() && !isValidPhone(formState.phone2)) {
      setFormError(
        "Enter a valid Sri Lankan secondary phone number (10 digits starting with 0, or +94...)."
      );
      return;
    }
    if (!isValidAddress(formState.address)) {
      setFormError("Please enter a complete physical address (at least 5 characters).");
      return;
    }
    setSaving(true);
    try {
      const url = editing ? `/api/customers/${editing.id}` : "/api/customers";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || "Unable to save customer.");
        return;
      }
      showToast(
        editing
          ? "Customer details updated."
          : "New customer added successfully.",
        "success"
      );
      setFormOpen(false);
      loadCustomers();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCustomer() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/customers/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to delete customer.", "error");
        return;
      }
      showToast(`Customer ${deleteTarget.fullName} deleted.`, "success");
      setDeleteTarget(null);
      loadCustomers();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="relative flex-1 min-w-0 w-full sm:min-w-[240px]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customers by name, ID, address, or phone number..."
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pr-4 pl-10 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>
          <Button variant="primary" onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Add New Customer
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300/80 bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="px-5 py-3">Customer ID</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3">Phone Number 1</th>
                  <th className="px-4 py-3">Phone Number 2</th>
                  <th className="px-4 py-3">Created Date</th>
                  <th className="px-4 py-3">Bookings / Paid</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      Loading customers...
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  paginatedCustomers.map((c) => (
                    <tr
                      key={c.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-3.5 font-semibold text-[#0F2942]">
                        {c.id}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900">
                        {c.fullName}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 max-w-xs truncate">
                        {c.address}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-700">
                        {c.phone1}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                        {c.phone2 || "-"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                        {formatDate(c.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-semibold text-[#0F2942]">
                          {c.bookingCount} events
                        </span>
                        <span className="block text-[11px] text-emerald-700">
                          {formatCurrency(c.totalPaid)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="View Details & History"
                            onClick={() => openDetailsModal(c.id)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit Customer"
                            onClick={() => openEditModal(c)}
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete Customer"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeleteTarget(c)}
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
          {!loading && (
            <PaginationBar
              currentPage={safePage}
              totalItems={customers.length}
              pageSize={pageSize}
              itemLabel="customers"
              onPageChange={setCurrentPage}
            />
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Customer - ${editing.id}` : "Add New Customer"}
        description={
          editing
            ? "Update customer profile details."
            : "Search by phone number first to avoid creating duplicate customers."
        }
        size="lg"
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          {!editing && (
            <div className="rounded-xl border border-slate-300 bg-slate-50 p-3.5">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#0F2942]">
                <Phone className="h-3.5 w-3.5 text-[#C8A24E]" />
                Duplicate Check by Phone Number
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phoneCheckQuery}
                onChange={(e) => {
                  const val = sanitizePhoneInput(e.target.value);
                  setPhoneCheckQuery(val);
                  setFormState((prev) => ({ ...prev, phone1: val }));
                }}
                placeholder="Type Sri Lankan phone number to check existing records (e.g. 077 451 2290)..."
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs tabular-nums focus:border-[#0F2942] focus:outline-none"
              />
              {phoneMatches.length > 0 && (
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                  <p className="font-semibold">
                    Existing customer(s) found with matching phone:
                  </p>
                  <ul className="mt-1 space-y-1">
                    {phoneMatches.map((m) => (
                      <li key={m.id}>
                        {m.fullName} ({m.id}) - {m.phone1}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formState.fullName}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, fullName: e.target.value }))
                }
                placeholder="e.g. Subramaniam Rajendran"
                className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Phone Number 1 (Sri Lanka) <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                inputMode="tel"
                required
                value={formState.phone1}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    phone1: sanitizePhoneInput(e.target.value),
                  }))
                }
                placeholder="077 451 2290"
                className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Phone Number 2 (Optional)
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={formState.phone2}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    phone2: sanitizePhoneInput(e.target.value),
                  }))
                }
                placeholder="021 222 4410"
                className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Address <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={formState.address}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, address: e.target.value }))
                }
                placeholder="Full residential or business address"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-300/80 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Create Customer"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Details + History Modal */}
      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title={
          detailsData
            ? `${detailsData.customer.fullName} (${detailsData.customer.id})`
            : "Customer Profile"
        }
        description="Complete booking history and recorded payment transactions"
        size="xl"
      >
        {detailsLoading || !detailsData ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Loading customer history...
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-xl border border-slate-300 bg-slate-50 p-4 text-xs sm:grid-cols-3">
              <div>
                <p className="text-slate-500">Primary Phone</p>
                <p className="font-semibold text-[#0F2942]">
                  {detailsData.customer.phone1}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Secondary Phone</p>
                <p className="font-semibold text-[#0F2942]">
                  {detailsData.customer.phone2 || "-"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Created Date</p>
                <p className="font-semibold text-[#0F2942]">
                  {formatDate(detailsData.customer.createdAt)}
                </p>
              </div>
              <div className="sm:col-span-3">
                <p className="text-slate-500">Address</p>
                <p className="font-medium text-slate-800">
                  {detailsData.customer.address}
                </p>
              </div>
            </div>

            {/* Booking History */}
            <div className="rounded-xl border border-slate-300">
              <div className="flex items-center gap-2 border-b border-slate-300/80 px-4 py-2.5 text-xs font-semibold text-[#0F2942]">
                <CalendarCheck className="h-4 w-4 text-[#C8A24E]" />
                Booking History ({detailsData.bookings.length})
              </div>
              {detailsData.bookings.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">
                  No bookings linked to this customer yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {detailsData.bookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#0F2942]">
                          {b.id} &bull; {b.eventType} ({b.hall})
                        </p>
                        <p className="font-tamil text-[11px] text-slate-500">
                          {b.eventName} &bull; {formatDate(b.eventDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">
                          {formatCurrency(b.totalAmount)}
                        </span>
                        <Badge
                          variant={getPaymentStatusVariant(b.paymentStatus)}
                        >
                          {b.paymentStatus}
                        </Badge>
                        <Badge
                          variant={getBookingStatusVariant(b.bookingStatus)}
                        >
                          {b.bookingStatus}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment History */}
            <div className="rounded-xl border border-slate-300">
              <div className="flex items-center gap-2 border-b border-slate-300/80 px-4 py-2.5 text-xs font-semibold text-[#0F2942]">
                <CreditCard className="h-4 w-4 text-[#C8A24E]" />
                Payment History ({detailsData.payments.length})
              </div>
              {detailsData.payments.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {detailsData.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {p.id} &bull; Booking {p.bookingId}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatDate(p.paymentDate)} &bull; {p.paymentType} via{" "}
                          {p.paymentMethod}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-700">
                        {formatCurrency(p.paymentAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteCustomer}
        loading={deleting}
        title="Delete Customer"
        message={`Are you sure you want to delete customer ${deleteTarget?.fullName} (${deleteTarget?.id})? Customers with active bookings cannot be deleted.`}
        confirmLabel="Delete Customer"
      />
    </div>
  );
}
