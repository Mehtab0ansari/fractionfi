"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useActiveAccount, useSendTransaction } from "thirdweb/react";
import { prepareContractCall } from "thirdweb";
import { usdcContract, protocolContract, PROTOCOL_ADDRESS, fetchOnChainBalances } from "@/lib/contracts";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import { HalftoneFlowBg } from "@/components/HalftoneFlowBg";
import { BookingCalendar } from "@/components/BookingCalendar";
import {
  Venue,
  Booking,
  getVenues,
  saveVenues,
  getWalletPoints,
  setWalletPoints,
  getWalletUsdc,
  setWalletUsdc,
  getBookings,
  saveBooking,
  getBookedDatesForVenue,
} from "@/lib/fraction-store";

function addDaysIso(startIso: string, days: number): string {
  const base = new Date(`${startIso}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return startIso;
  return new Date(base.getTime() + days * 86400000).toISOString().slice(0, 10);
}

function diffNights(checkInIso: string, checkOutIso: string): number {
  const a = new Date(`${checkInIso}T00:00:00Z`).getTime();
  const b = new Date(`${checkOutIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 1;
  return Math.max(1, Math.min(30, Math.round((b - a) / 86400000)));
}

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function buildDateRange(startIso: string, nights: number): string[] {
  const out: string[] = [];
  const base = new Date(`${startIso}T00:00:00Z`);
  for (let i = 0; i < nights; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export default function MarketplacePage() {
  const account = useActiveAccount();
  const { mutateAsync: sendTx } = useSendTransaction();
  const [isBooking, setIsBooking] = useState(false);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pts, setPts] = useState<number>(0);
  const [usdc, setUsdc] = useState<number>(0);
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("All");
  const [selected, setSelected] = useState<Venue | null>(null);
  const [date, setDate] = useState("2026-12-20");
  const [checkOut, setCheckOut] = useState("2026-12-21");
  const [nights, setNights] = useState(1);
  const [guests, setGuests] = useState(2);
  const [showCalendar, setShowCalendar] = useState(true);
  const [payAsset, setPayAsset] = useState<"FRACT" | "USDC">("FRACT");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setVenues(getVenues());
    setBookings(getBookings());
  }, []);

  useEffect(() => {
    setPts(getWalletPoints(account?.address));
    setUsdc(getWalletUsdc(account?.address));
    if (account?.address) {
      fetchOnChainBalances(account.address)
        .then((b) => {
          setPts(b.fract);
          setUsdc(b.usdc);
        })
        .catch(() => {});
    }
  }, [account?.address]);

  const countries = ["All", ...Array.from(new Set(venues.map((v) => v.country)))];
  const filtered = venues.filter((v) => {
    if (v.status !== "Active") return false;
    if (country !== "All" && v.country !== country) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return v.name.toLowerCase().includes(q) || v.city.toLowerCase().includes(q);
    }
    return true;
  });

  const lockedDates = selected ? getBookedDatesForVenue(selected.id) : [];
  const selectedRange = buildDateRange(date, nights);
  const dateConflict = selectedRange.find((d) => lockedDates.includes(d)) || null;

  function handleSelectRange(nextIn: string, nextOut: string) {
    setDate(nextIn);
    setCheckOut(nextOut);
    setNights(diffNights(nextIn, nextOut));
    setMsg("");
  }

  async function handleBook() {
    if (!selected || !account) return;
    const requestedDates = buildDateRange(date, nights);
    const conflict = requestedDates.find((d) => lockedDates.includes(d));
    if (conflict) {
      setMsg(`Date ${conflict} is already booked by another guest. Pick another date.`);
      return;
    }

    const cost = selected.bookingCostUnit * nights;
    const yyyymmdd = BigInt(date.replace(/-/g, ""));
    setIsBooking(true);
    try {
      setMsg("");
      if (payAsset === "USDC") {
        const approveTx = prepareContractCall({
          contract: usdcContract,
          method: "function approve(address spender, uint256 amount) returns (bool)",
          params: [PROTOCOL_ADDRESS, BigInt(Math.round(cost * 1_000_000))],
        });
        await sendTx(approveTx);
      }
      const bookTx = prepareContractCall({
        contract: protocolContract,
        method: "function bookVenue(uint256 venueId, uint256 startDateYyyymmdd, uint256 nights, bool payWithFract)",
        params: [BigInt(selected.onChainId), yyyymmdd, BigInt(nights), payAsset === "FRACT"],
      });
      await sendTx(bookTx);
    } catch (err: unknown) {
      const m = err instanceof Error ? err.message : "Transaction rejected";
      setMsg(`Booking failed: ${m}`);
      setIsBooking(false);
      return;
    }
    setIsBooking(false);
    if (payAsset === "FRACT") {
      if (pts < cost) {
        setMsg(`Insufficient FRACT. Need ${cost} FRACT, have ${pts} FRACT.`);
        return;
      }
      const nextPts = pts - cost;
      setWalletPoints(account.address, nextPts);
      setPts(nextPts);
    } else {
      if (usdc < cost) {
        setMsg(`Insufficient USDC. Need ${cost} USDC, have ${usdc} USDC.`);
        return;
      }
      const nextUsdc = usdc - cost;
      setWalletUsdc(account.address, nextUsdc);
      setUsdc(nextUsdc);
    }

    const poolShare = Number(((cost * selected.distributionBps) / 10000).toFixed(4));
    const updatedVenues = venues.map((v) =>
      v.id === selected.id
        ? { ...v, pendingPoolFract: Number((v.pendingPoolFract + poolShare).toFixed(4)) }
        : v
    );
    setVenues(updatedVenues);
    saveVenues(updatedVenues);

    const newBooking: Booking = {
      id: `bk-${Date.now()}`,
      wallet: account.address,
      venueId: selected.id,
      venueName: selected.name,
      startDate: date,
      nights,
      bookedDates: requestedDates,
      payAsset,
      totalCost: cost,
      poolShare,
      createdAt: new Date().toISOString(),
    };
    saveBooking(newBooking);
    setBookings(getBookings());
    setMsg(`Booked ${formatShortDate(date)} → ${formatShortDate(checkOut)}`);
  }

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  return (
    <AuthGate title="MARKETPLACE" subtitle="Sign in to continue.">
      <div className="relative min-h-screen bg-[#0A0A0C] text-[#F4F4F0]">
        <HalftoneFlowBg />
        <Navbar ptsOverride={account ? pts : undefined} />
        <main className="relative z-10 mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6 sm:pt-28">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold uppercase tracking-tight sm:text-5xl">
                MARKETPLACE
              </h1>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:flex">
              <div className="rounded-xl border border-[#27272A] bg-[#16161B]/85 px-5 py-3 backdrop-blur-md">
                <div className="font-mono text-xs text-[#A1A1AA]">FRACT BALANCE</div>
                <div className="text-xl font-extrabold text-[#C98A4B]">
                  {pts.toLocaleString()} FRACT
                </div>
              </div>
              <div className="rounded-xl border border-[#27272A] bg-[#16161B]/85 px-5 py-3 backdrop-blur-md">
                <div className="font-mono text-xs text-[#A1A1AA]">USDC BALANCE</div>
                <div className="text-xl font-extrabold text-[#EBD2B4]">
                  ${usdc.toLocaleString()} USDC
                </div>
              </div>
            </div>
          </div>

          <div className="mb-8 flex flex-wrap gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search places to book..."
              className="w-full max-w-sm rounded-lg border border-[#27272A] bg-[#16161B]/90 px-3.5 py-2 text-sm text-[#F4F4F0] outline-none focus:border-[#C98A4B]"
            />
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="rounded-lg border border-[#27272A] bg-[#16161B]/90 px-3.5 py-2 text-sm text-[#F4F4F0] outline-none focus:border-[#C98A4B]"
            >
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((v) => {
              const bookedCount = getBookedDatesForVenue(v.id).length;
              return (
                <article
                  key={v.id}
                  className="overflow-hidden rounded-xl border border-[#27272A] bg-[#16161B]/85 backdrop-blur-md transition hover:border-[#C98A4B]"
                >
                  <img src={v.img} alt={v.name} className="h-48 w-full object-cover" />
                  <div className="p-5">
                    <div className="flex justify-between font-mono text-xs text-[#C98A4B]">
                      <span>{v.city} · {v.category}</span>
                      <span className="text-[#A1A1AA]">{bookedCount} DATES BOOKED</span>
                    </div>
                    <h2 className="mt-1.5 text-xl font-bold">{v.name}</h2>
                    <p className="mt-1.5 text-sm text-[#A1A1AA]">{v.perk}</p>
                    <div className="mt-4 flex items-center justify-between border-t border-[#27272A] pt-4">
                      <span className="font-mono text-sm font-bold text-[#EBD2B4]">
                        {v.bookingCostUnit} FRACT / USDC NIGHT
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(v);
                          setMsg("");
                        }}
                        className="rounded-lg bg-[#C98A4B] px-3.5 py-1.5 text-xs font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
                      >
                        Book Now
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {bookings.length > 0 && (
            <section className="mt-14">
              <h2 className="text-2xl font-extrabold uppercase">Confirmed Bookings</h2>
              <div className="mt-4 overflow-x-auto rounded-xl border border-[#27272A] bg-[#16161B]/85 backdrop-blur-md">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#27272A] font-mono text-xs text-[#A1A1AA]">
                    <tr>
                      <th className="p-3.5">Venue</th>
                      <th className="p-3.5">Dates</th>
                      <th className="p-3.5">Paid</th>
                      <th className="p-3.5">Admin Pool Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id} className="border-b border-[#27272A]/60">
                        <td className="p-3.5 font-semibold">{b.venueName}</td>
                        <td className="p-3.5 font-mono text-xs">{b.bookedDates.join(", ")}</td>
                        <td className="p-3.5 font-mono text-xs text-[#EBD2B4]">
                          {b.totalCost} {b.payAsset}
                        </td>
                        <td className="p-3.5 font-mono text-xs text-[#C98A4B]">
                          +{b.poolShare} FRACT
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <AnimatePresence>
          {selected && (
            <motion.div
              key="market-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              role="dialog"
              aria-modal="true"
              aria-label={selected.name}
              onClick={(e) => {
                if (e.target === e.currentTarget) setSelected(null);
              }}
              className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 px-3 pb-4 pt-20 backdrop-blur-sm sm:px-6 sm:pb-6 sm:pt-24"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                transition={{ type: "spring", stiffness: 360, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
                className="relative flex max-h-[calc(100dvh-6.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#C98A4B]/60 bg-[#16161B] shadow-2xl"
              >
                {/* Sticky mobile-friendly header with always-visible X close button */}
                <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[#27272A] bg-[#16161B]/95 px-4 py-3 backdrop-blur-md sm:px-6">
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-mono text-[11px] uppercase text-[#C98A4B]">
                      {selected.city}, {selected.country}
                    </div>
                    <h2 className="truncate text-lg font-extrabold uppercase sm:text-xl">
                      {selected.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Close modal"
                    onClick={() => setSelected(null)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C98A4B]/60 bg-[#0A0A0C] text-xl font-bold leading-none text-[#F4F4F0] transition hover:bg-[#C98A4B] hover:text-[#0A0A0C]"
                  >
                    &times;
                  </button>
                </div>

                <div className="overflow-y-auto">
                  <div className="grid md:grid-cols-12">
                    {/* Left: Property Showcase */}
                    <div className="border-b border-[#27272A] bg-[#0A0A0C] p-4 sm:p-6 md:col-span-6 md:border-b-0 md:border-r">
                      <div className="relative overflow-hidden rounded-xl border border-[#27272A]">
                        <img
                          src={selected.img}
                          alt={selected.name}
                          className="h-48 w-full object-cover sm:h-56"
                        />
                        <span className="absolute left-3 top-3 rounded-full bg-[#0A0A0C]/85 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#C98A4B] backdrop-blur-md">
                          {selected.category}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <span className="rounded-full border border-[#27272A] bg-[#16161B] px-3 py-1 font-mono text-[10px] text-[#EBD2B4]">
                          Instant confirmation
                        </span>
                        <span className="rounded-full border border-[#27272A] bg-[#16161B] px-3 py-1 font-mono text-[10px] text-[#EBD2B4]">
                          Date-locked stay
                        </span>
                        <span className="rounded-full border border-[#27272A] bg-[#16161B] px-3 py-1 font-mono text-[10px] text-[#EBD2B4]">
                          Zero gas fee
                        </span>
                      </div>

                      <div className="mt-4 rounded-xl border border-[#27272A] bg-[#16161B]/60 p-4">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                          Included with stay
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#F4F4F0]">{selected.perk}</p>
                      </div>

                      <div className="mt-4 rounded-xl border border-[#27272A] bg-[#16161B]/60 p-4">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                          Location
                        </div>
                        <div className="mt-2 flex items-start gap-2.5">
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#C98A4B"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            className="mt-0.5 shrink-0"
                          >
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          <div className="text-sm leading-snug text-[#F4F4F0]">
                            <div>{selected.address || `${selected.city}, ${selected.country}`}</div>
                            {selected.address && (
                              <div className="mt-0.5 font-mono text-[11px] text-[#A1A1AA]">
                                {selected.city}, {selected.country}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right: Airbnb-Style Reservation Card */}
                    <div className="flex flex-col justify-between p-4 sm:p-6 md:col-span-6">
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <span className="text-2xl font-extrabold text-[#F4F4F0]">
                              {selected.bookingCostUnit} {payAsset}
                            </span>
                            <span className="ml-1.5 font-mono text-xs text-[#A1A1AA]">/ night</span>
                          </div>
                          <span className="rounded-full border border-[#27272A] bg-[#0A0A0C] px-2.5 py-1 font-mono text-[11px] text-[#EBD2B4]">
                            {nights} night{nights > 1 ? "s" : ""}
                          </span>
                        </div>

                        {/* Paired CHECK-IN / CHECK-OUT box (Airbnb-style trigger) */}
                        <div className="mt-4 overflow-hidden rounded-xl border border-[#3F3F46] bg-[#0A0A0C]">
                          <div className="grid grid-cols-2 divide-x divide-[#3F3F46]">
                            <button
                              type="button"
                              onClick={() => setShowCalendar((s) => !s)}
                              className="block w-full px-3.5 py-2.5 text-left transition hover:bg-[#16161B]"
                            >
                              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#C98A4B]">
                                Check-in
                              </span>
                              <span className="mt-0.5 block text-sm font-medium text-[#F4F4F0]">
                                {formatShortDate(date)}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowCalendar((s) => !s)}
                              className="block w-full px-3.5 py-2.5 text-left transition hover:bg-[#16161B]"
                            >
                              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#C98A4B]">
                                Check-out
                              </span>
                              <span className="mt-0.5 block text-sm font-medium text-[#F4F4F0]">
                                {formatShortDate(checkOut)}
                              </span>
                            </button>
                          </div>
                          <div className="flex items-center justify-between border-t border-[#3F3F46] px-3.5 py-2.5">
                            <div>
                              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#C98A4B]">
                                Guests
                              </span>
                              <span className="text-sm font-medium text-[#F4F4F0]">
                                {guests} guest{guests > 1 ? "s" : ""}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                aria-label="Decrease guests"
                                onClick={() => setGuests((g) => Math.max(1, g - 1))}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#3F3F46] text-base text-[#F4F4F0] hover:border-[#C98A4B]"
                              >
                                &minus;
                              </button>
                              <button
                                type="button"
                                aria-label="Increase guests"
                                onClick={() => setGuests((g) => Math.min(12, g + 1))}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#3F3F46] text-base text-[#F4F4F0] hover:border-[#C98A4B]"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>

                        {showCalendar && (
                          <div className="mt-3">
                            <BookingCalendar
                              checkIn={date}
                              checkOut={checkOut}
                              bookedDates={lockedDates}
                              onSelectRange={handleSelectRange}
                            />
                          </div>
                        )}

                        {dateConflict && (
                          <div className="mt-2.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono text-[11px] text-red-300">
                            {formatShortDate(dateConflict)} is already booked. Pick different dates.
                          </div>
                        )}

                        {/* Payment Asset Toggle */}
                        <div className="mt-4">
                          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                            Pay with
                          </div>
                          <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl bg-[#0A0A0C] p-1">
                            {(["FRACT", "USDC"] as const).map((asset) => (
                              <button
                                key={asset}
                                type="button"
                                onClick={() => setPayAsset(asset)}
                                className={`relative rounded-lg py-2 font-mono text-xs font-bold transition-colors ${
                                  payAsset === asset
                                    ? "text-[#0A0A0C]"
                                    : "text-[#A1A1AA] hover:text-[#F4F4F0]"
                                }`}
                              >
                                {payAsset === asset && (
                                  <motion.span
                                    layoutId="market-pay-pill"
                                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                                    className="absolute inset-0 rounded-lg bg-[#C98A4B]"
                                  />
                                )}
                                <span className="relative z-10">{asset}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Price Breakdown Receipt */}
                        <div className="mt-4 space-y-2 rounded-xl border border-[#27272A] bg-[#0A0A0C] p-4 text-xs">
                          <div className="flex justify-between text-[#A1A1AA]">
                            <span>
                              {selected.bookingCostUnit} {payAsset} &times; {nights} night{nights > 1 ? "s" : ""}
                            </span>
                            <span className="font-mono text-[#F4F4F0]">
                              {selected.bookingCostUnit * nights} {payAsset}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#A1A1AA]">
                            <span>Dates</span>
                            <span className="font-mono text-[#F4F4F0]">
                              {formatShortDate(date)} &rarr; {formatShortDate(checkOut)}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#A1A1AA]">
                            <span>Network fee</span>
                            <span className="font-mono text-emerald-400">Sponsored</span>
                          </div>
                          <div className="flex justify-between border-t border-[#27272A] pt-2.5 text-sm font-bold text-[#F4F4F0]">
                            <span>Total</span>
                            <span className="font-mono text-[#C98A4B]">
                              {selected.bookingCostUnit * nights} {payAsset}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(dateConflict) || isBooking}
                        onClick={handleBook}
                        className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C98A4B] py-3 text-sm font-bold uppercase tracking-wide text-[#0A0A0C] transition hover:bg-[#EBD2B4] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isBooking && (
                          <span
                            aria-hidden="true"
                            className="h-4 w-4 animate-spin rounded-full border-2 border-[#0A0A0C]/30 border-t-[#0A0A0C]"
                          />
                        )}
                        <span>
                          {isBooking
                            ? "Reserving..."
                            : dateConflict
                              ? "Dates Unavailable"
                              : `Reserve · ${selected.bookingCostUnit * nights} ${payAsset}`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
          </AnimatePresence>

          {/* Clean Floating Toast Notification */}
          {msg && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-5 right-5 z-[120] flex max-w-xs items-center gap-3 rounded-xl border border-[#C98A4B]/55 bg-[#16161B]/95 px-4 py-3 shadow-2xl backdrop-blur-md"
            >
              <span className="flex-1 font-mono text-xs text-[#EBD2B4]">{msg}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setMsg("")}
                className="shrink-0 text-sm leading-none text-[#A1A1AA] hover:text-[#F4F4F0]"
              >
                &times;
              </button>
            </div>
          )}
        </main>
      </div>
    </AuthGate>
  );
}
