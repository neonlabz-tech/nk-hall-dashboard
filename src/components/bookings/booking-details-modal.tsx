"use client";

import * as React from "react";
import { Calendar, Clock, CreditCard, MapPin, Phone, Users } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Booking, Customer, PaymentRecord } from "@/types";
import {
  Badge,
  getBookingStatusVariant,
  getPaymentStatusVariant,
} from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";

interface BookingDetailsModalProps {
  bookingId: string | null;
  onClose: () => void;
}

export function BookingDetailsModal({
  bookingId,
  onClose,
}: BookingDetailsModalProps) {
  const [loading, setLoading] = React.useState(false);
  const [booking, setBooking] = React.useState<Booking | null>(null);
  const [customer, setCustomer] = React.useState<Customer | null>(null);
  const [payments, setPayments] = React.useState<PaymentRecord[]>([]);

  React.useEffect(() => {
    if (!bookingId) return;
    let active = true;
    setLoading(true);
    fetch(`/api/bookings/${bookingId}`)
      .then((r) => r.json())
      .then(
        (data: {
          booking?: Booking;
          customer?: Customer | null;
          payments?: PaymentRecord[];
        }) => {
          if (!active) return;
          setBooking(data.booking ?? null);
          setCustomer(data.customer ?? null);
          setPayments(data.payments ?? []);
        }
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId]);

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
      noScroll
    >
      {loading || !booking ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading booking details...
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Status Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="font-tamil text-sm font-semibold text-[#0F2942]">
                {booking.eventName}
              </p>
              <p className="text-[11px] text-slate-500">
                Booked on {formatDate(booking.bookingDate)} by {booking.createdBy}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={getBookingStatusVariant(booking.bookingStatus)}>
                {booking.bookingStatus}
              </Badge>
              <Badge variant={getPaymentStatusVariant(booking.paymentStatus)}>
                {booking.paymentStatus}
              </Badge>
            </div>
          </div>

          {/* Core Details Grid */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 rounded-xl border border-slate-200 p-3 text-xs">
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
                <span>Expected Guests: {booking.guestCount}</span>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 p-3 text-xs">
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

          {/* Tamil Event Details */}
          {(Object.keys(booking.eventDetails || {}).length > 0 ||
            booking.specialRequirements) && (
            <div className="font-tamil rounded-xl border border-[#e6d3a3] bg-[#f7f1e1]/50 p-3 text-xs">
              <p className="mb-1.5 font-bold text-[#0F2942]">
                நிகழ்வு விவரங்கள் &amp; சிறப்புத் தேவைகள்
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {Object.entries(booking.eventDetails || {}).map(([k, v]) => (
                  <div key={k}>
                    <span className="text-slate-500">{k}: </span>
                    <span className="font-medium text-slate-800">{v}</span>
                  </div>
                ))}
              </div>
              {booking.specialRequirements && (
                <p className="mt-1.5 text-slate-700">
                  <span className="font-semibold">சிறப்பு தேவைகள்:</span>{" "}
                  {booking.specialRequirements}
                </p>
              )}
            </div>
          )}

          {/* Payment Summary & History */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <p className="text-[11px] text-slate-500">Total Amount</p>
                <p className="mt-0.5 text-sm font-bold text-[#0F2942]">
                  {formatCurrency(booking.totalAmount)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
                <p className="text-[11px] text-emerald-700">Total Paid</p>
                <p className="mt-0.5 text-sm font-bold text-emerald-800">
                  {formatCurrency(booking.totalPaid)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5">
                <p className="text-[11px] text-amber-700">Remaining Balance</p>
                <p className="mt-0.5 text-sm font-bold text-amber-800">
                  {formatCurrency(booking.remainingBalance)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200">
              <div className="flex items-center gap-2 border-b border-slate-100 px-3.5 py-2 text-xs font-semibold text-[#0F2942]">
                <CreditCard className="h-3.5 w-3.5 text-[#C8A24E]" />
                Payment History ({payments.length})
              </div>
              {payments.length === 0 ? (
                <p className="px-3.5 py-2.5 text-xs text-slate-500">
                  No payments recorded yet for this booking.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs"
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
                      <span className="font-bold text-emerald-700">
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
