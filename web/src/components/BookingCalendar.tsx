"use client";

import { useMemo, useState } from "react";

interface BookingCalendarProps {
  checkIn: string;
  checkOut: string;
  bookedDates: string[];
  onSelectRange: (checkIn: string, checkOut: string) => void;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function toIso(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function addDaysIso(iso: string, days: number): string {
  const base = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return iso;
  return new Date(base.getTime() + days * 86400000).toISOString().slice(0, 10);
}

function hasBookedBetween(startIso: string, endIso: string, bookedSet: Set<string>): boolean {
  let cursor = startIso;
  let guard = 0;
  while (cursor < endIso && guard < 90) {
    if (bookedSet.has(cursor)) return true;
    cursor = addDaysIso(cursor, 1);
    guard += 1;
  }
  return false;
}

export function BookingCalendar({
  checkIn,
  checkOut,
  bookedDates,
  onSelectRange,
}: BookingCalendarProps) {
  const initialDate = useMemo(() => {
    const d = new Date(`${checkIn}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? new Date(Date.UTC(2026, 11, 1)) : d;
  }, [checkIn]);

  const [viewYear, setViewYear] = useState(initialDate.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getUTCMonth());
  const [selectingEnd, setSelectingEnd] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);

  const bookedSet = useMemo(() => new Set(bookedDates), [bookedDates]);
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const monthLabel = useMemo(() => {
    return new Date(Date.UTC(viewYear, viewMonth, 1)).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }, [viewYear, viewMonth]);

  const cells = useMemo(() => {
    const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1));
    // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const leadingBlanks = (firstDay.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const out: Array<string | null> = [];
    for (let i = 0; i < leadingBlanks; i += 1) out.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) out.push(toIso(viewYear, viewMonth, d));
    return out;
  }, [viewYear, viewMonth]);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleDayClick(iso: string) {
    if (bookedSet.has(iso)) return;

    if (!selectingEnd) {
      const nextOut = addDaysIso(iso, 1);
      onSelectRange(iso, nextOut);
      setSelectingEnd(true);
      return;
    }

    if (iso <= checkIn || hasBookedBetween(checkIn, iso, bookedSet)) {
      const nextOut = addDaysIso(iso, 1);
      onSelectRange(iso, nextOut);
      setSelectingEnd(true);
      return;
    }

    onSelectRange(checkIn, iso);
    setSelectingEnd(false);
    setHovered(null);
  }

  const previewEnd = selectingEnd && hovered && hovered > checkIn ? hovered : checkOut;

  return (
    <div className="rounded-xl border border-[#27272A] bg-[#0A0A0C] p-3.5 sm:p-4">
      {/* Month header */}
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          onClick={prevMonth}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#27272A] text-base text-[#A1A1AA] transition-[border-color,color,transform] duration-150 ease-out active:scale-[0.96] hover:border-[#C98A4B]/60 hover:text-[#F4F4F0]"
        >
          &lsaquo;
        </button>
        <div className="text-center">
          <div className="text-sm font-semibold tracking-tight text-[#F4F4F0]">{monthLabel}</div>
          <div className="font-mono text-[10px] text-[#A1A1AA]">
            {selectingEnd ? "Select check-out date" : "Select check-in date"}
          </div>
        </div>
        <button
          type="button"
          aria-label="Next month"
          onClick={nextMonth}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#27272A] text-base text-[#A1A1AA] transition-[border-color,color,transform] duration-150 ease-out active:scale-[0.96] hover:border-[#C98A4B]/60 hover:text-[#F4F4F0]"
        >
          &rsaquo;
        </button>
      </div>

      {/* Weekday headers */}
      <div className="mb-1.5 grid grid-cols-7 text-center">
        {WEEKDAYS.map((wd) => (
          <span key={wd} className="font-mono text-[10px] font-medium uppercase text-[#71717A]">
            {wd}
          </span>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((iso, idx) => {
          if (!iso) return <div key={`empty-${idx}`} className="h-9" />;

          const dayNum = Number(iso.slice(8, 10));
          const isBooked = bookedSet.has(iso);
          const isStart = iso === checkIn;
          const isEnd = !selectingEnd && iso === checkOut;
          const isInRange = iso > checkIn && iso < previewEnd;
          const isPast = iso < todayIso;

          let cellClasses =
            "relative mx-auto flex min-h-[40px] w-full items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-[background-color,color,border-color] duration-150 ease-out";

          if (isStart || isEnd) {
            cellClasses += " bg-[#C98A4B] font-bold text-[#0A0A0C] shadow-sm";
          } else if (isBooked) {
            cellClasses +=
              " cursor-not-allowed border border-red-500/20 bg-red-500/[0.08] text-red-400/75 line-through decoration-red-400/60";
          } else if (isInRange) {
            cellClasses +=
              " rounded-none bg-[#C98A4B]/18 text-[#EBD2B4] hover:bg-[#C98A4B]/28";
          } else if (isPast) {
            cellClasses += " text-[#52525B] hover:bg-[#16161B] hover:text-[#A1A1AA]";
          } else {
            cellClasses +=
              " text-[#E4E4E7] hover:border hover:border-emerald-500/35 hover:bg-emerald-500/[0.10] hover:text-emerald-200";
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={isBooked}
              aria-label={`${iso}${isBooked ? " booked" : " available"}`}
              aria-pressed={isStart || isEnd}
              onClick={() => handleDayClick(iso)}
              onMouseEnter={() => {
                if (selectingEnd && !isBooked) setHovered(iso);
              }}
              onMouseLeave={() => {
                if (selectingEnd) setHovered(null);
              }}
              className={cellClasses}
            >
              <span>{dayNum}</span>
              {/* Subtle availability indicator dot */}
              {!isStart && !isEnd && !isBooked && !isPast && !isInRange && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 h-1 w-1 rounded-full bg-emerald-400/65"
                />
              )}
              {isBooked && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 h-1 w-1 rounded-full bg-red-400/60"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Minimal availability legend */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 border-t border-[#27272A] pt-2.5 font-mono text-[10px] text-[#A1A1AA]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
          Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-red-400/75" />
          Booked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#C98A4B]" />
          Selected
        </span>
      </div>
    </div>
  );
}
