"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Booking, PassListing, Venue } from "@/lib/fraction-store";
import {
  OnChainVenueSnapshot,
  fetchOnChainVenueSnapshot,
} from "@/lib/contracts";
import { ChartDonutHalftone } from "@/components/ui/chart-donut-halftone";

interface MyPassesDashboardProps {
  venues: Venue[];
  bookings: Booking[];
  listings: PassListing[];
  passMap: Record<string, number>;
  fractBalance: number;
  walletAddress?: string;
  onBrowse: () => void;
  onTrade: (venue: Venue, mode: "BUY" | "SELL") => void;
}

type RangeKey = "1D" | "7D" | "30D" | "ALL";

const RANGE_MS: Record<Exclude<RangeKey, "ALL">, number> = {
  "1D": 24 * 60 * 60 * 1000,
  "7D": 7 * 24 * 60 * 60 * 1000,
  "30D": 30 * 24 * 60 * 60 * 1000,
};

export function MyPassesDashboard({
  venues,
  bookings,
  listings,
  fractBalance,
  walletAddress,
  onBrowse,
  onTrade,
}: MyPassesDashboardProps) {
  const [range, setRange] = useState<RangeKey>("1D");
  const [chainSnapshots, setChainSnapshots] = useState<Record<number, OnChainVenueSnapshot>>({});
  const [syncing, setSyncing] = useState(false);

  // One-time hard reset of stale pre-upgrade localStorage pass/booking caches
  useEffect(() => {
    if (typeof window === "undefined") return;
    const RESET_KEY = "fraction_hard_reset_v5";
    if (localStorage.getItem(RESET_KEY) === "1") return;
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith("fraction_passmap_") ||
          k === "fraction_bookings_v2" ||
          k === "fraction_listings_v1" ||
          k === "fraction_venues_v4")
      ) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(RESET_KEY, "1");
  }, []);

  const syncOnChain = useCallback(async () => {
    setSyncing(true);
    try {
      const activeVenues = venues.filter((v) => v.status === "Active");
      const snaps = await Promise.all(
        activeVenues.map((v) =>
          fetchOnChainVenueSnapshot(v.onChainId, walletAddress).catch(() => null)
        )
      );
      const nextMap: Record<number, OnChainVenueSnapshot> = {};
      snaps.forEach((s) => {
        if (s) nextMap[s.onChainId] = s;
      });
      setChainSnapshots(nextMap);
    } finally {
      setSyncing(false);
    }
  }, [venues, walletAddress]);

  useEffect(() => {
    syncOnChain();
  }, [syncOnChain]);

  // Single source of truth: live on-chain passBalance from the smart contract
  const getHeldCount = useCallback(
    (v: Venue) => chainSnapshots[v.onChainId]?.userPasses || 0,
    [chainSnapshots]
  );

  const heldVenues = useMemo(
    () => venues.filter((v) => getHeldCount(v) > 0),
    [venues, getHeldCount]
  );

  const filteredBookings = useMemo(() => {
    if (range === "ALL") return bookings;
    const cutoff = Date.now() - RANGE_MS[range];
    return bookings.filter((b) => {
      const ts = new Date(b.createdAt).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    });
  }, [bookings, range]);

  const metrics = useMemo(() => {
    return heldVenues
      .map((venue) => {
        const held = getHeldCount(venue);
        const snap = chainSnapshots[venue.onChainId];
        const totalSold = Math.max(snap?.sold || 0, held);
        const shareRatio = Math.min(1, held / Math.max(1, totalSold));
        const bps = snap?.distributionBps || venue.distributionBps;
        const pendingPool = snap?.pendingPoolFract || 0;

        const venueBookings = filteredBookings.filter((b) => b.venueId === venue.id);
        const poolAdded = Number(
          venueBookings.reduce((sum, b) => sum + b.poolShare, 0).toFixed(4)
        );
        const effectivePool = Math.max(poolAdded, pendingPool);
        const earnedInRange = Number((effectivePool * shareRatio).toFixed(4));
        const estPerBooking = Number(
          (((venue.bookingCostUnit * bps) / 10000) * shareRatio).toFixed(4)
        );

        const asks = listings
          .filter((l) => l.venueId === venue.id && l.qtyRemaining > 0)
          .sort((a, b) => a.priceUsdc - b.priceUsdc);

        return {
          venue,
          held,
          totalSold,
          sharePct: Math.round(shareRatio * 100),
          bps,
          pendingPool,
          bookingCount: venueBookings.length,
          earnedInRange,
          estPerBooking,
          lowestAsk: asks[0] ? asks[0].priceUsdc : null,
        };
      })
      .sort((a, b) => b.earnedInRange - a.earnedInRange || b.held - a.held);
  }, [heldVenues, getHeldCount, chainSnapshots, filteredBookings, listings]);

  const totalEarned = useMemo(
    () => Number(metrics.reduce((sum, m) => sum + m.earnedInRange, 0).toFixed(4)),
    [metrics]
  );
  const totalPasses = useMemo(
    () => metrics.reduce((sum, m) => sum + m.held, 0),
    [metrics]
  );
  const topVenue = metrics[0] || null;

  // Clean zero-state: hide extra sections & controls when user holds 0 passes
  if (!syncing && totalPasses === 0) {
    return (
      <div className="mb-12 rounded-2xl border border-[#27272A] bg-[#16161B]/85 p-10 text-center">
        <div className="font-mono text-xs uppercase tracking-widest text-[#C98A4B]">
          No Active Passes
        </div>
        <h2 className="mt-2 text-2xl font-extrabold uppercase">0 Loyalty Passes Held</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#A1A1AA]">
          Buy a loyalty pass to unlock venue perks and track your FRACT rewards here.
        </p>
        <button
          type="button"
          onClick={onBrowse}
          className="mt-5 rounded-xl bg-[#C98A4B] px-6 py-3 text-xs font-bold uppercase text-[#0A0A0C] transition hover:bg-[#EBD2B4]"
        >
          Browse Loyalty Passes
        </button>
      </div>
    );
  }

  return (
    <div className="mb-12 space-y-6">
      {/* Compact Timeframe Switcher (1D / 7D / 30D / ALL) + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[#27272A] bg-[#16161B]/90 p-0.5 font-mono text-xs">
          {(["1D", "7D", "30D", "ALL"] as RangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`relative min-h-[40px] rounded-md px-3 py-1.5 font-bold transition-colors ${
                range === key
                  ? "text-[#0A0A0C]"
                  : "text-[#A1A1AA] hover:text-[#F4F4F0]"
              }`}
            >
              {range === key && (
                <motion.span
                  layoutId="mypasses-range-pill"
                  transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                  className="absolute inset-0 rounded-md bg-[#C98A4B]"
                />
              )}
              <span className="relative z-10">{key}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={syncOnChain}
          disabled={syncing}
          className="min-h-[40px] rounded-lg border border-[#27272A] bg-[#16161B]/90 px-3.5 py-1.5 font-mono text-[11px] text-[#A1A1AA] transition-[border-color,color,transform] duration-150 ease-out active:scale-[0.96] hover:border-[#C98A4B] hover:text-[#F4F4F0] disabled:opacity-50"
        >
          {syncing ? "Syncing..." : "Refresh"}
        </button>
      </div>

      {/* Focused KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="min-w-0 rounded-xl border border-[#C98A4B]/40 bg-[#16161B]/90 p-4 sm:p-5">
          <div className="font-mono text-[11px] uppercase text-[#A1A1AA]">
            Unclaimed ({range})
          </div>
          <div className="mt-1 truncate text-2xl font-extrabold tabular-nums text-[#C98A4B] sm:text-3xl">
            {totalEarned.toLocaleString()}
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-[#27272A] bg-[#16161B]/85 p-4 sm:p-5">
          <div className="font-mono text-[11px] uppercase text-[#A1A1AA]">Wallet FRACT</div>
          <div className="mt-1 truncate text-2xl font-extrabold tabular-nums text-[#EBD2B4] sm:text-3xl">
            {fractBalance.toLocaleString()}
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-[#27272A] bg-[#16161B]/85 p-4 sm:p-5">
          <div className="font-mono text-[11px] uppercase text-[#A1A1AA]">Top Venue</div>
          <div className="mt-1 truncate text-lg font-extrabold text-[#F4F4F0] sm:text-xl">
            {topVenue ? topVenue.venue.name : "—"}
          </div>
          {topVenue && (
            <div className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-[#C98A4B]">
              {topVenue.earnedInRange} FRACT ({range})
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-[#27272A] bg-[#16161B]/85 p-4 sm:p-5">
          <div className="font-mono text-[11px] uppercase text-[#A1A1AA]">Active Passes</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#F4F4F0] sm:text-3xl">{totalPasses}</div>
        </div>
      </div>

      {/* Held Pass Breakdown — Bayer Halftone Donut */}
      {metrics.length > 0 && (
        <div className="rounded-2xl border border-[#27272A] bg-[#16161B]/85 p-5 backdrop-blur-md">
          <ChartDonutHalftone
            title="Active Pass Breakdown"
            unit="passes"
            data={metrics.map((m) => ({ label: m.venue.name, value: m.held }))}
          />
        </div>
      )}

      {/* Held Venue Cards (On-Chain Source of Truth) */}
      <div className="grid gap-4 lg:grid-cols-2">
        {metrics.map((m, idx) => {
          const sharePct =
            totalEarned > 0 ? Math.round((m.earnedInRange / totalEarned) * 100) : 0;
          return (
            <article
              key={m.venue.id}
              className={`overflow-hidden rounded-2xl border bg-[#16161B]/85 ${
                idx === 0 && m.earnedInRange > 0 ? "border-[#C98A4B]/60" : "border-[#27272A]"
              }`}
            >
              <div className="flex flex-col sm:flex-row">
                <img
                  src={m.venue.img}
                  alt={m.venue.name}
                  className="h-36 w-full shrink-0 object-cover sm:h-auto sm:w-40"
                />
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-[10px] uppercase text-[#C98A4B]">
                          {m.venue.city}
                        </div>
                        <h3 className="text-lg font-extrabold">{m.venue.name}</h3>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#C98A4B]/40 bg-[#C98A4B]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#EBD2B4]">
                        {m.held} HELD
                      </span>
                    </div>

                    <div className="mt-3 rounded-lg border border-[#27272A] bg-[#0A0A0C] p-3 font-mono text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#A1A1AA]">Unclaimed ({range})</span>
                        <span className="font-bold text-[#C98A4B]">{m.earnedInRange} FRACT</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#27272A]">
                        <div className="h-full bg-[#C98A4B]" style={{ width: `${sharePct}%` }} />
                      </div>
                      <div className="mt-1.5 flex justify-end text-[10px] text-[#71717A]">
                        <span>~{m.estPerBooking} FRACT / booking</span>
                      </div>
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[10px]">
                      <div className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-1.5">
                        <div className="text-[#71717A]">BOOKINGS</div>
                        <div className="font-bold text-[#F4F4F0]">{m.bookingCount}</div>
                      </div>
                      <div className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-1.5">
                        <div className="text-[#71717A]">POOL</div>
                        <div className="font-bold text-[#EBD2B4]">{m.pendingPool} FRACT</div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#27272A] pt-3">
                    <button
                      type="button"
                      onClick={() => onTrade(m.venue, "BUY")}
                      className="min-h-[40px] rounded-lg bg-[#C98A4B] py-1.5 font-mono text-[11px] font-bold uppercase text-[#0A0A0C] transition-[background-color,transform] duration-150 ease-out active:scale-[0.96] hover:bg-[#EBD2B4]"
                    >
                      Buy More
                    </button>
                    <button
                      type="button"
                      onClick={() => onTrade(m.venue, "SELL")}
                      className="min-h-[40px] rounded-lg border border-[#27272A] bg-[#0A0A0C] py-1.5 font-mono text-[11px] font-bold uppercase text-[#EBD2B4] transition-[border-color,transform] duration-150 ease-out active:scale-[0.96] hover:border-[#C98A4B]"
                    >
                      Sell
                    </button>
                    <a
                      href="/marketplace"
                      className="flex min-h-[40px] items-center justify-center rounded-lg border border-[#27272A] bg-[#0A0A0C] py-1.5 font-mono text-[11px] font-bold uppercase text-[#F4F4F0] transition-[border-color,transform] duration-150 ease-out active:scale-[0.96] hover:border-[#C98A4B]"
                    >
                      Book
                    </a>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
