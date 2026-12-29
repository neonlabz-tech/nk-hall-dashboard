"use client";

import * as React from "react";
import { CheckCircle2, Search, UserPlus } from "lucide-react";
import {
  DEFAULT_EVENT_CONFIGS,
  EVENT_TIME_SLOTS_TAMIL,
} from "@/config/event-forms";
import { getTodayISO } from "@/lib/format";
import {
  isValidAddress,
  isValidPhone,
  sanitizeNumericInput,
  sanitizePhoneInput,
} from "@/lib/validation";
import type {
  Booking,
  BookingStatus,
  Customer,
  EventCategoryConfig,
  EventTypeKey,
  HallCode,
} from "@/types";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface TamilBookingFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (booking: Booking) => void;
  eventConfigs?: EventCategoryConfig[];
  initialEventType?: EventTypeKey;
  initialHall?: HallCode;
  initialDate?: string;
  editingBooking?: Booking | null;
}

export function TamilBookingFormModal({
  open,
  onClose,
  onSaved,
  eventConfigs = DEFAULT_EVENT_CONFIGS,
  initialEventType = "Tamil Wedding",
  initialHall = "NK1",
  initialDate = "",
  editingBooking = null,
}: TamilBookingFormModalProps) {
  const { showToast } = useToast();
  const configs = eventConfigs.length > 0 ? eventConfigs : DEFAULT_EVENT_CONFIGS;

  const [eventType, setEventType] = React.useState<EventTypeKey>(
    editingBooking?.eventType ?? initialEventType
  );
  const [hall, setHall] = React.useState<HallCode>(
    editingBooking?.hall ?? initialHall
  );
  const [eventDate, setEventDate] = React.useState(
    editingBooking?.eventDate ?? initialDate
  );
  const [eventTime, setEventTime] = React.useState(
    editingBooking?.eventTime ?? EVENT_TIME_SLOTS_TAMIL[1].value
  );
  const [guestCount, setGuestCount] = React.useState(
    String(editingBooking?.guestCount ?? 300)
  );
  const [contactInfo, setContactInfo] = React.useState(
    editingBooking?.contactInfo ?? ""
  );
  const [specialRequirements, setSpecialRequirements] = React.useState(
    editingBooking?.specialRequirements ?? ""
  );
  const [totalAmount, setTotalAmount] = React.useState(
    String(editingBooking?.totalAmount ?? 450000)
  );
  const [bookingStatus, setBookingStatus] = React.useState<BookingStatus>(
    editingBooking?.bookingStatus ?? "Pending"
  );
  const [eventDetails, setEventDetails] = React.useState<Record<string, string>>(
    editingBooking?.eventDetails ?? {}
  );

  // Customer selection / lookup by phone
  const [customerMode, setCustomerMode] = React.useState<"existing" | "new">(
    editingBooking ? "existing" : "existing"
  );
  const [phoneQuery, setPhoneQuery] = React.useState("");
  const [matchingCustomers, setMatchingCustomers] = React.useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = React.useState(
    editingBooking?.customerId ?? ""
  );
  const [newCustomer, setNewCustomer] = React.useState({
    fullName: "",
    address: "",
    phone1: "",
    phone2: "",
  });

  const [validationError, setValidationError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [searchingCustomers, setSearchingCustomers] = React.useState(false);

  const activeConfig =
    configs.find((c) => c.eventType === eventType) ?? configs[0];

  React.useEffect(() => {
    if (!open) return;
    setValidationError("");
    if (editingBooking) {
      setEventType(editingBooking.eventType);
      setHall(editingBooking.hall);
      setEventDate(editingBooking.eventDate);
      setEventTime(editingBooking.eventTime);
      setGuestCount(String(editingBooking.guestCount));
      setContactInfo(editingBooking.contactInfo);
      setSpecialRequirements(editingBooking.specialRequirements ?? "");
      setTotalAmount(String(editingBooking.totalAmount));
      setBookingStatus(editingBooking.bookingStatus);
      setEventDetails(editingBooking.eventDetails ?? {});
      setSelectedCustomerId(editingBooking.customerId);
      setCustomerMode("existing");
    } else {
      setEventType(initialEventType);
      setHall(initialHall);
      setEventDate(initialDate || getTodayISO());
      setEventTime(EVENT_TIME_SLOTS_TAMIL[1].value);
      setGuestCount("300");
      setContactInfo("");
      setSpecialRequirements("");
      const cfg = configs.find((c) => c.eventType === initialEventType);
      setTotalAmount(String(cfg?.defaultBasePrice ?? 350000));
      setBookingStatus("Pending");
      setEventDetails({});
      setSelectedCustomerId("");
      setNewCustomer({ fullName: "", address: "", phone1: "", phone2: "" });
      setPhoneQuery("");
    }
  }, [open, editingBooking, initialEventType, initialHall, initialDate, configs]);

  React.useEffect(() => {
    if (!open || editingBooking) return;
    const cfg = configs.find((c) => c.eventType === eventType);
    if (cfg) {
      setTotalAmount(String(cfg.defaultBasePrice));
    }
  }, [eventType, open, editingBooking, configs]);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    async function loadCustomers() {
      setSearchingCustomers(true);
      try {
        const q = phoneQuery.trim()
          ? `?phone=${encodeURIComponent(phoneQuery.trim())}`
          : "";
        const res = await fetch(`/api/customers${q}`);
        if (!res.ok) return;
        const data = (await res.json()) as { customers: Customer[] };
        if (active) setMatchingCustomers(data.customers);
      } finally {
        if (active) setSearchingCustomers(false);
      }
    }
    const timer = setTimeout(loadCustomers, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, phoneQuery]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setValidationError("");

    // Tamil validation messages for all required event fields
    for (const field of activeConfig.fields) {
      if (field.required && !(eventDetails[field.key] || "").trim()) {
        setValidationError(`தயவுசெய்து "${field.tamilLabel}" விவரத்தை உள்ளிடவும்.`);
        return;
      }
    }

    if (!eventDate) {
      setValidationError("தயவுசெய்து நிகழ்வு திகதியைத் தேர்ந்தெடுக்கவும்.");
      return;
    }

    if (!editingBooking && eventDate < getTodayISO()) {
      setValidationError(
        "கடந்த தேதிகளில் புதிய முன்பதிவு செய்ய இயலாது. இன்றைய அல்லது எதிர்கால திகதியைத் தேர்ந்தெடுக்கவும்."
      );
      return;
    }

    if (!contactInfo.trim() || !isValidPhone(contactInfo)) {
      setValidationError(
        "தயவுசெய்து சரியான இலங்கை தொலைபேசி எண்ணை (உதாரணம்: 077 451 2290 அல்லது +94 77 451 2290) உள்ளிடவும்."
      );
      return;
    }

    const numericGuests = Number(guestCount);
    if (Number.isNaN(numericGuests) || numericGuests <= 0) {
      setValidationError("சரியான விருந்தினர் எண்ணிக்கையை உள்ளிடவும்.");
      return;
    }

    const numericAmount = Number(totalAmount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setValidationError("சரியான மொத்த முன்பதிவு தொகையை உள்ளிடவும்.");
      return;
    }

    if (!editingBooking) {
      if (customerMode === "existing" && !selectedCustomerId) {
        setValidationError(
          "தயவுசெய்து வாடிக்கையாளரைத் தேர்ந்தெடுக்கவும் அல்லது புதிய வாடிக்கையாளரைச் சேர்க்கவும்."
        );
        return;
      }
      if (customerMode === "new") {
        if (!newCustomer.fullName.trim()) {
          setValidationError("புதிய வாடிக்கையாளரின் முழுப் பெயரை உள்ளிடவும்.");
          return;
        }
        if (!isValidPhone(newCustomer.phone1)) {
          setValidationError(
            "சரியான முதன்மை தொலைபேசி எண்ணை (9-15 இலக்கங்கள்) உள்ளிடவும்."
          );
          return;
        }
        if (newCustomer.phone2.trim() && !isValidPhone(newCustomer.phone2)) {
          setValidationError(
            "மாற்று தொலைபேசி எண் தவறானது. சரியான 9-15 இலக்க எண்ணை உள்ளிடவும்."
          );
          return;
        }
        if (!isValidAddress(newCustomer.address)) {
          setValidationError(
            "தயவுசெய்து முழுமையான வீட்டு முகவரியை (குறைந்தது 5 எழுத்துக்கள்) உள்ளிடவும்."
          );
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      // Re-check hall availability right before saving
      const availRes = await fetch(
        `/api/availability?hall=${encodeURIComponent(hall)}&date=${encodeURIComponent(eventDate)}${
          editingBooking ? `&excludeBookingId=${encodeURIComponent(editingBooking.id)}` : ""
        }`
      );
      if (availRes.ok && bookingStatus !== "Cancelled") {
        const avail = (await availRes.json()) as {
          available: boolean;
          status: string;
        };
        if (!avail.available) {
          setValidationError(
            `${hall} மண்டபம் ${eventDate} அன்று ஏற்கனவே முன்பதிவு செய்யப்பட்டுள்ளது (${avail.status}). வேறு திகதி அல்லது மண்டபத்தைத் தேர்ந்தெடுக்கவும்.`
          );
          setSubmitting(false);
          return;
        }
      }

      const url = editingBooking
        ? `/api/bookings/${editingBooking.id}`
        : "/api/bookings";
      const method = editingBooking ? "PATCH" : "POST";

      const payload = editingBooking
        ? {
            eventType,
            hall,
            eventDate,
            eventTime,
            guestCount: numericGuests,
            contactInfo,
            specialRequirements,
            eventDetails,
            totalAmount: numericAmount,
            bookingStatus,
          }
        : {
            customerId: customerMode === "existing" ? selectedCustomerId : undefined,
            newCustomer: customerMode === "new" ? newCustomer : undefined,
            eventType,
            hall,
            eventDate,
            eventTime,
            guestCount: numericGuests,
            contactInfo,
            specialRequirements,
            eventDetails,
            totalAmount: numericAmount,
            bookingStatus,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { booking?: Booking; error?: string };
      if (!res.ok || !data.booking) {
        setValidationError(
          data.error || "முன்பதிவைச் சேமிப்பதில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்."
        );
        return;
      }

      showToast(
        editingBooking
          ? `Booking ${data.booking.id} updated successfully.`
          : `Booking ${data.booking.id} created successfully.`,
        "success"
      );
      onSaved(data.booking);
      onClose();
    } catch {
      setValidationError("இணைய இணைப்பில் பிழை ஏற்பட்டுள்ளது. மீண்டும் முயற்சிக்கவும்.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={activeConfig.tamilTitle}
      description={activeConfig.tamilDescription}
      size="2xl"
      tamilHeader
    >
      <form onSubmit={handleSubmit} className="font-tamil space-y-5">
        {/* Tamil Instructions Banner */}
        <div className="rounded-xl border border-[#e6d3a3] bg-[#f7f1e1]/70 px-4 py-3 text-xs leading-relaxed text-[#6b4f12]">
          {activeConfig.tamilInstructions}
        </div>

        {validationError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {validationError}
          </div>
        )}

        {/* Event Type & Hall Selection */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              நிகழ்வு வகை <span className="text-rose-500">*</span>
            </label>
            <select
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value as EventTypeKey);
                if (!editingBooking) setEventDetails({});
              }}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
            >
              {configs.map((cfg) => (
                <option key={cfg.id} value={cfg.eventType}>
                  {cfg.tamilTitle.replace(" மண்டப முன்பதிவு படிவம்", "").replace(" முன்பதிவு படிவம்", "")}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              நிகழ்வு வகையை மாற்றினால் அதற்கேற்ற படிவம் தானாகத் திறக்கும்
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              மண்டபம் <span className="text-rose-500">*</span>
            </label>
            <select
              value={hall}
              onChange={(e) => setHall(e.target.value as HallCode)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
            >
              <option value="NK1">NK1 மண்டபம் (பெரிய மண்டபம்)</option>
              <option value="NK2">NK2 மண்டபம் (நவீன மண்டபம்)</option>
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              NK1 மற்றும் NK2 மண்டபங்களுக்கு தனித்தனி கிடைக்கும் தன்மை
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              முன்பதிவு நிலை
            </label>
            <select
              value={bookingStatus}
              onChange={(e) => setBookingStatus(e.target.value as BookingStatus)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
            >
              <option value="Pending">நிலுவையில் உள்ளது (Pending)</option>
              <option value="Confirmed">உறுதிப்படுத்தப்பட்டது (Confirmed)</option>
              <option value="Hold">தற்காலிக நிறுத்தம் (Hold)</option>
              {editingBooking && (
                <option value="Cancelled">ரத்து செய்யப்பட்டது (Cancelled)</option>
              )}
            </select>
          </div>
        </div>

        {/* Dynamic Event-Specific Tamil Fields */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
            நிகழ்வு சிறப்பு விவரங்கள்
          </h4>
          <div className="grid gap-4 sm:grid-cols-2">
            {activeConfig.fields.map((field) => (
              <div key={field.key}>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {field.tamilLabel}{" "}
                  {field.required && <span className="text-rose-500">*</span>}
                </label>
                {field.type === "textarea" ? (
                  <textarea
                    rows={2}
                    value={eventDetails[field.key] ?? ""}
                    onChange={(e) =>
                      setEventDetails((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    placeholder={field.tamilPlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
                  />
                ) : (
                  <input
                    type={field.type === "number" ? "number" : "text"}
                    value={eventDetails[field.key] ?? ""}
                    onChange={(e) =>
                      setEventDetails((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    placeholder={field.tamilPlaceholder}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
                  />
                )}
                {field.tamilDescription && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    {field.tamilDescription}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Date, Time, Guests, Contact, Amount */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              நிகழ்வு திகதி <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              min={!editingBooking ? getTodayISO() : undefined}
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              நிகழ்வு நேரம் <span className="text-rose-500">*</span>
            </label>
            <select
              value={eventTime}
              onChange={(e) => setEventTime(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
            >
              {EVENT_TIME_SLOTS_TAMIL.map((slot) => (
                <option key={slot.value} value={slot.value}>
                  {slot.tamilLabel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              விருந்தினர் எண்ணிக்கை <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={guestCount}
              onChange={(e) => setGuestCount(sanitizeNumericInput(e.target.value))}
              placeholder="உதாரணம்: 500"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              தொடர்பு விவரங்கள் (இலங்கை எண்) <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={contactInfo}
              onChange={(e) => setContactInfo(sanitizePhoneInput(e.target.value))}
              placeholder="077 123 4567 / +94 77 123 4567"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              மொத்த முன்பதிவு தொகை (LKR) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                LKR
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={totalAmount}
                onChange={(e) =>
                  setTotalAmount(sanitizeNumericInput(e.target.value))
                }
                placeholder="450000"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-12 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Customer Linking (Search by phone before adding new) */}
        {!editingBooking && (
          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-[#0F2942]">
                வாடிக்கையாளர் இணைப்பு
              </h4>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCustomerMode("existing")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    customerMode === "existing"
                      ? "bg-[#0F2942] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  தொலைபேசி மூலம் தேடுக
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerMode("new")}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    customerMode === "new"
                      ? "bg-[#0F2942] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  புதிய வாடிக்கையாளர்
                </button>
              </div>
            </div>

            {customerMode === "existing" ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phoneQuery}
                    onChange={(e) =>
                      setPhoneQuery(sanitizePhoneInput(e.target.value))
                    }
                    placeholder="இலங்கை தொலைபேசி எண்ணால் தேடவும் (உதாரணம்: 077 451 2290)..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div className="max-h-36 space-y-1.5 overflow-y-auto">
                  {searchingCustomers ? (
                    <p className="py-2 text-xs text-slate-500">
                      வாடிக்கையாளர்கள் தேடப்படுகிறார்கள்...
                    </p>
                  ) : matchingCustomers.length === 0 ? (
                    <p className="py-2 text-xs text-slate-500">
                      பொருந்தும் வாடிக்கையாளர் இல்லை. புதிய வாடிக்கையாளராகச் சேர்க்கவும்.
                    </p>
                  ) : (
                    matchingCustomers.map((c) => {
                      const selected = selectedCustomerId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCustomerId(c.id);
                            if (!contactInfo) setContactInfo(c.phone1);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? "border-[#0F2942] bg-[#0F2942]/5 text-[#0F2942]"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div>
                            <p className="font-semibold">{c.fullName}</p>
                            <p className="text-[11px] text-slate-500">
                              {c.phone1} &bull; {c.address}
                            </p>
                          </div>
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    வாடிக்கையாளர் முழுப் பெயர் <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newCustomer.fullName}
                    onChange={(e) =>
                      setNewCustomer((p) => ({ ...p, fullName: e.target.value }))
                    }
                    placeholder="முழுப் பெயரை உள்ளிடவும்"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    தொலைபேசி எண் 1 (இலங்கை எண்) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={newCustomer.phone1}
                    onChange={(e) => {
                      const val = sanitizePhoneInput(e.target.value);
                      setNewCustomer((p) => ({ ...p, phone1: val }));
                      if (!contactInfo) setContactInfo(val);
                    }}
                    placeholder="077 451 2290"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    தொலைபேசி எண் 2 (விருப்பம்)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={newCustomer.phone2}
                    onChange={(e) =>
                      setNewCustomer((p) => ({
                        ...p,
                        phone2: sanitizePhoneInput(e.target.value),
                      }))
                    }
                    placeholder="021 222 4410"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    முகவரி
                  </label>
                  <input
                    type="text"
                    value={newCustomer.address}
                    onChange={(e) =>
                      setNewCustomer((p) => ({ ...p, address: e.target.value }))
                    }
                    placeholder="வீட்டு முகவரியை உள்ளிடவும்"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Special Requirements */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            சிறப்பு தேவைகள் / மேலதிக குறிப்புகள்
          </label>
          <textarea
            rows={3}
            value={specialRequirements}
            onChange={(e) => setSpecialRequirements(e.target.value)}
            placeholder="மேடை அலங்காரம், உணவு ஏற்பாடு, ஒலி-ஒளி அமைப்பு அல்லது பிற சிறப்புத் தேவைகளைக் குறிப்பிடவும்..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            ரத்து செய்
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting
              ? "சேமிக்கப்படுகிறது..."
              : editingBooking
                ? "மாற்றங்களைச் சேமி"
                : "முன்பதிவை உறுதிப்படுத்து"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
