"use client";

import * as React from "react";
import {
  Calendar,
  Clock,
  CreditCard,
  Download,
  MapPin,
  Phone,
  Printer,
  Save,
  UserCheck,
  Users,
} from "lucide-react";
import { isHinduWeddingEventType } from "@/config/event-forms";
import { formatCurrency, formatDate } from "@/lib/format";
import { printNKApplicationForm } from "@/lib/print-booking-form";
import { isValidPhone, sanitizePhoneInput } from "@/lib/validation";
import type { Booking, Customer, PaymentRecord } from "@/types";
import {
  Badge,
  getBookingStatusVariant,
  getPaymentStatusVariant,
} from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface BookingDetailsModalProps {
  bookingId: string | null;
  onClose: () => void;
  onUpdated?: () => void;
}

export function BookingDetailsModal({
  bookingId,
  onClose,
  onUpdated,
}: BookingDetailsModalProps) {
  const { showToast } = useToast();
  const [loading, setLoading] = React.useState(false);
  const [booking, setBooking] = React.useState<Booking | null>(null);
  const [customer, setCustomer] = React.useState<Customer | null>(null);
  const [payments, setPayments] = React.useState<PaymentRecord[]>([]);

  // Post-booking Gurukkal quick-edit (Hindu Wedding only)
  const [editingGurukkal, setEditingGurukkal] = React.useState(false);
  const [gurukkalForm, setGurukkalForm] = React.useState({
    gurukkalName: "",
    gurukkalPhone: "",
    assistantName: "",
    assistantPhone: "",
  });
  const [savingGurukkal, setSavingGurukkal] = React.useState(false);

  const loadDetails = React.useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings/${id}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        booking?: Booking;
        customer?: Customer | null;
        payments?: PaymentRecord[];
      };
      const b = data.booking ?? null;
      setBooking(b);
      setCustomer(data.customer ?? null);
      setPayments(data.payments ?? []);
      setGurukkalForm({
        gurukkalName: b?.eventDetails?.gurukkalName ?? "",
        gurukkalPhone: b?.eventDetails?.gurukkalPhone ?? "",
        assistantName: b?.eventDetails?.assistantName ?? "",
        assistantPhone: b?.eventDetails?.assistantPhone ?? "",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!bookingId) return;
    setEditingGurukkal(false);
    loadDetails(bookingId);
  }, [bookingId, loadDetails]);

  const isHindu = booking ? isHinduWeddingEventType(booking.eventType) : false;

  async function handleSaveGurukkal(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    if (
      gurukkalForm.gurukkalPhone.trim() &&
      !isValidPhone(gurukkalForm.gurukkalPhone)
    ) {
      showToast("குருக்கள் தொலைபேசி எண் தவறானது (இலங்கை எண்).", "error");
      return;
    }
    if (
      gurukkalForm.assistantPhone.trim() &&
      !isValidPhone(gurukkalForm.assistantPhone)
    ) {
      showToast("உதவியாளர் தொலைபேசி எண் தவறானது (இலங்கை எண்).", "error");
      return;
    }

    setSavingGurukkal(true);
    try {
      const res = await fetch(`/api/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventDetails: {
            ...(booking.eventDetails || {}),
            ...gurukkalForm,
          },
        }),
      });
      const data = (await res.json()) as { booking?: Booking; error?: string };
      if (!res.ok || !data.booking) {
        showToast(data.error || "Failed to save Gurukkal details.", "error");
        return;
      }
      setBooking(data.booking);
      setEditingGurukkal(false);
      showToast("குருக்கள் விவரங்கள் சேமிக்கப்பட்டன.", "success");
      onUpdated?.();
    } finally {
      setSavingGurukkal(false);
    }
  }

  return (
    <Modal
      open={Boolean(bookingId)}
      onClose={onClose}
      title={booking ? `Booking Details - ${booking.id}` : "Booking Details"}
      description={
        booking
          ? `${booking.eventType} • Hall ${booking.hall} • ${formatDate(booking.eventDate)}`
          : undefined
      }
      size="xl"
    >
      {loading || !booking ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading booking details...
        </div>
      ) : (
        <div className="space-y-5">
          {/* Status & Print Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300 bg-slate-50 p-4">
            <div>
              <p className="font-tamil text-base font-semibold text-[#0F2942]">
                {booking.eventName}
              </p>
              <p className="text-xs text-slate-500">
                Booked on {formatDate(booking.bookingDate)} by {booking.createdBy}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge dot variant={getBookingStatusVariant(booking.bookingStatus)}>
                {booking.bookingStatus}
              </Badge>
              <Badge dot variant={getPaymentStatusVariant(booking.paymentStatus)}>
                {booking.paymentStatus}
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  printNKApplicationForm({
                    booking,
                    customer,
                    payments,
                    includeGurukkalPage: isHindu,
                    mode: "print",
                  })
                }
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  printNKApplicationForm({
                    booking,
                    customer,
                    payments,
                    includeGurukkalPage: isHindu,
                    mode: "download",
                  })
                }
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </Button>
            </div>
          </div>

          {/* Core Details Grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-300 p-4 text-xs">
              <p className="font-semibold text-[#0F2942]">Event Information</p>
              <div className="flex items-center gap-2 text-slate-600">
                <Calendar className="h-3.5 w-3.5 text-[#C8A24E]" />
                <span>Date: {formatDate(booking.eventDate)}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Clock className="h-3.5 w-3.5 text-[#C8A24E]" />
                <span>Time: {booking.eventTime}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-[#C8A24E]" />
                <span>Hall: {booking.hall}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Users className="h-3.5 w-3.5 text-[#C8A24E]" />
                <span>Guests: {booking.guestCount}</span>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-300 p-4 text-xs">
              <p className="font-semibold text-[#0F2942]">Customer Information</p>
              <p className="text-sm font-medium text-slate-900">
                {customer?.fullName ?? booking.customerName}
              </p>
              <div className="flex items-center gap-2 text-slate-600">
                <Phone className="h-3.5 w-3.5 text-[#C8A24E]" />
                <span>
                  {customer?.phone1 ?? booking.contactInfo}
                  {customer?.phone2 ? ` / ${customer.phone2}` : ""}
                </span>
              </div>
              {customer?.address && (
                <p className="text-slate-600">Address: {customer.address}</p>
              )}
              <p className="text-slate-500">Customer ID: {booking.customerId}</p>
            </div>
          </div>

          {/* Dedicated Post-Booking Gurukkal Section (Hindu Wedding ONLY) */}
          {isHindu && (
            <div className="font-tamil rounded-xl border border-[#e6d3a3] bg-[#faf6ec]/70 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-bold text-[#0F2942]">
                  <UserCheck className="h-4 w-4 text-[#8d6b20]" />
                  குருக்கள் &amp; உதவியாளர் விவரம் (Hindu Wedding)
                </p>
                {!editingGurukkal && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingGurukkal(true)}
                  >
                    {booking.eventDetails?.gurukkalName
                      ? "குருக்கள் விவரத்தை மாற்று"
                      : "குருக்கள் விவரத்தைச் சேர்"}
                  </Button>
                )}
              </div>

              {editingGurukkal ? (
                <form onSubmit={handleSaveGurukkal} className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        குருக்களின் பெயர்
                      </label>
                      <input
                        type="text"
                        value={gurukkalForm.gurukkalName}
                        onChange={(e) =>
                          setGurukkalForm((p) => ({
                            ...p,
                            gurukkalName: e.target.value,
                          }))
                        }
                        placeholder="குருக்களின் பெயர்"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        குருக்கள் TP NO
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={gurukkalForm.gurukkalPhone}
                        onChange={(e) =>
                          setGurukkalForm((p) => ({
                            ...p,
                            gurukkalPhone: sanitizePhoneInput(e.target.value),
                          }))
                        }
                        placeholder="077 ..."
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        உதவியாளர் பெயர்
                      </label>
                      <input
                        type="text"
                        value={gurukkalForm.assistantName}
                        onChange={(e) =>
                          setGurukkalForm((p) => ({
                            ...p,
                            assistantName: e.target.value,
                          }))
                        }
                        placeholder="உதவியாளர் பெயர்"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        உதவியாளர் TP NO
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={gurukkalForm.assistantPhone}
                        onChange={(e) =>
                          setGurukkalForm((p) => ({
                            ...p,
                            assistantPhone: sanitizePhoneInput(e.target.value),
                          }))
                        }
                        placeholder="077 ..."
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingGurukkal(false)}
                    >
                      ரத்து
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={savingGurukkal}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingGurukkal ? "சேமிக்கிறது..." : "சேமி"}
                    </Button>
                  </div>
                </form>
              ) : booking.eventDetails?.gurukkalName ||
                booking.eventDetails?.assistantName ? (
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-slate-500">குருக்கள்: </span>
                    <span className="font-semibold text-slate-900">
                      {booking.eventDetails.gurukkalName || "-"}
                    </span>
                    {booking.eventDetails.gurukkalPhone && (
                      <span className="text-slate-600">
                        {" "}
                        ({booking.eventDetails.gurukkalPhone})
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-500">உதவியாளர்: </span>
                    <span className="font-semibold text-slate-900">
                      {booking.eventDetails.assistantName || "-"}
                    </span>
                    {booking.eventDetails.assistantPhone && (
                      <span className="text-slate-600">
                        {" "}
                        ({booking.eventDetails.assistantPhone})
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-slate-600">
                  குருக்கள் விவரம் இன்னும் பதிவு செய்யப்படவில்லை. மேலே உள்ள பொத்தானை அழுத்தி எப்போது வேண்டுமானாலும் சேர்க்கலாம்.
                </p>
              )}
            </div>
          )}

          {/* Payment Summary & History */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
              <div className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5">
                <p className="text-[11px] text-slate-500">Total Amount</p>
                <p className="mt-0.5 text-sm font-bold text-[#0F2942] tabular-nums">
                  {formatCurrency(booking.totalAmount)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <p className="text-[11px] text-emerald-700">Total Paid</p>
                <p className="mt-0.5 text-sm font-bold text-emerald-800 tabular-nums">
                  {formatCurrency(booking.totalPaid)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <p className="text-[11px] text-amber-700">Remaining Balance</p>
                <p className="mt-0.5 text-sm font-bold text-amber-800 tabular-nums">
                  {formatCurrency(booking.remainingBalance)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-300">
              <div className="flex items-center gap-2 border-b border-slate-300/80 px-4 py-2.5 text-xs font-semibold text-[#0F2942]">
                <CreditCard className="h-3.5 w-3.5 text-[#C8A24E]" />
                Payment History ({payments.length})
              </div>
              {payments.length === 0 ? (
                <p className="px-4 py-4 text-xs text-slate-500">
                  No payments recorded yet for this booking.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {p.id} &bull; {p.paymentType} ({p.paymentMethod})
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatDate(p.paymentDate)}
                          {p.notes ? ` - ${p.notes}` : ""}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        {formatCurrency(p.paymentAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
