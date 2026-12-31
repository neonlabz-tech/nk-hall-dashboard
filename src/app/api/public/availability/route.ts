import { corsJson, corsPreflight } from "@/lib/cors";
import { checkHallAvailability, getCollections } from "@/lib/db";
import type { HallCode } from "@/types";

export async function OPTIONS(request: Request) {
  return corsPreflight(request);
}

/**
 * Public Hall Availability Endpoint for NK Wedding Hall Website.
 * - GET /api/public/availability
 *   Returns unavailable (Booked / Hold) dates for both NK1 and NK2 without exposing private customer data.
 * - GET /api/public/availability?hall=NK1&date=2026-12-30
 *   Checks whether a specific hall and date is available.
 * - Optional ?month=YYYY-MM filter for calendar month views.
 */
export async function GET(request: Request) {
  const origin = request.headers.get("origin");

  try {
    const { searchParams } = new URL(request.url);
    const hall = searchParams.get("hall") as HallCode | null;
    const date = searchParams.get("date");
    const month = searchParams.get("month"); // Optional YYYY-MM

    if (hall && date) {
      if (hall !== "NK1" && hall !== "NK2") {
        return corsJson(
          { error: "Invalid hall. Must be NK1 or NK2." },
          { status: 400, origin }
        );
      }

      const result = await checkHallAvailability(hall, date);
      return corsJson(
        {
          hall,
          date,
          available: result.available,
          status: result.status,
        },
        { origin }
      );
    }

    const cols = await getCollections();
    const filter: Record<string, unknown> = {
      bookingStatus: { $in: ["Confirmed", "Pending", "Hold"] },
    };
    if (hall === "NK1" || hall === "NK2") {
      filter.hall = hall;
    }
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      filter.eventDate = { $regex: `^${month}` };
    }

    const activeBookings = await cols.bookings
      .find(filter, {
        projection: {
          _id: 0,
          hall: 1,
          eventDate: 1,
          eventTime: 1,
          bookingStatus: 1,
        },
      })
      .sort({ eventDate: 1 })
      .toArray();

    const mapSlot = (b: {
      hall: HallCode;
      eventDate: string;
      eventTime: string;
      bookingStatus: string;
    }) => ({
      date: b.eventDate,
      eventTime: b.eventTime,
      status: b.bookingStatus === "Hold" ? "Hold" : "Booked",
    });

    const nk1 = activeBookings.filter((b) => b.hall === "NK1").map(mapSlot);
    const nk2 = activeBookings.filter((b) => b.hall === "NK2").map(mapSlot);

    return corsJson(
      {
        NK1: nk1,
        NK2: nk2,
      },
      { origin }
    );
  } catch (err) {
    console.error("Public availability error:", err);
    return corsJson(
      { error: "Unable to check hall availability right now." },
      { status: 500, origin }
    );
  }
}
