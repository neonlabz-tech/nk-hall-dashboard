export type UserRole = "super_admin" | "admin_owner";

export type PagePermissionKey =
  | "overview"
  | "bookings"
  | "customers"
  | "staffs"
  | "payments"
  | "analytics"
  | "settings";

export type StaffSalaryType = "Monthly" | "Per Event" | "Daily";

export type StaffStatus = "Active" | "Inactive";

export type HallCode = "NK1" | "NK2";

export type BookingStatus = "Pending" | "Confirmed" | "Hold" | "Cancelled";

export type PaymentStatus = "Paid" | "Partial" | "Unpaid";

export type PaymentType = "Full Payment" | "Half Payment";

export type PaymentMethod = "Card" | "Cash" | "Bank Transfer";

export type EventTypeKey =
  | "Hindu Wedding"
  | "Christian Wedding"
  | "Birthday Party"
  | "Puberty Function"
  | "Other Events"
  | "Special events";

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  allowedPages?: PagePermissionKey[];
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  allowedPages: PagePermissionKey[];
}

export interface Customer {
  id: string;
  fullName: string;
  address: string;
  phone1: string;
  phone2?: string;
  createdAt: string;
}

export interface Staff {
  id: string;
  fullName: string;
  role: string;
  phone1: string;
  phone2?: string;
  nic?: string;
  address?: string;
  salaryType: StaffSalaryType;
  defaultSalary: number;
  status: StaffStatus;
  joinedDate: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: string;
  customerId: string;
  customerName: string;
  eventName: string;
  eventType: EventTypeKey;
  hall: HallCode;
  bookingDate: string; // YYYY-MM-DD
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // e.g., "09:00 AM - 04:00 PM"
  guestCount: number;
  contactInfo: string;
  specialRequirements?: string;
  eventDetails: Record<string, string>; // Dynamic event-specific Tamil form values
  totalAmount: number;
  totalPaid: number;
  remainingBalance: number;
  paymentStatus: PaymentStatus;
  bookingStatus: BookingStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  totalBookingAmount: number;
  paymentAmount: number;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  paymentDate: string; // YYYY-MM-DD
  notes?: string;
  authorizedAdjustment?: boolean;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  expenseDate: string; // YYYY-MM-DD
  paidTo?: string;
  staffId?: string;
  staffName?: string;
  bookingId?: string;
  bookingLabel?: string;
  referenceNo?: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventFormFieldConfig {
  key: string;
  tamilLabel: string;
  tamilPlaceholder: string;
  tamilDescription?: string;
  type: "text" | "number" | "textarea" | "date" | "time" | "select";
  required: boolean;
  options?: { value: string; tamilLabel: string }[];
}

export interface EventCategoryConfig {
  id: string;
  eventType: EventTypeKey;
  tamilTitle: string;
  tamilDescription: string;
  tamilInstructions: string;
  defaultBasePrice: number;
  active: boolean;
  fields: EventFormFieldConfig[];
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  module:
    | "Auth"
    | "Bookings"
    | "Customers"
    | "Staffs"
    | "Payments"
    | "Finance"
    | "Settings";
  targetId?: string;
  details: string;
  timestamp: string;
}

export interface DatabaseSchema {
  users: UserAccount[];
  customers: Customer[];
  staffs?: Staff[];
  bookings: Booking[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  eventConfigs: EventCategoryConfig[];
  activityLogs: ActivityLog[];
}
