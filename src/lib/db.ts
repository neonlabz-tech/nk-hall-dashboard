import type { Collection } from "mongodb";
import { DEFAULT_EVENT_CONFIGS } from "@/config/event-forms";
import { getDefaultPagesForRole } from "@/config/navigation";
import { hashPassword } from "@/lib/auth";
import { getMongoDb } from "@/lib/mongodb";
import type {
  ActivityLog,
  Booking,
  BookingStatus,
  Customer,
  DatabaseSchema,
  EventCategoryConfig,
  HallCode,
  PaymentRecord,
  PaymentStatus,
  SessionUser,
  UserAccount,
} from "@/types";

export interface DbCollections {
  users: Collection<UserAccount>;
  customers: Collection<Customer>;
  bookings: Collection<Booking>;
  payments: Collection<PaymentRecord>;
  eventConfigs: Collection<EventCategoryConfig>;
  activityLogs: Collection<ActivityLog>;
}

declare global {
  // eslint-disable-next-line no-var
  var _nkHallSeedPromise: Promise<void> | undefined;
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

  const users: UserAccount[] = [
    {
      id: "USR-001",
      name: "N. Karthikeyan",
      username: "superadmin",
      email: "superadmin@nkweddinghall.com",
      passwordHash: hashPassword("SuperAdmin@123"),
      role: "super_admin",
      allowedPages: getDefaultPagesForRole("super_admin"),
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
      role: "admin_owner",
      allowedPages: getDefaultPagesForRole("admin_owner"),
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
      createdAt: offsetDate(-20),
    },
    {
      id: "CUS-1002",
      fullName: "Antony Fernando",
      address: "18 Beach Road, Negombo",
      phone1: "071 884 3102",
      phone2: "031 223 1900",
      createdAt: offsetDate(-15),
    },
    {
      id: "CUS-1003",
      fullName: "Meenakshi Sundaram",
      address: "105 KKS Road, Kokuvil, Jaffna",
      phone1: "076 312 8841",
      phone2: "077 510 3321",
      createdAt: offsetDate(-10),
    },
    {
      id: "CUS-1004",
      fullName: "Vigneswaran Selvam",
      address: "77 Hospital Street, Chavakachcheri",
      phone1: "077 908 5512",
      phone2: "075 440 1209",
      createdAt: offsetDate(-5),
    },
    {
      id: "CUS-1005",
      fullName: "Jeyakumar Sivapalan",
      address: "61 Point Pedro Road, Kopay",
      phone1: "077 612 7734",
      phone2: "021 224 8811",
      createdAt: offsetDate(-2),
    },
  ];

  const bookings: Booking[] = [
    {
      id: "BKG-2026-001",
      customerId: "CUS-1001",
      customerName: "Subramaniam Rajendran",
      eventName: "காவ்யா & அருண் திருமணம்",
      eventType: "Hindu Wedding",
      hall: "NK1",
      bookingDate: offsetDate(-20),
      eventDate: offsetDate(5),
      eventTime: "06:00 AM - 02:00 PM",
      guestCount: 600,
      contactInfo: "077 451 2290",
      specialRequirements: "மணமேடை பூ அலங்காரம் மற்றும் 600 விருந்தினர் உணவு ஏற்பாடு",
      eventDetails: {
        applicantName: "Subramaniam Rajendran",
        applicantAddress: "42 Temple Road, Nallur, Jaffna",
        phone1: "077 451 2290",
        contactName1: "Subramaniam Rajendran",
        phone2: "021 222 4410",
        contactName2: "Rajendran",
        groomName: "அருண் பிரகாஷ்",
        groomArrivalTime: "08:30 AM",
        groomAddress: "14 Station Road, Jaffna",
        brideName: "காவ்யா சுப்பிரமணியம்",
        brideAddress: "42 Temple Road, Nallur, Jaffna",
        muhurthamTime: "09:15 AM - 10:15 AM",
        acHoursTime: "08:30 AM - 01:30 PM",
        lunchStartTime: "12:00 PM",
        lampRequired: "ஆம்",
        extraGarland: "2 மாலைகள்",
        flowerShower: "ஆம்",
        nkThavil: "ஆம்",
        externalManavaraiType: "Natural",
        manavaraiMakerName: "கணேஷ் அலங்காரம்",
        manavaraiMakerPhone: "077 320 4411",
        nkManavaraiDecorType: "Natural",
        decoratorPhone: "076 901 2233",
        videoName: "Jaffna Royal Studio",
        videoPhone: "077 889 1122",
        sambalChoice: "அன்னாசி + வெங்காயம் + கெக்கிரிக்காய் + தக்காளி + ப.மிளகாய்",
        paneer: "ஆம்",
        gurukkalName: "சிவஸ்ரீ சண்முக சர்மா",
        gurukkalPhone: "077 210 6655",
        assistantName: "பிரசாத்",
        assistantPhone: "075 612 3344",
      },
      totalAmount: 480000,
      totalPaid: 240000,
      remainingBalance: 240000,
      paymentStatus: "Partial",
      bookingStatus: "Confirmed",
      createdBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "BKG-2026-002",
      customerId: "CUS-1002",
      customerName: "Antony Fernando",
      eventName: "ஷரோன் & டேவிட் திருமணம்",
      eventType: "Christian Wedding",
      hall: "NK2",
      bookingDate: offsetDate(-15),
      eventDate: offsetDate(10),
      eventTime: "05:00 PM - 11:00 PM",
      guestCount: 420,
      contactInfo: "071 884 3102",
      specialRequirements: "வெள்ளை மற்றும் தங்க நிற மேடை அலங்காரம்",
      eventDetails: {
        applicantName: "Antony Fernando",
        applicantAddress: "18 Beach Road, Negombo",
        phone1: "071 884 3102",
        contactName1: "Antony Fernando",
        phone2: "031 223 1900",
        groomName: "டேவிட் ரொட்ரிகோ",
        groomArrivalTime: "05:30 PM",
        groomAddress: "22 Church Road, Jaffna",
        brideName: "ஷரோன் பெர்னாண்டோ",
        brideAddress: "18 Beach Road, Negombo",
        muhurthamTime: "06:00 PM",
        acHoursTime: "05:30 PM - 10:30 PM",
        lunchStartTime: "08:00 PM",
        nkManavaraiDecorType: "Artificial",
        decoratorPhone: "077 441 9087",
        videoName: "Grace Media Productions",
        videoPhone: "071 552 3300",
        sambalChoice: "கரட் சம்பல்",
        paneer: "ஆம்",
      },
      totalAmount: 425000,
      totalPaid: 425000,
      remainingBalance: 0,
      paymentStatus: "Paid",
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
      bookingDate: offsetDate(-10),
      eventDate: offsetDate(14),
      eventTime: "09:00 AM - 04:00 PM",
      guestCount: 350,
      contactInfo: "076 312 8841",
      specialRequirements: "பாரம்பரிய மஞ்சள்-பச்சை அலங்காரம் மற்றும் ஊஞ்சல் ஏற்பாடு",
      eventDetails: {
        applicantName: "Meenakshi Sundaram",
        applicantAddress: "105 KKS Road, Kokuvil, Jaffna",
        phone1: "076 312 8841",
        phone2: "077 510 3321",
        fatherName: "சுந்தரம் நடராஜா",
        motherName: "மீனாட்சி சுந்தரம்",
        daughterName: "அனன்யா சுந்தரம்",
        daughterAddress: "105 KKS Road, Kokuvil, Jaffna",
        parentPhone1: "076 312 8841",
        parentPhone2: "077 510 3321",
        muhurthamTime: "09:30 AM - 10:30 AM",
        acHoursTime: "09:00 AM - 02:00 PM",
        cakeCuttingTime: "11:45 AM",
        lunchStartTime: "12:30 PM",
        oonjal: "ஆம்",
        pallakku: "ஆம்",
        adukkuVilakku: "ஆம்",
        pooThattu: "9",
        kuthuVilakku: "7",
        kamatchiVilakku: "5",
        mayilVilakku: "5",
        thattu11: "11",
        aandalMaalai: "2",
        flowerShower: "ஆம்",
        nkThavil: "ஆம்",
        nkManavaraiDecorType: "Natural",
        decoratorPhone: "077 654 2210",
        videoName: "Nallur Digital Studio",
        videoPhone: "077 998 4412",
        sambalChoice: "தயிர் + வெங்காயம் + ப.மிளகாய் + தக்காளி + கெக்கிரிக்காய்",
        paneer: "ஆம்",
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
      bookingDate: offsetDate(-5),
      eventDate: offsetDate(18),
      eventTime: "05:00 PM - 11:00 PM",
      guestCount: 180,
      contactInfo: "077 908 5512",
      specialRequirements: "பலூன் அலங்காரம் மற்றும் கேக் மேசை",
      eventDetails: {
        applicantName: "Vigneswaran Selvam",
        applicantAddress: "77 Hospital Street, Chavakachcheri",
        phone1: "077 908 5512",
        phone2: "075 440 1209",
        birthdayPersonName: "ஆரவ் விக்னேஸ்வரன்",
        age: "1",
        cakeCuttingTime: "07:30 PM",
        acHoursTime: "05:30 PM - 10:30 PM",
        lunchStartTime: "08:00 PM",
        videoName: "Pixel Moments Jaffna",
        videoPhone: "077 334 8877",
        sambalChoice: "வெங்காயம் + சோஸ்",
      },
      totalAmount: 175000,
      totalPaid: 50000,
      remainingBalance: 125000,
      paymentStatus: "Partial",
      bookingStatus: "Pending",
      createdBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "BKG-2026-005",
      customerId: "CUS-1005",
      customerName: "Jeyakumar Sivapalan",
      eventName: "வணிக சங்க வருடாந்த சிறப்பு விழா",
      eventType: "Special events",
      hall: "NK1",
      bookingDate: offsetDate(-2),
      eventDate: offsetDate(22),
      eventTime: "05:00 PM - 11:00 PM",
      guestCount: 300,
      contactInfo: "077 612 7734",
      specialRequirements: "LED திரை மற்றும் மேடை ஒலிபெருக்கி அமைப்பு",
      eventDetails: {
        applicantName: "Jeyakumar Sivapalan",
        applicantAddress: "61 Point Pedro Road, Kopay",
        phone1: "077 612 7734",
        phone2: "021 224 8811",
        specialEventTitle: "வணிக சங்க வருடாந்த சிறப்பு விழா",
        chiefHostName: "ஜெயகுமார் சிவபாலன்",
        acHoursTime: "05:30 PM - 10:30 PM",
        lunchStartTime: "08:15 PM",
        videoName: "Northern Vision Media",
        videoPhone: "076 445 9900",
        sambalChoice: "கரட் சம்பல்",
      },
      totalAmount: 350000,
      totalPaid: 100000,
      remainingBalance: 250000,
      paymentStatus: "Partial",
      bookingStatus: "Hold",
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
      paymentDate: offsetDate(-20),
      notes: "50% advance via bank transfer",
      recordedBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-002",
      bookingId: "BKG-2026-002",
      customerId: "CUS-1002",
      customerName: "Antony Fernando",
      totalBookingAmount: 425000,
      paymentAmount: 425000,
      paymentType: "Full Payment",
      paymentMethod: "Card",
      paymentDate: offsetDate(-15),
      notes: "Full payment received via POS",
      recordedBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-003",
      bookingId: "BKG-2026-003",
      customerId: "CUS-1003",
      customerName: "Meenakshi Sundaram",
      totalBookingAmount: 320000,
      paymentAmount: 160000,
      paymentType: "Half Payment",
      paymentMethod: "Cash",
      paymentDate: offsetDate(-10),
      notes: "50% advance deposit at office",
      recordedBy: "K. Senthilnathan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-004",
      bookingId: "BKG-2026-004",
      customerId: "CUS-1004",
      customerName: "Vigneswaran Selvam",
      totalBookingAmount: 175000,
      paymentAmount: 50000,
      paymentType: "Half Payment",
      paymentMethod: "Cash",
      paymentDate: offsetDate(-5),
      notes: "Initial booking advance",
      recordedBy: "N. Karthikeyan",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "PAY-2026-005",
      bookingId: "BKG-2026-005",
      customerId: "CUS-1005",
      customerName: "Jeyakumar Sivapalan",
      totalBookingAmount: 350000,
      paymentAmount: 100000,
      paymentType: "Half Payment",
      paymentMethod: "Bank Transfer",
      paymentDate: offsetDate(-2),
      notes: "Hold deposit for corporate event",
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
      details:
        "NK Wedding Hall Admin Dashboard connected to MongoDB Atlas (NK1 & NK2)",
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

async function ensureSeeded(cols: DbCollections): Promise<void> {
  if (!global._nkHallSeedPromise) {
    global._nkHallSeedPromise = (async () => {
      const userCount = await cols.users.countDocuments();
      if (userCount === 0) {
        const seed = createInitialSeedData();
        await Promise.all([
          cols.users.insertMany(seed.users),
          cols.customers.insertMany(seed.customers),
          cols.bookings.insertMany(seed.bookings),
          cols.payments.insertMany(seed.payments),
          cols.eventConfigs.insertMany(seed.eventConfigs),
          cols.activityLogs.insertMany(seed.activityLogs),
        ]);
      }

      // Ensure helpful indexes exist
      await Promise.all([
        cols.users.createIndex({ id: 1 }, { unique: true }),
        cols.users.createIndex({ email: 1 }, { unique: true }),
        cols.customers.createIndex({ id: 1 }, { unique: true }),
        cols.bookings.createIndex({ id: 1 }, { unique: true }),
        cols.bookings.createIndex({ hall: 1, eventDate: 1 }),
        cols.payments.createIndex({ id: 1 }, { unique: true }),
        cols.payments.createIndex({ bookingId: 1 }),
        cols.eventConfigs.createIndex({ id: 1 }, { unique: true }),
      ]);
    })().catch((err) => {
      global._nkHallSeedPromise = undefined;
      throw err;
    });
  }
  await global._nkHallSeedPromise;
}

export async function getCollections(): Promise<DbCollections> {
  const db = await getMongoDb();
  const cols: DbCollections = {
    users: db.collection<UserAccount>("users"),
    customers: db.collection<Customer>("customers"),
    bookings: db.collection<Booking>("bookings"),
    payments: db.collection<PaymentRecord>("payments"),
    eventConfigs: db.collection<EventCategoryConfig>("event_configs"),
    activityLogs: db.collection<ActivityLog>("activity_logs"),
  };
  await ensureSeeded(cols);
  return cols;
}

export function stripMongoId<T extends object>(doc: T): T {
  const { _id: _ignored, ...rest } = doc as T & { _id?: unknown };
  return rest as T;
}

export function calculatePaymentStatus(
  totalAmount: number,
  totalPaid: number
): PaymentStatus {
  if (totalPaid <= 0) return "Unpaid";
  if (totalPaid >= totalAmount) return "Paid";
  return "Partial";
}

export async function recalculateBookingPayments(
  bookingId: string
): Promise<Booking | null> {
  const cols = await getCollections();
  const booking = await cols.bookings.findOne({ id: bookingId });
  if (!booking) return null;

  const bookingPayments = await cols.payments
    .find({ bookingId })
    .toArray();

  const totalPaid = bookingPayments.reduce((sum, p) => sum + p.paymentAmount, 0);
  const remainingBalance = Math.max(0, booking.totalAmount - totalPaid);
  const paymentStatus = calculatePaymentStatus(booking.totalAmount, totalPaid);
  const updatedAt = new Date().toISOString();

  await cols.bookings.updateOne(
    { id: bookingId },
    {
      $set: {
        totalPaid,
        remainingBalance,
        paymentStatus,
        updatedAt,
      },
    }
  );

  await cols.payments.updateMany(
    { bookingId },
    { $set: { totalBookingAmount: booking.totalAmount } }
  );

  return stripMongoId({
    ...booking,
    totalPaid,
    remainingBalance,
    paymentStatus,
    updatedAt,
  });
}

export async function checkHallAvailability(
  hall: HallCode,
  eventDate: string,
  excludeBookingId?: string
): Promise<{
  available: boolean;
  status: "Available" | "Booked" | "Hold";
  conflictingBooking?: Booking;
}> {
  const cols = await getCollections();
  const activeBlockingStatuses: BookingStatus[] = [
    "Confirmed",
    "Pending",
    "Hold",
  ];

  const filter: Record<string, unknown> = {
    hall,
    eventDate,
    bookingStatus: { $in: activeBlockingStatuses },
  };
  if (excludeBookingId) {
    filter.id = { $ne: excludeBookingId };
  }

  const conflict = await cols.bookings.findOne(filter);
  if (!conflict) {
    return { available: true, status: "Available" };
  }

  return {
    available: false,
    status: conflict.bookingStatus === "Hold" ? "Hold" : "Booked",
    conflictingBooking: stripMongoId(conflict),
  };
}

export async function appendActivityLog(
  actor: SessionUser,
  module: ActivityLog["module"],
  action: string,
  details: string,
  targetId?: string
): Promise<void> {
  const cols = await getCollections();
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
  await cols.activityLogs.insertOne(log);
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
