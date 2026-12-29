import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  calculatePaymentStatus,
  checkHallAvailability,
  getCollections,
  nextSequentialId,
  stripMongoId,
} from "@/lib/db";
import { getTodayISO } from "@/lib/format";
import { isValidAddress, isValidPhone, normalizePhone } from "@/lib/validation";
import type { Booking, BookingStatus, EventTypeKey, HallCode } from "@/types";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const eventType = searchParams.get("eventType") || "";
  const hall = searchParams.get("hall") || "";
  const eventDate = searchParams.get("eventDate") || "";
  const paymentStatus = searchParams.get("paymentStatus") || "";
  const bookingStatus = searchParams.get("bookingStatus") || "";

  const cols = await getCollections();
  const filter: Record<string, unknown> = {};
  if (eventType) filter.eventType = eventType;
  if (hall) filter.hall = hall;
  if (eventDate) filter.eventDate = eventDate;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (bookingStatus) filter.bookingStatus = bookingStatus;

  const [rawBookings, rawEventConfigs] = await Promise.all([
    cols.bookings.find(filter).sort({ eventDate: -1 }).toArray(),
    cols.eventConfigs.find({}).toArray(),
  ]);

  let bookings = rawBookings.map(stripMongoId);

  if (search) {
    bookings = bookings.filter(
      (b) =>
        b.id.toLowerCase().includes(search) ||
        b.customerName.toLowerCase().includes(search) ||
        b.eventName.toLowerCase().includes(search) ||
        b.contactInfo.toLowerCase().includes(search)
    );
  }

  return NextResponse.json({
    bookings,
    eventConfigs: rawEventConfigs.map(stripMongoId),
  });
}

export async function POST(request: Request) {
  const auth = await requireAuth(["super_admin", "admin_owner"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      customerId?: string;
      newCustomer?: {
        fullName: string;
        address: string;
        phone1: string;
        phone2?: string;
      };
      eventName?: string;
      eventType: EventTypeKey;
      hall: HallCode;
      eventDate: string;
      eventTime: string;
      guestCount: number;
      contactInfo: string;
      specialRequirements?: string;
      eventDetails: Record<string, string>;
      totalAmount: number;
      bookingStatus?: BookingStatus;
    };

    if (
      !body.eventType ||
      !body.hall ||
      !body.eventDate ||
      !body.eventTime ||
      !body.contactInfo
    ) {
      return NextResponse.json(
        { error: "தயவுசெய்து அனைத்து கட்டாய விவரங்களையும் பூர்த்தி செய்யவும்." },
        { status: 400 }
      );
    }

    if (body.hall !== "NK1" && body.hall !== "NK2") {
      return NextResponse.json({ error: "Invalid hall." }, { status: 400 });
    }

    if (body.eventDate < getTodayISO()) {
      return NextResponse.json(
        {
          error:
            "கடந்த தேதிகளில் புதிய முன்பதிவு செய்ய இயலாது. இன்றைய அல்லது எதிர்கால தேதியைத் தேர்ந்தெடுக்கவும்.",
        },
        { status: 400 }
      );
    }

    if (!isValidPhone(body.contactInfo)) {
      return NextResponse.json(
        {
          error:
            "சரியான இலங்கை தொலைபேசி எண்ணை (உதாரணம்: 077 451 2290 அல்லது +94 77 451 2290) உள்ளிடவும்.",
        },
        { status: 400 }
      );
    }

    const totalAmount = Number(body.totalAmount);
    if (Number.isNaN(totalAmount) || totalAmount <= 0) {
      return NextResponse.json(
        { error: "சரியான மொத்த முன்பதிவு தொகையை உள்ளிடவும்." },
        { status: 400 }
      );
    }

    const cols = await getCollections();

    // Backend availability verification before saving
    const availability = await checkHallAvailability(body.hall, body.eventDate);
    if (!availability.available) {
      return NextResponse.json(
        {
          error: `${body.hall} மண்டபம் ${body.eventDate} அன்று ஏற்கனவே முன்பதிவு செய்யப்பட்டுள்ளது (${availability.status}). வேறு திகதி அல்லது மண்டபத்தைத் தேர்ந்தெடுக்கவும்.`,
        },
        { status: 409 }
      );
    }

    // Link existing customer or create new customer
    let customerId = body.customerId;
    let customerName = "";

    if (customerId) {
      const existing = await cols.customers.findOne({ id: customerId });
      if (!existing) {
        return NextResponse.json(
          { error: "Selected customer not found." },
          { status: 404 }
        );
      }
      customerName = existing.fullName;
    } else if (body.newCustomer?.fullName && body.newCustomer?.phone1) {
      if (!isValidPhone(body.newCustomer.phone1)) {
        return NextResponse.json(
          { error: "வாடிக்கையாளரின் முதன்மை தொலைபேசி எண் தவறானது (9-15 இலக்கங்கள்)." },
          { status: 400 }
        );
      }
      if (
        body.newCustomer.phone2?.trim() &&
        !isValidPhone(body.newCustomer.phone2)
      ) {
        return NextResponse.json(
          { error: "வாடிக்கையாளரின் மாற்று தொலைபேசி எண் தவறானது." },
          { status: 400 }
        );
      }
      if (!isValidAddress(body.newCustomer.address || "")) {
        return NextResponse.json(
          { error: "தயவுசெய்து முழுமையான முகவரியை (குறைந்தது 5 எழுத்துக்கள்) உள்ளிடவும்." },
          { status: 400 }
        );
      }

      const allCustomers = await cols.customers.find({}).toArray();
      const normalizedPhone = normalizePhone(body.newCustomer.phone1);
      const existingByPhone = allCustomers.find(
        (c) => normalizePhone(c.phone1) === normalizedPhone
      );

      if (existingByPhone) {
        customerId = existingByPhone.id;
        customerName = existingByPhone.fullName;
      } else {
        const newCustId = nextSequentialId(
          "CUS-1",
          allCustomers.map((c) => c.id)
        );
        const createdCustomer = {
          id: newCustId,
          fullName: body.newCustomer.fullName.trim(),
          address: body.newCustomer.address?.trim() || "-",
          phone1: body.newCustomer.phone1.trim(),
          phone2: body.newCustomer.phone2?.trim() || "",
          createdAt: getTodayISO(),
        };
        await cols.customers.insertOne(createdCustomer);
        customerId = createdCustomer.id;
        customerName = createdCustomer.fullName;
      }
    } else {
      return NextResponse.json(
        { error: "வாடிக்கையாளர் விவரங்களைத் தேர்ந்தெடுக்கவும் அல்லது உள்ளிடவும்." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const existingBookingIds = (
      await cols.bookings.find({}, { projection: { id: 1 } }).toArray()
    ).map((b) => b.id);
    const bookingId = nextSequentialId("BKG", existingBookingIds);

    const derivedEventName =
      body.eventName?.trim() ||
      (body.eventDetails?.brideName && body.eventDetails?.groomName
        ? `${body.eventDetails.brideName} & ${body.eventDetails.groomName}`
        : body.eventDetails?.birthdayPersonName
          ? `${body.eventDetails.birthdayPersonName} பிறந்தநாள் விழா`
          : body.eventDetails?.functionPersonName
            ? `${body.eventDetails.functionPersonName} பூப்புனித நீராட்டு விழா`
            : body.eventDetails?.customEventTitle ||
              body.eventDetails?.specialEventTitle ||
              `${customerName} - ${body.eventType}`);

    const newBooking: Booking = {
      id: bookingId,
      customerId,
      customerName,
      eventName: derivedEventName,
      eventType: body.eventType,
      hall: body.hall,
      bookingDate: getTodayISO(),
      eventDate: body.eventDate,
      eventTime: body.eventTime,
      guestCount: Number(body.guestCount) || 100,
      contactInfo: body.contactInfo.trim(),
      specialRequirements: body.specialRequirements?.trim() || "",
      eventDetails: body.eventDetails || {},
      totalAmount,
      totalPaid: 0,
      remainingBalance: totalAmount,
      paymentStatus: calculatePaymentStatus(totalAmount, 0),
      bookingStatus: body.bookingStatus || "Pending",
      createdBy: auth.user.name,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await cols.bookings.insertOne(newBooking);
    await appendActivityLog(
      auth.user,
      "Bookings",
      "BOOKING_CREATED",
      `Created booking ${newBooking.id} (${newBooking.eventType}) for ${newBooking.hall} on ${newBooking.eventDate}`,
      newBooking.id
    );

    return NextResponse.json({ booking: newBooking }, { status: 201 });
  } catch (err) {
    console.error("Create booking error:", err);
    return NextResponse.json(
      { error: "Failed to create booking." },
      { status: 500 }
    );
  }
}
