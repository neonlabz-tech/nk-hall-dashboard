import { EVENT_TYPES } from "@/config/event-forms";
import { corsJson, corsPreflight } from "@/lib/cors";
import {
  appendActivityLog,
  calculatePaymentStatus,
  checkHallAvailability,
  getCollections,
  nextSequentialId,
} from "@/lib/db";
import { getTodayISO } from "@/lib/format";
import { isValidAddress, isValidPhone, normalizePhone } from "@/lib/validation";
import type { Booking, EventTypeKey, HallCode } from "@/types";

export async function OPTIONS(request: Request) {
  return corsPreflight(request);
}

/**
 * Public Website Booking Submission Endpoint.
 * - Re-validates hall availability in MongoDB to prevent duplicate/overlapping bookings.
 * - Links existing customer by Sri Lankan phone number or creates a new customer record.
 * - Saves the booking with status "Pending" so it appears immediately in the Admin Dashboard.
 */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");

  try {
    const body = (await request.json()) as {
      hall?: HallCode;
      eventDate?: string;
      eventTime?: string;
      eventType?: EventTypeKey;
      eventName?: string;
      guestCount?: number;
      customerName?: string;
      phone1?: string;
      phone2?: string;
      address?: string;
      specialRequirements?: string;
      eventDetails?: Record<string, string>;
    };

    const hall = body.hall;
    const eventDate = body.eventDate?.trim() || "";
    const eventTime = body.eventTime?.trim() || "09:00 AM - 04:00 PM";
    const eventType: EventTypeKey =
      body.eventType && EVENT_TYPES.includes(body.eventType)
        ? body.eventType
        : "Hindu Wedding";
    const customerName = body.customerName?.trim() || "";
    const phone1 = body.phone1?.trim() || "";
    const phone2 = body.phone2?.trim() || "";
    const address = body.address?.trim() || "Website Inquiry";

    if (!hall || (hall !== "NK1" && hall !== "NK2")) {
      return corsJson(
        { error: "Please select a valid hall (NK1 or NK2)." },
        { status: 400, origin }
      );
    }

    if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      return corsJson(
        { error: "Please select a valid event date (YYYY-MM-DD)." },
        { status: 400, origin }
      );
    }

    if (eventDate < getTodayISO()) {
      return corsJson(
        { error: "Past dates cannot be booked. Please choose a future date." },
        { status: 400, origin }
      );
    }

    if (!customerName) {
      return corsJson(
        { error: "Customer full name is required." },
        { status: 400, origin }
      );
    }

    if (!isValidPhone(phone1)) {
      return corsJson(
        {
          error:
            "Please enter a valid Sri Lankan phone number (e.g. 077 451 2290 or +94 77 451 2290).",
        },
        { status: 400, origin }
      );
    }

    if (phone2 && !isValidPhone(phone2)) {
      return corsJson(
        { error: "Secondary phone number is invalid." },
        { status: 400, origin }
      );
    }

    if (body.address && !isValidAddress(address)) {
      return corsJson(
        { error: "Please enter a complete address (at least 5 characters)." },
        { status: 400, origin }
      );
    }

    // Live MongoDB availability check to prevent overlapping bookings
    const availability = await checkHallAvailability(hall, eventDate);
    if (!availability.available) {
      return corsJson(
        {
          error: `Hall ${hall} is already ${availability.status} on ${eventDate}. Please choose another date or hall.`,
          available: false,
          status: availability.status,
        },
        { status: 409, origin }
      );
    }

    const cols = await getCollections();

    // Find or create customer by normalized phone number
    const existingCustomers = await cols.customers.find({}).toArray();
    const normalizedPhone = normalizePhone(phone1);
    const matchedCustomer = existingCustomers.find(
      (c) => normalizePhone(c.phone1) === normalizedPhone
    );

    let customerId: string;
    let resolvedCustomerName: string;

    if (matchedCustomer) {
      customerId = matchedCustomer.id;
      resolvedCustomerName = matchedCustomer.fullName;
    } else {
      customerId = nextSequentialId(
        "CUS-1",
        existingCustomers.map((c) => c.id)
      );
      resolvedCustomerName = customerName;
      await cols.customers.insertOne({
        id: customerId,
        fullName: customerName,
        address,
        phone1,
        phone2,
        createdAt: getTodayISO(),
      });
    }

    // Default base price from configured event category
    const eventConfig = await cols.eventConfigs.findOne({ eventType });
    const totalAmount = eventConfig?.defaultBasePrice ?? 350000;

    const existingBookingIds = (
      await cols.bookings.find({}, { projection: { id: 1 } }).toArray()
    ).map((b) => b.id);
    const bookingId = nextSequentialId("BKG", existingBookingIds);
    const nowIso = new Date().toISOString();

    const eventDetails = body.eventDetails || {};
    const derivedEventName =
      body.eventName?.trim() ||
      (eventDetails.brideName && eventDetails.groomName
        ? `${eventDetails.brideName} & ${eventDetails.groomName}`
        : `${resolvedCustomerName} - ${eventType}`);

    const newBooking: Booking = {
      id: bookingId,
      customerId,
      customerName: resolvedCustomerName,
      eventName: derivedEventName,
      eventType,
      hall,
      bookingDate: getTodayISO(),
      eventDate,
      eventTime,
      guestCount: Number(body.guestCount) || 250,
      contactInfo: phone1,
      specialRequirements: body.specialRequirements?.trim() || "",
      eventDetails,
      totalAmount,
      totalPaid: 0,
      remainingBalance: totalAmount,
      paymentStatus: calculatePaymentStatus(totalAmount, 0),
      bookingStatus: "Pending",
      createdBy: "Public Website",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await cols.bookings.insertOne(newBooking);

    await appendActivityLog(
      {
        id: "PUBLIC-WEB",
        name: "Public Website",
        username: "website",
        email: "website@nkweddinghall.com",
        role: "admin_owner",
        allowedPages: ["bookings"],
      },
      "Bookings",
      "PUBLIC_BOOKING_CREATED",
      `New website booking ${newBooking.id} (${newBooking.eventType}) for ${newBooking.hall} on ${newBooking.eventDate} by ${resolvedCustomerName}`,
      newBooking.id
    );

    return corsJson(
      {
        success: true,
        message: "Booking request received! Our team will confirm shortly.",
        booking: {
          id: newBooking.id,
          hall: newBooking.hall,
          eventDate: newBooking.eventDate,
          eventTime: newBooking.eventTime,
          eventType: newBooking.eventType,
          bookingStatus: newBooking.bookingStatus,
        },
      },
      { status: 201, origin }
    );
  } catch (err) {
    console.error("Public booking creation error:", err);
    return corsJson(
      { error: "Unable to submit booking right now. Please try again." },
      { status: 500, origin }
    );
  }
}
