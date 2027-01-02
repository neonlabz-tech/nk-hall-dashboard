"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const DEFAULT_PAGE_SIZE = 6;

export function paginateItems<T>(
  items: T[],
  currentPage: number,
  pageSize = DEFAULT_PAGE_SIZE
): {
  paginatedItems: T[];
  safePage: number;
  totalPages: number;
  startIndex: number;
} {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  return {
    paginatedItems: items.slice(startIndex, startIndex + pageSize),
    safePage,
    totalPages,
    startIndex,
  };
}

interface PaginationBarProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

export function PaginationBar({
  currentPage,
  totalItems,
  pageSize = DEFAULT_PAGE_SIZE,
  itemLabel = "records",
  onPageChange,
}: PaginationBarProps) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-300/80 px-4 py-3 text-xs text-slate-600">
      <span>
        Showing{" "}
        <span className="font-semibold text-slate-900">{startIndex + 1}</span>
        –
        <span className="font-semibold text-slate-900">{endIndex}</span> of{" "}
        <span className="font-semibold text-slate-900">{totalItems}</span>{" "}
        {itemLabel}
      </span>

      <div className="ml-auto flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          className="h-8 px-2.5"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </Button>
        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
          (pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              className={`h-8 min-w-8 rounded-lg px-2 text-xs font-medium transition-colors cursor-pointer ${
                pageNum === safePage
                  ? "bg-[#0F2942] text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {pageNum}
            </button>
          )
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages}
          className="h-8 px-2.5"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
