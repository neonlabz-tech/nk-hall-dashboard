import fs from "fs";
import path from "path";
import { MongoClient, type Db } from "mongodb";
import { DEFAULT_EVENT_CONFIGS } from "@/config/event-forms";
import { hashPassword } from "@/lib/auth";
import type {
  ActivityLog,
  Booking,
  BookingStatus,
  Customer,
  DatabaseSchema,
  HallCode,
  PaymentRecord,
  PaymentStatus,
  SessionUser,
} from "@/types";

/**
 * Data access layer for NK Wedding Hall Dashboard.
 * Backed by MongoDB Atlas (configured via MONGO_URI in .env),
 * with one-time automatic seeding from .data/nk-hall-db.json or initial seed data.
 */

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "nk-hall-db.json");
const DB_NAME = process.env.MONGO_DB_NAME || "nk_hall_dashboard";

declare global {
  var __nkMongoClientPromise: Promise<MongoClient> | undefined;
  var __nkMongoSeedPromise: Promise<void> | undefined;
}

function getMongoUri(): string {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGO_URI environment variable.");
  }
  return uri;
}

async function getMongoDb(): Promise<Db> {
  if (!globalThis.__nkMongoClientPromise) {
    const client = new MongoClient(getMongoUri(), {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    globalThis.__nkMongoClientPromise = client.connect().catch((err) => {
      globalThis.__nkMongoClientPromise = undefined;
      throw err;
    });
  }
  const client = await globalThis.__nkMongoClientPromise;
  return client.db(DB_NAME);
}

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createInitialSeedData(): DatabaseSchema {
  const nowIso = new Date().toISOString();

  const users = [
    {
      id: "USR-001",
      name: "N. Karthikeyan",
      username: "superadmin",
      email: "superadmin@nkweddinghall.com",
      passwordHash: hashPassword("SuperAdmin@123"),
      role: "super_admin" as const,
      active: true,
      createdAt: "2026-01-01T08:00:00.000Z",
      lastLoginAt: nowIso,
    },
    {
      id: "USR-002",
      name: "K. Senthilnathan",
      username: "owner",
      email: "owner@nkweddinghall.com",
      passwordHash: hashPassword("Owner@123"),
      role: "admin_owner" as const,
      active: true,
      createdAt: "2026-01-05T09:30:00.000Z",
      lastLoginAt: nowIso,
    },
  ];

  const customers: Customer[] = [
    {
      id: "CUS-1001",
      fullName: "Subramaniam Rajendran",
      address: "42 Temple Road, Nallur, Jaffna",
      phone1: "077 451 2290",
      phone2: "021 222 4410",
      createdAt: "2026-06-12",
    },
    {
      id: "CUS-1002",
      fullName: "Antony Fernando",
      address: "18 Beach Road, Negombo",
      phone1: "071 884 3102",
      phone2: "031 223 1900",
      createdAt: "2026-07-04",
    },
    {
      id: "CUS-1003",
      fullName: "Meenakshi Sundaram",
      address: "105 KKS Road, Kokuvil, Jaffna",
      phone1: "076 312 8841",
      phone2: "",
      createdAt: "2026-08-19",
    },
    {
      id: "CUS-1004",
      fullName: "Vigneswaran Selvam",
      address: "77 Hospital Street, Chavakachcheri",
      phone1: "077 908 5512",
      phone2: "075 440 1209",
      createdAt: "2026-09-02",
    },
    {
      id: "CUS-1005",
      fullName: "Priyadharshini Mohan",
      address: "24 Palaly Road, Thirunelvely",
      phone1: "070 554 9021",
      phone2: "",
      createdAt: "2026-10-15",
    },
    {
      id: "CUS-1006",
      fullName: "Jeyakumar Sivapalan",
      address: "61 Point Pedro Road, Kopay",
      phone1: "077 612 7734",
      phone2: "021 224 8811",
      createdAt: "2026-11-01",
    },
  ];

  const bookings: Booking[] = [
    {
      id: "BKG-2026-001",
      customerId: "CUS-1001",
      customerName: "Subramaniam Rajendran",
      eventName: "காவ்யா & அருண் திருமணம்",
      eventType: "Tamil Wedding",
      hall: "NK1",
      bookingDate: offsetDate(-45),
      eventDate: offsetDate(-12),
      eventTime: "06:00 AM - 02:00 PM",
      guestCount: 650,
      contactInfo: "077 451 2290",
      specialRequirements: "மணமேடை பூ அலங்காரம், நாதஸ்வரம் மேடை மற்றும் 650 விருந்தினர் உணவு ஏற்பாடு",
      eventDetails: {
        brideName: "காவ்யா சுப்பிரமணியம்",
        groomName: "அருண் பிரகாஷ்",
      },
      totalAmount: 480000,
      totalPaid: 480000,
      remainingBalance: 0,
      paymentStatus: "Paid",
      bookingStatus: "Confirmed",
      createdBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "BKG-2026-002",
      customerId: "CUS-1002",
      customerName: "Antony Fernando",
      eventName: "ஷரோன் & டேவிட் திருமண வரவேற்பு",
      eventType: "Christian Wedding",
      hall: "NK2",
      bookingDate: offsetDate(-30),
      eventDate: offsetDate(3),
      eventTime: "05:00 PM - 11:00 PM",
      guestCount: 420,
      contactInfo: "071 884 3102",
      specialRequirements: "வெள்ளை & தங்க நிற மேடை அலங்காரம், ஒலி அமைப்பு",
      eventDetails: {
        brideName: "ஷரோன் பெர்னாண்டோ",
        groomName: "டேவிட் ரொட்ரிகோ",
      },
      totalAmount: 425000,
      totalPaid: 250000,
      remainingBalance: 175000,
      paymentStatus: "Partial",
      bookingStatus: "Confirmed",
      createdBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "BKG-2026-003",
      customerId: "CUS-1003",
      customerName: "Meenakshi Sundaram",
      eventName: "அனன்யா பூப்புனித நீராட்டு விழா",
      eventType: "Puberty Function",
      hall: "NK1",
      bookingDate: offsetDate(-20),
      eventDate: offsetDate(6),
      eventTime: "09:00 AM - 04:00 PM",
      guestCount: 380,
      contactInfo: "076 312 8841",
      specialRequirements: "பாரம்பரிய மஞ்சள்-பச்சை அலங்காரம் மற்றும் புகைப்பட மேடை",
      eventDetails: {
        functionPersonName: "அனன்யா சுந்தரம்",
        parentGuardianName: "மீனாட்சி சுந்தரம்",
      },
      totalAmount: 320000,
      totalPaid: 160000,
      remainingBalance: 160000,
      paymentStatus: "Partial",
      bookingStatus: "Confirmed",
      createdBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "BKG-2026-004",
      customerId: "CUS-1004",
      customerName: "Vigneswaran Selvam",
      eventName: "ஆரவ் 1வது பிறந்தநாள் விழா",
      eventType: "Birthday Party",
      hall: "NK2",
      bookingDate: offsetDate(-10),
      eventDate: offsetDate(9),
      eventTime: "05:00 PM - 11:00 PM",
      guestCount: 180,
      contactInfo: "077 908 5512",
      specialRequirements: "பலூன் அலங்காரம் மற்றும் குழந்தைகள் விளையாட்டுப் பகுதி",
      eventDetails: {
        birthdayPersonName: "ஆரவ் விக்னேஸ்வரன்",
        age: "1",
      },
      totalAmount: 175000,
      totalPaid: 0,
      remainingBalance: 175000,
      paymentStatus: "Unpaid",
      bookingStatus: "Pending",
      createdBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "BKG-2026-005",
      customerId: "CUS-1005",
      customerName: "Priyadharshini Mohan",
      eventName: "திவ்யா & கார்த்திக் திருமணம்",
      eventType: "Tamil Wedding",
      hall: "NK1",
      bookingDate: offsetDate(-7),
      eventDate: offsetDate(14),
      eventTime: "07:00 AM - 10:00 PM",
      guestCount: 700,
      contactInfo: "070 554 9021",
      specialRequirements: "முழு நாள் மண்டபம், ஏசி வசதி மற்றும் விஐபி விருந்தினர் அறை",
      eventDetails: {
        brideName: "திவ்யா மோகன்",
        groomName: "கார்த்திக் பாலசுப்பிரமணியம்",
      },
      totalAmount: 520000,
      totalPaid: 100000,
      remainingBalance: 420000,
      paymentStatus: "Partial",
      bookingStatus: "Hold",
      createdBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "BKG-2026-006",
      customerId: "CUS-1006",
      customerName: "Jeyakumar Sivapalan",
      eventName: "வணிக சங்க வருடாந்த சிறப்பு விழா",
      eventType: "Special events",
      hall: "NK2",
      bookingDate: offsetDate(-55),
      eventDate: offsetDate(-25),
      eventTime: "05:00 PM - 11:00 PM",
      guestCount: 300,
      contactInfo: "077 612 7734",
      specialRequirements: "LED திரை மற்றும் மேடை ஒலிபெருக்கி அமைப்பு",
      eventDetails: {
        specialEventTitle: "வணிக சங்க வருடாந்த சிறப்பு விழா",
        chiefHostName: "ஜெயகுமார் சிவபாலன்",
      },
      totalAmount: 350000,
      totalPaid: 350000,
      remainingBalance: 0,
      paymentStatus: "Paid",
      bookingStatus: "Confirmed",
      createdBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "BKG-2026-007",
      customerId: "CUS-1001",
      customerName: "Subramaniam Rajendran",
      eventName: "குடும்ப நிச்சயதார்த்த நிகழ்வு",
      eventType: "Other Events",
      hall: "NK1",
      bookingDate: offsetDate(-65),
      eventDate: offsetDate(-40),
      eventTime: "09:00 AM - 04:00 PM",
      guestCount: 220,
      contactInfo: "077 451 2290",
      specialRequirements: "எளிய பூ அலங்காரம்",
      eventDetails: {
        customEventTitle: "குடும்ப நிச்சயதார்த்த நிகழ்வு",
        organizerName: "சுப்பிரமணியம் ராஜேந்திரன்",
      },
      totalAmount: 220000,
      totalPaid: 0,
      remainingBalance: 220000,
      paymentStatus: "Unpaid",
      bookingStatus: "Cancelled",
      createdBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const payments: PaymentRecord[] = [
    {
      id: "PAY-2026-001",
      bookingId: "BKG-2026-001",
      customerId: "CUS-1001",
      customerName: "Subramaniam Rajendran",
      totalBookingAmount: 480000,
      paymentAmount: 240000,
      paymentType: "Half Payment",
      paymentMethod: "Bank Transfer",
      paymentDate: offsetDate(-45),
      notes: "Initial 50% advance via BOC bank transfer",
      recordedBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-002",
      bookingId: "BKG-2026-001",
      customerId: "CUS-1001",
      customerName: "Subramaniam Rajendran",
      totalBookingAmount: 480000,
      paymentAmount: 240000,
      paymentType: "Full Payment",
      paymentMethod: "Cash",
      paymentDate: offsetDate(-15),
      notes: "Final balance settled in cash before wedding",
      recordedBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-003",
      bookingId: "BKG-2026-002",
      customerId: "CUS-1002",
      customerName: "Antony Fernando",
      totalBookingAmount: 425000,
      paymentAmount: 250000,
      paymentType: "Half Payment",
      paymentMethod: "Card",
      paymentDate: offsetDate(-28),
      notes: "Custom advance payment via Visa POS",
      recordedBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-004",
      bookingId: "BKG-2026-003",
      customerId: "CUS-1003",
      customerName: "Meenakshi Sundaram",
      totalBookingAmount: 320000,
      paymentAmount: 160000,
      paymentType: "Half Payment",
      paymentMethod: "Cash",
      paymentDate: offsetDate(-18),
      notes: "50% deposit received at office",
      recordedBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-005",
      bookingId: "BKG-2026-005",
      customerId: "CUS-1005",
      customerName: "Priyadharshini Mohan",
      totalBookingAmount: 520000,
      paymentAmount: 100000,
      paymentType: "Half Payment",
      paymentMethod: "Bank Transfer",
      paymentDate: offsetDate(-6),
      notes: "Temporary hold deposit",
      recordedBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-006",
      bookingId: "BKG-2026-006",
      customerId: "CUS-1006",
      customerName: "Jeyakumar Sivapalan",
      totalBookingAmount: 350000,
      paymentAmount: 350000,
      paymentType: "Full Payment",
      paymentMethod: "Bank Transfer",
      paymentDate: offsetDate(-32),
      notes: "Full corporate payment received",
      recordedBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: "LOG-001",
      actorId: "USR-001",
      actorName: "N. Karthikeyan",
      actorRole: "super_admin",
      action: "SYSTEM_INITIALIZED",
      module: "Settings",
      details: "NK Wedding Hall Admin Dashboard initialized with NK1 & NK2 halls",
      timestamp: nowIso,
    },
    {
      id: "LOG-002",
      actorId: "USR-002",
      actorName: "K. Senthilnathan",
      actorRole: "admin_owner",
      action: "PAYMENT_RECORDED",
      module: "Payments",
      targetId: "PAY-2026-005",
      details: "Recorded LKR 100,000 hold deposit for booking BKG-2026-005",
      timestamp: nowIso,
    },
  ];

  return {
    users,
    customers,
    bookings,
    payments,
    eventConfigs: DEFAULT_EVENT_CONFIGS,
    activityLogs,
  };
}

function loadSeedOrLocalFallback(): DatabaseSchema {
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf-8");
      return JSON.parse(raw) as DatabaseSchema;
    } catch {
      return createInitialSeedData();
    }
  }
  return createInitialSeedData();
}

async function replaceCollection<T extends object>(
  mongoDb: Db,
  name: string,
  docs: T[]
): Promise<void> {
  const collection = mongoDb.collection(name);
  await collection.deleteMany({});
  if (docs.length > 0) {
    const sanitized = docs.map((doc) => {
      const copy = { ...(doc as Record<string, unknown>) };
      delete copy._id;
      return copy;
    });
    await collection.insertMany(sanitized);
  }
}

async function ensureSeeded(mongoDb: Db): Promise<void> {
  if (!globalThis.__nkMongoSeedPromise) {
    globalThis.__nkMongoSeedPromise = (async () => {
      const userCount = await mongoDb.collection("users").countDocuments();
      if (userCount > 0) return;

      const seed = loadSeedOrLocalFallback();
      await Promise.all([
        replaceCollection(mongoDb, "users", seed.users),
        replaceCollection(mongoDb, "customers", seed.customers),
        replaceCollection(mongoDb, "bookings", seed.bookings),
        replaceCollection(mongoDb, "payments", seed.payments),
        replaceCollection(mongoDb, "eventConfigs", seed.eventConfigs),
        replaceCollection(mongoDb, "activityLogs", seed.activityLogs),
      ]);
    })().catch((err) => {
      globalThis.__nkMongoSeedPromise = undefined;
      throw err;
    });
  }
  await globalThis.__nkMongoSeedPromise;
}

export async function readDb(): Promise<DatabaseSchema> {
  const mongoDb = await getMongoDb();
  await ensureSeeded(mongoDb);

  const [users, customers, bookings, payments, eventConfigs, activityLogs] =
    await Promise.all([
      mongoDb.collection("users").find({}, { projection: { _id: 0 } }).toArray(),
      mongoDb
        .collection("customers")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      mongoDb
        .collection("bookings")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      mongoDb
        .collection("payments")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      mongoDb
        .collection("eventConfigs")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      mongoDb
        .collection("activityLogs")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
    ]);

  return {
    users: users as unknown as DatabaseSchema["users"],
    customers: customers as unknown as DatabaseSchema["customers"],
    bookings: bookings as unknown as DatabaseSchema["bookings"],
    payments: payments as unknown as DatabaseSchema["payments"],
    eventConfigs: eventConfigs as unknown as DatabaseSchema["eventConfigs"],
    activityLogs: activityLogs as unknown as DatabaseSchema["activityLogs"],
  };
}

export async function writeDb(data: DatabaseSchema): Promise<void> {
  const mongoDb = await getMongoDb();
  await ensureSeeded(mongoDb);

  await Promise.all([
    replaceCollection(mongoDb, "users", data.users),
    replaceCollection(mongoDb, "customers", data.customers),
    replaceCollection(mongoDb, "bookings", data.bookings),
    replaceCollection(mongoDb, "payments", data.payments),
    replaceCollection(mongoDb, "eventConfigs", data.eventConfigs),
    replaceCollection(mongoDb, "activityLogs", data.activityLogs),
  ]);
}

export function calculatePaymentStatus(
  totalAmount: number,
  totalPaid: number
): PaymentStatus {
  if (totalPaid <= 0) return "Unpaid";
  if (totalPaid >= totalAmount) return "Paid";
  return "Partial";
}

export function recalculateBookingPayments(
  db: DatabaseSchema,
  bookingId: string
): Booking | null {
  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking) return null;

  const bookingPayments = db.payments.filter((p) => p.bookingId === bookingId);
  const totalPaid = bookingPayments.reduce((sum, p) => sum + p.paymentAmount, 0);
  const remainingBalance = Math.max(0, booking.totalAmount - totalPaid);
  const paymentStatus = calculatePaymentStatus(booking.totalAmount, totalPaid);

  booking.totalPaid = totalPaid;
  booking.remainingBalance = remainingBalance;
  booking.paymentStatus = paymentStatus;
  booking.updatedAt = new Date().toISOString();

  // Keep payment records' totalBookingAmount synced
  for (const p of bookingPayments) {
    p.totalBookingAmount = booking.totalAmount;
  }

  return booking;
}

export function checkHallAvailability(
  db: DatabaseSchema,
  hall: HallCode,
  eventDate: string,
  excludeBookingId?: string
): {
  available: boolean;
  status: "Available" | "Booked" | "Hold";
  conflictingBooking?: Booking;
} {
  const activeBlockingStatuses: BookingStatus[] = ["Confirmed", "Pending", "Hold"];
  const conflict = db.bookings.find(
    (b) =>
      b.hall === hall &&
      b.eventDate === eventDate &&
      b.id !== excludeBookingId &&
      activeBlockingStatuses.includes(b.bookingStatus)
  );

  if (!conflict) {
    return { available: true, status: "Available" };
  }

  return {
    available: false,
    status: conflict.bookingStatus === "Hold" ? "Hold" : "Booked",
    conflictingBooking: conflict,
  };
}

export function appendActivityLog(
  db: DatabaseSchema,
  actor: SessionUser,
  module: ActivityLog["module"],
  action: string,
  details: string,
  targetId?: string
): void {
  const log: ActivityLog = {
    id: `LOG-${Date.now().toString().slice(-6)}`,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    module,
    targetId,
    details,
    timestamp: new Date().toISOString(),
  };
  db.activityLogs.unshift(log);
  if (db.activityLogs.length > 250) {
    db.activityLogs = db.activityLogs.slice(0, 250);
  }
}

export function nextSequentialId(prefix: string, existingIds: string[]): string {
  const year = new Date().getFullYear();
  let maxNum = 0;
  for (const id of existingIds) {
    const match = id.match(/(\d+)$/);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const next = String(maxNum + 1).padStart(3, "0");
  return prefix.includes("-") ? `${prefix}${next}` : `${prefix}-${year}-${next}`;
}
