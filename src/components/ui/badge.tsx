import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | "default"
    | "success"
    | "warning"
    | "danger"
    | "info"
    | "gold"
    | "muted";
  dot?: boolean;
}

export function Badge({
  className,
  variant = "default",
  dot = false,
  children,
  ...props
}: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-slate-50 text-slate-700 border-slate-200/90",
    success: "bg-emerald-50/70 text-emerald-800 border-emerald-200/70",
    warning: "bg-amber-50/70 text-amber-800 border-amber-200/70",
    danger: "bg-rose-50/70 text-rose-800 border-rose-200/70",
    info: "bg-slate-100/80 text-slate-700 border-slate-200/90",
    gold: "bg-[#faf6ec] text-[#7c5d19] border-[#e8d9b5]",
    muted: "bg-slate-50 text-slate-500 border-slate-200/80",
  };

  const dotColors: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-slate-400",
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-rose-500",
    info: "bg-slate-500",
    gold: "bg-[#C8A24E]",
    muted: "bg-slate-400",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        variants[variant],
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn("h-1.5 w-1.5 rounded-full", dotColors[variant])} />
      )}
      {children}
    </span>
  );
}

export function getBookingStatusVariant(
  status: string
): NonNullable<BadgeProps["variant"]> {
  switch (status) {
    case "Confirmed":
      return "success";
    case "Pending":
      return "info";
    case "Hold":
      return "warning";
    case "Cancelled":
      return "danger";
    default:
      return "default";
  }
}

export function getPaymentStatusVariant(
  status: string
): NonNullable<BadgeProps["variant"]> {
  switch (status) {
    case "Paid":
      return "success";
    case "Partial":
      return "warning";
    case "Unpaid":
      return "danger";
    default:
      return "default";
  }
}
