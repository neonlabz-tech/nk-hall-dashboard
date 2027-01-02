import type { Collection } from "mongodb";
import { DEFAULT_EVENT_CONFIGS } from "@/config/event-forms";
import { getMongoDb } from "@/lib/mongodb";
import type {
  ActivityLog,
  Booking,
  BookingStatus,
  Customer,
  EventCategoryConfig,
  ExpenseRecord,
  HallCode,
  PaymentRecord,
  PaymentStatus,
  SessionUser,
  Staff,
  UserAccount,
} from "@/types";

export interface DbCollections {
  users: Collection<UserAccount>;
  customers: Collection<Customer>;
  staffs: Collection<Staff>;
  bookings: Collection<Booking>;
  payments: Collection<PaymentRecord>;
  expenses: Collection<ExpenseRecord>;
  eventConfigs: Collection<EventCategoryConfig>;
  activityLogs: Collection<ActivityLog>;
}

declare global {
  // eslint-disable-next-line no-var
  var _nkHallSeedPromise: Promise<void> | undefined;
}

async function ensureSeeded(cols: DbCollections): Promise<void> {
  if (!global._nkHallSeedPromise) {
    global._nkHallSeedPromise = (async () => {
      const configCount = await cols.eventConfigs.countDocuments();
      if (configCount === 0) {
        await cols.eventConfigs.insertMany(DEFAULT_EVENT_CONFIGS);
      }

      // Ensure helpful indexes exist
      await Promise.all([
        cols.users.createIndex({ id: 1 }, { unique: true }),
        cols.users.createIndex({ email: 1 }, { unique: true }),
        cols.customers.createIndex({ id: 1 }, { unique: true }),
        cols.staffs.createIndex({ id: 1 }, { unique: true }),
        cols.bookings.createIndex({ id: 1 }, { unique: true }),
        cols.bookings.createIndex({ hall: 1, eventDate: 1 }),
        cols.payments.createIndex({ id: 1 }, { unique: true }),
        cols.payments.createIndex({ bookingId: 1 }),
        cols.expenses.createIndex({ id: 1 }, { unique: true }),
        cols.expenses.createIndex({ expenseDate: -1 }),
        cols.expenses.createIndex({ category: 1 }),
        cols.expenses.createIndex({ staffId: 1 }),
        cols.expenses.createIndex({ bookingId: 1 }),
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
    staffs: db.collection<Staff>("staffs"),
    bookings: db.collection<Booking>("bookings"),
    payments: db.collection<PaymentRecord>("payments"),
    expenses: db.collection<ExpenseRecord>("expenses"),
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
