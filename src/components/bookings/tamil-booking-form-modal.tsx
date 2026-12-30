"use client";

import * as React from "react";
import { CheckCircle2, Download, Printer, Search, UserPlus } from "lucide-react";
import {
  DEFAULT_EVENT_CONFIGS,
  EVENT_TIME_SLOTS_TAMIL,
  isHinduWeddingEventType,
  isWeddingEventType,
  SAMBAL_OPTIONS,
} from "@/config/event-forms";
import { getTodayISO } from "@/lib/format";
import { printNKApplicationForm } from "@/lib/print-booking-form";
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
  initialEventType = "Hindu Wedding",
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
    editingBooking?.eventTime ?? ""
  );
  const [guestCount, setGuestCount] = React.useState(
    editingBooking?.guestCount ? String(editingBooking.guestCount) : ""
  );
  const [contactInfo, setContactInfo] = React.useState(
    editingBooking?.contactInfo ?? ""
  );
  const [specialRequirements, setSpecialRequirements] = React.useState(
    editingBooking?.specialRequirements ?? ""
  );
  const [totalAmount, setTotalAmount] = React.useState(
    editingBooking?.totalAmount ? String(editingBooking.totalAmount) : ""
  );
  const [advanceAmount, setAdvanceAmount] = React.useState(
    editingBooking?.totalPaid ? String(editingBooking.totalPaid) : ""
  );
  const [bookingStatus, setBookingStatus] = React.useState<BookingStatus>(
    editingBooking?.bookingStatus ?? "Pending"
  );
  const [eventDetails, setEventDetails] = React.useState<Record<string, string>>(
    editingBooking?.eventDetails ?? {}
  );

  // Customer selection / lookup by phone
  const [customerMode, setCustomerMode] = React.useState<"existing" | "new">(
    "existing"
  );
  const [phoneQuery, setPhoneQuery] = React.useState("");
  const [matchingCustomers, setMatchingCustomers] = React.useState<Customer[]>(
    []
  );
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
    configs.find((c) => c.eventType === eventType) ??
    DEFAULT_EVENT_CONFIGS.find((c) => c.eventType === eventType) ??
    DEFAULT_EVENT_CONFIGS[0];

  const isWedding = isWeddingEventType(eventType);
  const isHinduWedding = isHinduWeddingEventType(eventType);
  const isPuberty = eventType === "Puberty Function";

  const setDetail = (key: string, value: string) => {
    setEventDetails((prev) => ({ ...prev, [key]: value }));
  };

  React.useEffect(() => {
    if (!open) return;
    setValidationError("");
    if (editingBooking) {
      const normalizedType =
        (editingBooking.eventType as string) === "Tamil Wedding"
          ? "Hindu Wedding"
          : editingBooking.eventType;
      setEventType(normalizedType);
      setHall(editingBooking.hall);
      setEventDate(editingBooking.eventDate);
      setEventTime(editingBooking.eventTime);
      setGuestCount(String(editingBooking.guestCount));
      setContactInfo(editingBooking.contactInfo);
      setSpecialRequirements(editingBooking.specialRequirements ?? "");
      setTotalAmount(
        editingBooking.totalAmount ? String(editingBooking.totalAmount) : ""
      );
      setAdvanceAmount(
        editingBooking.totalPaid ? String(editingBooking.totalPaid) : ""
      );
      setBookingStatus(editingBooking.bookingStatus);
      setEventDetails(editingBooking.eventDetails ?? {});
      setSelectedCustomerId(editingBooking.customerId);
      setCustomerMode("existing");
    } else {
      setEventType(initialEventType);
      setHall(initialHall);
      setEventDate(initialDate || "");
      setEventTime("");
      setGuestCount("");
      setContactInfo("");
      setSpecialRequirements("");
      setTotalAmount("");
      setAdvanceAmount("");
      setBookingStatus("Pending");
      setEventDetails({});
      setSelectedCustomerId("");
      setNewCustomer({ fullName: "", address: "", phone1: "", phone2: "" });
      setPhoneQuery("");
    }
  }, [open, editingBooking, initialEventType, initialHall, initialDate]);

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

    if (contactInfo.trim() && !isValidPhone(contactInfo)) {
      setValidationError(
        "தயவுசெய்து சரியான இலங்கை தொலைபேசி எண்ணை (உதாரணம்: 077 451 2290 அல்லது +94 77 451 2290) உள்ளிடவும்."
      );
      return;
    }

    const numericGuests = guestCount.trim() ? Number(guestCount) : 0;
    const numericAmount = totalAmount.trim() ? Number(totalAmount) : 0;
    const numericAdvance = advanceAmount.trim() ? Number(advanceAmount) : 0;

    if (!editingBooking && customerMode === "new") {
      if (newCustomer.phone1.trim() && !isValidPhone(newCustomer.phone1)) {
        setValidationError(
          "சரியான முதன்மை தொலைபேசி எண்ணை (இலங்கை எண்) உள்ளிடவும்."
        );
        return;
      }
      if (newCustomer.phone2.trim() && !isValidPhone(newCustomer.phone2)) {
        setValidationError("மாற்று தொலைபேசி எண் தவறானது.");
        return;
      }
      if (newCustomer.address.trim() && !isValidAddress(newCustomer.address)) {
        setValidationError(
          "தயவுசெய்து முழுமையான வீட்டு முகவரியை (குறைந்தது 5 எழுத்துக்கள்) உள்ளிடவும்."
        );
        return;
      }
    }

    // Validate optional phone fields only when filled
    const optionalPhones: Array<[string, string]> = [
      ["phone2", "தொலைபேசி இல (2)"],
      ["phone3", "தொலைபேசி இல (3)"],
      ["parentPhone1", "பெற்றோர் தொலைபேசி இல (1)"],
      ["parentPhone2", "பெற்றோர் தொலைபேசி இல (2)"],
      ["gurukkalPhone", "குருக்கள் தொலைபேசி எண்"],
      ["assistantPhone", "உதவியாளர் தொலைபேசி எண்"],
      ["manavaraiMakerPhone", "மணவறை செய்பவர் தொலைபேசி எண்"],
      ["decoratorPhone", "அலங்காரம் செய்பவர் தொலைபேசி எண்"],
      ["videoPhone", "வீடியோ தொலைபேசி எண்"],
    ];
    for (const [key, label] of optionalPhones) {
      const val = (eventDetails[key] || "").trim();
      if (val && !isValidPhone(val)) {
        setValidationError(`${label} தவறானது. சரியான இலங்கை எண்ணை உள்ளிடவும்.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const availRes = await fetch(
        `/api/availability?hall=${encodeURIComponent(hall)}&date=${encodeURIComponent(eventDate)}${
          editingBooking
            ? `&excludeBookingId=${encodeURIComponent(editingBooking.id)}`
            : ""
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

      // Keep ONLY filled (non-empty) fields relevant to the chosen event type
      const WEDDING_ONLY_KEYS = new Set([
        "groomName",
        "groomArrivalTime",
        "groomAddress",
        "brideName",
        "brideAddress",
        "lampRequired",
        "extraGarland",
      ]);
      const HINDU_ONLY_KEYS = new Set([
        "gurukkalName",
        "gurukkalPhone",
        "assistantName",
        "assistantPhone",
      ]);
      const PUBERTY_ONLY_KEYS = new Set([
        "fatherName",
        "motherName",
        "daughterName",
        "daughterAddress",
        "parentPhone1",
        "parentPhone2",
        "oonjal",
        "pallakku",
        "adukkuVilakku",
        "pooThattu",
        "kuthuVilakku",
        "kamatchiVilakku",
        "mayilVilakku",
        "thattu11",
        "aandalMaalai",
      ]);

      const finalDetails: Record<string, string> = {};
      for (const [k, v] of Object.entries(eventDetails)) {
        const trimmed = (v || "").trim();
        if (!trimmed) continue;
        if (!isHinduWedding && HINDU_ONLY_KEYS.has(k)) continue;
        if (!isWedding && WEDDING_ONLY_KEYS.has(k)) continue;
        if (!isPuberty && PUBERTY_ONLY_KEYS.has(k)) continue;
        finalDetails[k] = trimmed;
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
            eventDetails: finalDetails,
            totalAmount: numericAmount,
            bookingStatus,
          }
        : {
            customerId:
              customerMode === "existing" ? selectedCustomerId : undefined,
            newCustomer: customerMode === "new" ? newCustomer : undefined,
            eventType,
            hall,
            eventDate,
            eventTime,
            guestCount: numericGuests,
            contactInfo,
            specialRequirements,
            eventDetails: finalDetails,
            totalAmount: numericAmount,
            advanceAmount: numericAdvance,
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
          data.error ||
            "முன்பதிவைச் சேமிப்பதில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்."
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

  function handlePrintCurrentForm(mode: "print" | "download" = "print") {
    const selectedCustomer =
      matchingCustomers.find((c) => c.id === selectedCustomerId) ?? null;
    const customerName =
      editingBooking?.customerName ||
      selectedCustomer?.fullName ||
      newCustomer.fullName ||
      eventDetails.applicantName ||
      "";
    const customerAddress =
      selectedCustomer?.address ||
      newCustomer.address ||
      eventDetails.applicantAddress ||
      "";
    const customerPhone =
      contactInfo || selectedCustomer?.phone1 || newCustomer.phone1 || "";

    const draftBooking: Booking = {
      id: editingBooking?.id || "DRAFT",
      customerId: editingBooking?.customerId || selectedCustomerId || "NEW",
      customerName,
      eventName:
        editingBooking?.eventName ||
        (isWedding && eventDetails.groomName && eventDetails.brideName
          ? `${eventDetails.brideName} & ${eventDetails.groomName}`
          : isPuberty && eventDetails.daughterName
            ? eventDetails.daughterName
            : eventType === "Birthday Party" && eventDetails.birthdayPersonName
              ? `${eventDetails.birthdayPersonName} Birthday`
              : eventType === "Special events" && eventDetails.specialEventTitle
                ? eventDetails.specialEventTitle
                : eventType === "Other Events" && eventDetails.customEventTitle
                  ? eventDetails.customEventTitle
                  : eventType),
      eventType,
      hall,
      bookingDate: editingBooking?.bookingDate || "",
      eventDate: eventDate || "",
      eventTime,
      guestCount: Number(guestCount) || 0,
      contactInfo: customerPhone,
      specialRequirements,
      eventDetails,
      totalAmount: Number(totalAmount) || 0,
      totalPaid: editingBooking
        ? editingBooking.totalPaid
        : Number(advanceAmount) || 0,
      remainingBalance: editingBooking
        ? editingBooking.remainingBalance
        : Math.max(0, (Number(totalAmount) || 0) - (Number(advanceAmount) || 0)),
      paymentStatus: editingBooking?.paymentStatus ?? "Unpaid",
      bookingStatus,
      createdBy: editingBooking?.createdBy || "Admin",
      createdAt: editingBooking?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const draftCustomer: Customer | null = customerName
      ? {
          id: draftBooking.customerId,
          fullName: customerName,
          address: customerAddress,
          phone1: customerPhone,
          phone2: selectedCustomer?.phone2 || newCustomer.phone2 || "",
          createdAt: getTodayISO(),
        }
      : null;

    printNKApplicationForm({
      booking: draftBooking,
      customer: draftCustomer,
      payments: [],
      includeGurukkalPage: isHinduWedding,
      mode,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={activeConfig.tamilTitle}
      description={activeConfig.tamilDescription}
      size="2xl"
      tamilHeader
      headerActions={
        <>
          <button
            type="button"
            onClick={() => handlePrintCurrentForm("print")}
            title="Print Form"
            aria-label="Print Form"
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Printer className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => handlePrintCurrentForm("download")}
            title="Download PDF"
            aria-label="Download PDF"
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Download className="h-4.5 w-4.5" />
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="font-tamil space-y-5">
        {validationError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {validationError}
          </div>
        )}

        {/* 1. Event Type, Hall & Status */}
        <div className="grid gap-3.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              நிகழ்ச்சியின் தன்மை
            </label>
            <select
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value as EventTypeKey);
              }}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
            >
              {DEFAULT_EVENT_CONFIGS.map((cfg) => (
                <option key={cfg.id} value={cfg.eventType}>
                  {cfg.tamilTitle
                    .replace(" மண்டப முன்பதிவு படிவம்", "")
                    .replace(" முன்பதிவு படிவம்", "")}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              மண்டபம் (NK)
            </label>
            <select
              value={hall}
              onChange={(e) => setHall(e.target.value as HallCode)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
            >
              <option value="NK1">NK1 மண்டபம்</option>
              <option value="NK2">NK2 மண்டபம்</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              முன்பதிவு நிலை
            </label>
            <select
              value={bookingStatus}
              onChange={(e) => setBookingStatus(e.target.value as BookingStatus)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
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

        {/* 2. Customer / Applicant Selection */}
        {!editingBooking && (
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-[#0F2942]">
                விண்ணப்பதாரி / வாடிக்கையாளர் விவரம்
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
              <div className="space-y-2.5">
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
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div className="max-h-32 space-y-1.5 overflow-y-auto">
                  {searchingCustomers ? (
                    <p className="py-1 text-xs text-slate-500">
                      தேடப்படுகிறது...
                    </p>
                  ) : matchingCustomers.length === 0 ? (
                    <p className="py-1 text-xs text-slate-500">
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
                            setContactInfo(c.phone1);
                            setDetail("applicantName", c.fullName);
                            setDetail("applicantAddress", c.address);
                            setDetail("phone1", c.phone1);
                            setDetail("contactName1", c.fullName);
                            if (c.phone2) setDetail("phone2", c.phone2);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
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
                    விண்ணப்பதாரியின் பெயர்
                  </label>
                  <input
                    type="text"
                    value={newCustomer.fullName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewCustomer((p) => ({ ...p, fullName: val }));
                      setDetail("applicantName", val);
                      setDetail("contactName1", val);
                    }}
                    placeholder="முழுப் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    தொலைபேசி இல (1)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={newCustomer.phone1}
                    onChange={(e) => {
                      const val = sanitizePhoneInput(e.target.value);
                      setNewCustomer((p) => ({ ...p, phone1: val }));
                      setContactInfo(val);
                      setDetail("phone1", val);
                    }}
                    placeholder="077 451 2290"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    தொலைபேசி இல (2)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={newCustomer.phone2}
                    onChange={(e) => {
                      const val = sanitizePhoneInput(e.target.value);
                      setNewCustomer((p) => ({ ...p, phone2: val }));
                      setDetail("phone2", val);
                    }}
                    placeholder="021 222 4410"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    முகவரி
                  </label>
                  <input
                    type="text"
                    value={newCustomer.address}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewCustomer((p) => ({ ...p, address: val }));
                      setDetail("applicantAddress", val);
                    }}
                    placeholder="முழு முகவரி"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. Wedding Form vs Other Events Form */}
        {isWedding ? (
          <div className="space-y-4">
            {/* Additional Contacts (2 & 3) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                மேலதிக தொடர்பு எண்கள் (தொலைபேசி 2 &amp; 3)
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    தொலைபேசி இல (2)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.phone2 ?? ""}
                    onChange={(e) =>
                      setDetail("phone2", sanitizePhoneInput(e.target.value))
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பெயர் (2)
                  </label>
                  <input
                    type="text"
                    value={eventDetails.contactName2 ?? ""}
                    onChange={(e) => setDetail("contactName2", e.target.value)}
                    placeholder="தொடர்பு நபர் 2"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    தொலைபேசி இல (3)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.phone3 ?? ""}
                    onChange={(e) =>
                      setDetail("phone3", sanitizePhoneInput(e.target.value))
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பெயர் (3)
                  </label>
                  <input
                    type="text"
                    value={eventDetails.contactName3 ?? ""}
                    onChange={(e) => setDetail("contactName3", e.target.value)}
                    placeholder="தொடர்பு நபர் 3"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Groom & Bride Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                மணமகன் &amp; மணமகள் விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    மணமகன் பெயர் (மகன்)
                  </label>
                  <input
                    type="text"
                    value={eventDetails.groomName ?? ""}
                    onChange={(e) => setDetail("groomName", e.target.value)}
                    placeholder="மணமகனின் முழுப் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    வரும் நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.groomArrivalTime ?? ""}
                    onChange={(e) =>
                      setDetail("groomArrivalTime", e.target.value)
                    }
                    placeholder="உதாரணம்: காலை 08:30 AM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    மணமகன் முகவரி
                  </label>
                  <input
                    type="text"
                    value={eventDetails.groomAddress ?? ""}
                    onChange={(e) => setDetail("groomAddress", e.target.value)}
                    placeholder="மணமகனின் முகவரி"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    மணமகள் பெயர் (மகள்)
                  </label>
                  <input
                    type="text"
                    value={eventDetails.brideName ?? ""}
                    onChange={(e) => setDetail("brideName", e.target.value)}
                    placeholder="மணமகளின் முழுப் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    மணமகள் முகவரி
                  </label>
                  <input
                    type="text"
                    value={eventDetails.brideAddress ?? ""}
                    onChange={(e) => setDetail("brideAddress", e.target.value)}
                    placeholder="மணமகளின் முகவரி"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Schedule, AC & Dining Times */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                திகதி &amp; நேர விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    நடைபெறும் திகதி
                  </label>
                  <input
                    type="date"
                    min={!editingBooking ? getTodayISO() : undefined}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    நிகழ்வு நேரம்
                  </label>
                  <select
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும்</option>
                    {EVENT_TIME_SLOTS_TAMIL.map((slot) => (
                      <option key={slot.value} value={slot.value}>
                        {slot.tamilLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    முகூர்த்த நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.muhurthamTime ?? ""}
                    onChange={(e) => setDetail("muhurthamTime", e.target.value)}
                    placeholder="09:00 AM - 10:30 AM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    5Hours AC நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.acHoursTime ?? ""}
                    onChange={(e) => setDetail("acHoursTime", e.target.value)}
                    placeholder="09:00 AM - 02:00 PM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    மதிய போசனம் ஆரம்பிக்கும் நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.lunchStartTime ?? ""}
                    onChange={(e) =>
                      setDetail("lunchStartTime", e.target.value)
                    }
                    placeholder="12:00 PM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    விருந்தினர்களின் தொகை
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={guestCount}
                    onChange={(e) =>
                      setGuestCount(sanitizeNumericInput(e.target.value))
                    }
                    placeholder="500"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 1: Hall Services (மண்டப வசதிகள்) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                மண்டப வசதிகள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    விளக்கு தேவைப்படின்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.lampRequired ?? ""}
                    onChange={(e) => setDetail("lampRequired", e.target.value)}
                    placeholder="ஆம் / இல்லை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மேலதிக மாலை தேவைப்படின்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.extraGarland ?? ""}
                    onChange={(e) => setDetail("extraGarland", e.target.value)}
                    placeholder="எண்ணிக்கை / விபரம்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பூக்கொட்டுதல்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.flowerShower ?? ""}
                    onChange={(e) => setDetail("flowerShower", e.target.value)}
                    placeholder="ஆம் / இல்லை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    தவில் கொண்டுவரின்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.thavilOption ?? ""}
                    onChange={(e) => setDetail("thavilOption", e.target.value)}
                    placeholder="வெளி தவில் விபரம்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    NK தவில்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.nkThavil ?? ""}
                    onChange={(e) => setDetail("nkThavil", e.target.value)}
                    placeholder="ஆம் / இல்லை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Box 2: Manavarai & Decor (மணவறை & அலங்காரம்) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                மணவறை &amp; அலங்காரம்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மேலதிக மணவறை (Natural / Artificial)
                  </label>
                  <select
                    value={eventDetails.externalManavaraiType ?? ""}
                    onChange={(e) =>
                      setDetail("externalManavaraiType", e.target.value)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேவையில்லை</option>
                    <option value="Natural">Natural</option>
                    <option value="Artificial">Artificial</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மணவறை செய்பவரின் பெயர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.manavaraiMakerName ?? ""}
                    onChange={(e) =>
                      setDetail("manavaraiMakerName", e.target.value)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மணவறை செய்பவர் TP
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.manavaraiMakerPhone ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "manavaraiMakerPhone",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    NK மணவறை அலங்காரம்
                  </label>
                  <select
                    value={eventDetails.nkManavaraiDecorType ?? ""}
                    onChange={(e) =>
                      setDetail("nkManavaraiDecorType", e.target.value)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேவையில்லை</option>
                    <option value="Natural">Natural</option>
                    <option value="Artificial">Artificial</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    அலங்காரம் செய்பவர் TP
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.decoratorPhone ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "decoratorPhone",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 3: Video Details (வீடியோ விவரங்கள்) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                வீடியோ விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    வீடியோ பெயர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.videoName ?? ""}
                    onChange={(e) => setDetail("videoName", e.target.value)}
                    placeholder="வீடியோ ஸ்டுடியோ / பதிவாளர் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    வீடியோ TP
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.videoPhone ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "videoPhone",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 4: Feast Details (விருந்து விவரங்கள்) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                விருந்து விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    சம்பல் வகை
                  </label>
                  <select
                    value={eventDetails.sambalChoice ?? ""}
                    onChange={(e) => setDetail("sambalChoice", e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும் (விருப்பம்)</option>
                    {SAMBAL_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பன்னீர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.paneer ?? ""}
                    onChange={(e) => setDetail("paneer", e.target.value)}
                    placeholder="ஆம் / அளவு"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மேலதிக கறி / விருந்தின் மாற்றங்கள்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.extraCurry ?? ""}
                    onChange={(e) => setDetail("extraCurry", e.target.value)}
                    placeholder="மேலதிக கறி விவரங்கள்..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Optional Gurukkal Section — ONLY for Hindu Wedding */}
            {isHinduWedding && (
              <div className="rounded-xl border border-[#e6d3a3] bg-[#faf6ec]/70 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#0F2942]">
                    குருக்கள் விவரங்கள் (இந்து திருமணம் மட்டும் - விருப்பம்)
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    இப்போது அல்லது பின்னர் சேர்க்கலாம்
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      குருக்களின் பெயர்
                    </label>
                    <input
                      type="text"
                      value={eventDetails.gurukkalName ?? ""}
                      onChange={(e) =>
                        setDetail("gurukkalName", e.target.value)
                      }
                      placeholder="குருக்களின் பெயர்"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      குருக்கள் TP NO
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={eventDetails.gurukkalPhone ?? ""}
                      onChange={(e) =>
                        setDetail(
                          "gurukkalPhone",
                          sanitizePhoneInput(e.target.value)
                        )
                      }
                      placeholder="077 ..."
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      உதவியாளர் பெயர்
                    </label>
                    <input
                      type="text"
                      value={eventDetails.assistantName ?? ""}
                      onChange={(e) =>
                        setDetail("assistantName", e.target.value)
                      }
                      placeholder="உதவியாளர் பெயர்"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      உதவியாளர் TP NO
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={eventDetails.assistantPhone ?? ""}
                      onChange={(e) =>
                        setDetail(
                          "assistantPhone",
                          sanitizePhoneInput(e.target.value)
                        )
                      }
                      placeholder="077 ..."
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : isPuberty ? (
          /* Puberty Function Form (NK Function Hall - பூப்புனிதநீராட்டு விழா) */
          <div className="space-y-4">
            {/* Box 1: Daughter & Parents Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                மகள் &amp; பெற்றோர் விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    அப்பா பெயர் (மகளுடைய)
                  </label>
                  <input
                    type="text"
                    value={eventDetails.fatherName ?? ""}
                    onChange={(e) => setDetail("fatherName", e.target.value)}
                    placeholder="தந்தையின் முழுப் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    அம்மா பெயர் (மகளுடைய)
                  </label>
                  <input
                    type="text"
                    value={eventDetails.motherName ?? ""}
                    onChange={(e) => setDetail("motherName", e.target.value)}
                    placeholder="தாயாரின் முழுப் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    மகள் பெயர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.daughterName ?? ""}
                    onChange={(e) => setDetail("daughterName", e.target.value)}
                    placeholder="விழா நாயகியின் முழுப் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    முகவரி
                  </label>
                  <input
                    type="text"
                    value={eventDetails.daughterAddress ?? ""}
                    onChange={(e) =>
                      setDetail("daughterAddress", e.target.value)
                    }
                    placeholder="முழு முகவரி"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    பெற்றோர் தொலைபேசி இல (1)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.parentPhone1 ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "parentPhone1",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    பெற்றோர் தொலைபேசி இல (2)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.parentPhone2 ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "parentPhone2",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 2: Schedule, AC, Cake & Lunch */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                திகதி &amp; நேர விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    நடைபெறும் திகதி
                  </label>
                  <input
                    type="date"
                    min={!editingBooking ? getTodayISO() : undefined}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    நிகழ்வு நேரம்
                  </label>
                  <select
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும்</option>
                    {EVENT_TIME_SLOTS_TAMIL.map((slot) => (
                      <option key={slot.value} value={slot.value}>
                        {slot.tamilLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    முகூர்த்த நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.muhurthamTime ?? ""}
                    onChange={(e) => setDetail("muhurthamTime", e.target.value)}
                    placeholder="09:00 AM - 10:30 AM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    5Hours AC நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.acHoursTime ?? ""}
                    onChange={(e) => setDetail("acHoursTime", e.target.value)}
                    placeholder="09:00 AM - 02:00 PM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    கேக் வெட்டுஇருப்பின் நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.cakeCuttingTime ?? ""}
                    onChange={(e) =>
                      setDetail("cakeCuttingTime", e.target.value)
                    }
                    placeholder="11:30 AM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    மதிய போசனம் ஆரம்பிக்கும் நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.lunchStartTime ?? ""}
                    onChange={(e) =>
                      setDetail("lunchStartTime", e.target.value)
                    }
                    placeholder="12:30 PM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    விருந்தினர்களின் தொகை
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={guestCount}
                    onChange={(e) =>
                      setGuestCount(sanitizeNumericInput(e.target.value))
                    }
                    placeholder="350"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 3: Puberty Ceremony Items & Hall Amenities */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                மண்டப வசதிகள் &amp; விழா பொருட்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    ஊஞ்சல்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.oonjal ?? ""}
                    onChange={(e) => setDetail("oonjal", e.target.value)}
                    placeholder="ஆம் / இல்லை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பல்லக்கு
                  </label>
                  <input
                    type="text"
                    value={eventDetails.pallakku ?? ""}
                    onChange={(e) => setDetail("pallakku", e.target.value)}
                    placeholder="ஆம் / இல்லை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    அடுக்குவிளக்கு
                  </label>
                  <input
                    type="text"
                    value={eventDetails.adukkuVilakku ?? ""}
                    onChange={(e) => setDetail("adukkuVilakku", e.target.value)}
                    placeholder="ஆம் / எண்ணிக்கை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பூதட்டு (5, 7, 9, 11)
                  </label>
                  <select
                    value={eventDetails.pooThattu ?? ""}
                    onChange={(e) => setDetail("pooThattu", e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும்</option>
                    <option value="5">5</option>
                    <option value="7">7</option>
                    <option value="9">9</option>
                    <option value="11">11</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    குத்துவிளக்கு (5, 7, 9, 11)
                  </label>
                  <select
                    value={eventDetails.kuthuVilakku ?? ""}
                    onChange={(e) => setDetail("kuthuVilakku", e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும்</option>
                    <option value="5">5</option>
                    <option value="7">7</option>
                    <option value="9">9</option>
                    <option value="11">11</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    காமாட்சிவிளக்கு (5, 7, 9, 11)
                  </label>
                  <select
                    value={eventDetails.kamatchiVilakku ?? ""}
                    onChange={(e) =>
                      setDetail("kamatchiVilakku", e.target.value)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும்</option>
                    <option value="5">5</option>
                    <option value="7">7</option>
                    <option value="9">9</option>
                    <option value="11">11</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மயில்விளக்கு (5, 7, 9, 11)
                  </label>
                  <select
                    value={eventDetails.mayilVilakku ?? ""}
                    onChange={(e) => setDetail("mayilVilakku", e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும்</option>
                    <option value="5">5</option>
                    <option value="7">7</option>
                    <option value="9">9</option>
                    <option value="11">11</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    தட்டு (11)
                  </label>
                  <input
                    type="text"
                    value={eventDetails.thattu11 ?? ""}
                    onChange={(e) => setDetail("thattu11", e.target.value)}
                    placeholder="11 / ஆம்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    ஆண்டாள்மாலை
                  </label>
                  <input
                    type="text"
                    value={eventDetails.aandalMaalai ?? ""}
                    onChange={(e) => setDetail("aandalMaalai", e.target.value)}
                    placeholder="ஆம் / எண்ணிக்கை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பூக்கொட்டுதல்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.flowerShower ?? ""}
                    onChange={(e) => setDetail("flowerShower", e.target.value)}
                    placeholder="ஆம் / இல்லை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    தவில் கொண்டுவரின்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.thavilOption ?? ""}
                    onChange={(e) => setDetail("thavilOption", e.target.value)}
                    placeholder="வெளி தவில் விபரம்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    NK தவில்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.nkThavil ?? ""}
                    onChange={(e) => setDetail("nkThavil", e.target.value)}
                    placeholder="ஆம் / இல்லை"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Box 4: Manavarai & Decor */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                மணவறை &amp; அலங்காரம்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மேலதிக மணவறை (Natural / Artificial)
                  </label>
                  <select
                    value={eventDetails.externalManavaraiType ?? ""}
                    onChange={(e) =>
                      setDetail("externalManavaraiType", e.target.value)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேவையில்லை</option>
                    <option value="Natural">Natural</option>
                    <option value="Artificial">Artificial</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மணவறை செய்பவரின் பெயர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.manavaraiMakerName ?? ""}
                    onChange={(e) =>
                      setDetail("manavaraiMakerName", e.target.value)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மணவறை செய்பவர் TP
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.manavaraiMakerPhone ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "manavaraiMakerPhone",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    NK மணவறை அலங்காரம்
                  </label>
                  <select
                    value={eventDetails.nkManavaraiDecorType ?? ""}
                    onChange={(e) =>
                      setDetail("nkManavaraiDecorType", e.target.value)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேவையில்லை</option>
                    <option value="Natural">Natural</option>
                    <option value="Artificial">Artificial</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    அலங்காரம் செய்பவர் TP
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.decoratorPhone ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "decoratorPhone",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 5: Video Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                வீடியோ விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    வீடியோ பெயர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.videoName ?? ""}
                    onChange={(e) => setDetail("videoName", e.target.value)}
                    placeholder="வீடியோ ஸ்டுடியோ / பதிவாளர் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    வீடியோ TP
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.videoPhone ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "videoPhone",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 6: Feast Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                விருந்து விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    சம்பல் வகை
                  </label>
                  <select
                    value={eventDetails.sambalChoice ?? ""}
                    onChange={(e) => setDetail("sambalChoice", e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும் (விருப்பம்)</option>
                    {SAMBAL_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பன்னீர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.paneer ?? ""}
                    onChange={(e) => setDetail("paneer", e.target.value)}
                    placeholder="ஆம் / அளவு"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மேலதிக கறி / விருந்தின் மாற்றங்கள்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.extraCurry ?? ""}
                    onChange={(e) => setDetail("extraCurry", e.target.value)}
                    placeholder="மேலதிக கறி விவரங்கள்..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* General Event Forms (Birthday Party, Other Events, Special events) */
          <div className="space-y-4">
            {/* Box 1: Event-Specific Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                நிகழ்வு விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {activeConfig.fields.map((field) => (
                  <div key={field.key}>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {field.tamilLabel}
                    </label>
                    <input
                      type="text"
                      inputMode={field.type === "number" ? "numeric" : "text"}
                      value={eventDetails[field.key] ?? ""}
                      onChange={(e) =>
                        setDetail(
                          field.key,
                          field.type === "number"
                            ? sanitizeNumericInput(e.target.value)
                            : e.target.value
                        )
                      }
                      placeholder={field.tamilPlaceholder}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    />
                  </div>
                ))}
                {eventType === "Birthday Party" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      கேக் வெட்டு நேரம்
                    </label>
                    <input
                      type="text"
                      value={eventDetails.cakeCuttingTime ?? ""}
                      onChange={(e) =>
                        setDetail("cakeCuttingTime", e.target.value)
                      }
                      placeholder="உதாரணம்: 07:30 PM"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Box 2: Common Schedule, AC & Dining */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                திகதி &amp; நேர விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    நடைபெறும் திகதி
                  </label>
                  <input
                    type="date"
                    min={!editingBooking ? getTodayISO() : undefined}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    நிகழ்வு நேரம்
                  </label>
                  <select
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும்</option>
                    {EVENT_TIME_SLOTS_TAMIL.map((slot) => (
                      <option key={slot.value} value={slot.value}>
                        {slot.tamilLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    5Hours AC நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.acHoursTime ?? ""}
                    onChange={(e) => setDetail("acHoursTime", e.target.value)}
                    placeholder="05:00 PM - 10:00 PM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    மதிய / இரவு போசனம் ஆரம்பிக்கும் நேரம்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.lunchStartTime ?? ""}
                    onChange={(e) =>
                      setDetail("lunchStartTime", e.target.value)
                    }
                    placeholder="12:30 PM / 08:00 PM"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    விருந்தினர்களின் தொகை
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={guestCount}
                    onChange={(e) =>
                      setGuestCount(sanitizeNumericInput(e.target.value))
                    }
                    placeholder="200"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 3: Common Video Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                வீடியோ விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    வீடியோ பெயர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.videoName ?? ""}
                    onChange={(e) => setDetail("videoName", e.target.value)}
                    placeholder="வீடியோ ஸ்டுடியோ / பதிவாளர் பெயர்"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    வீடியோ TP
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={eventDetails.videoPhone ?? ""}
                    onChange={(e) =>
                      setDetail(
                        "videoPhone",
                        sanitizePhoneInput(e.target.value)
                      )
                    }
                    placeholder="077 ..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Box 4: Common Feast Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold text-[#0F2942]">
                விருந்து விவரங்கள்
              </h4>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    சம்பல் வகை
                  </label>
                  <select
                    value={eventDetails.sambalChoice ?? ""}
                    onChange={(e) => setDetail("sambalChoice", e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">தேர்ந்தெடுக்கவும் (விருப்பம்)</option>
                    {SAMBAL_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    பன்னீர்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.paneer ?? ""}
                    onChange={(e) => setDetail("paneer", e.target.value)}
                    placeholder="ஆம் / அளவு"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    மேலதிக கறி / விருந்தின் மாற்றங்கள்
                  </label>
                  <input
                    type="text"
                    value={eventDetails.extraCurry ?? ""}
                    onChange={(e) => setDetail("extraCurry", e.target.value)}
                    placeholder="மேலதிக கறி விவரங்கள்..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. Primary Contact, Total Amount & Advance Payment (Single Row) */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              முதன்மை தொடர்பு எண் (இலங்கை எண்)
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={contactInfo}
              onChange={(e) =>
                setContactInfo(sanitizePhoneInput(e.target.value))
              }
              placeholder="077 451 2290"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              மொத்த தொகை (LKR)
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
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-12 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              முன்பதிவு தொகை / முற்பணம் (LKR)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                LKR
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={advanceAmount}
                disabled={Boolean(editingBooking)}
                onChange={(e) =>
                  setAdvanceAmount(sanitizeNumericInput(e.target.value))
                }
                placeholder="100000"
                title={
                  editingBooking
                    ? "மேலதிக கட்டணங்களை Payments பக்கத்தில் சேர்க்கவும்"
                    : undefined
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-12 text-sm tabular-nums disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            சிறப்பு தேவைகள் / குறிப்புகள்
          </label>
          <textarea
            rows={2}
            value={specialRequirements}
            onChange={(e) => setSpecialRequirements(e.target.value)}
            placeholder="மேலதிக குறிப்புகள்..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          />
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handlePrintCurrentForm("print")}
            >
              <Printer className="h-4 w-4 text-[#0F2942]" />
              Print
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => handlePrintCurrentForm("download")}
            >
              <Download className="h-4 w-4 text-[#0F2942]" />
              PDF பதிவிறக்கம்
            </Button>
          </div>
          <div className="flex items-center gap-2.5">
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
        </div>
      </form>
    </Modal>
  );
}
