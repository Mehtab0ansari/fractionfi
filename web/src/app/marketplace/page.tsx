"use client";

import { useEffect, useState } from "react";
import { useActiveAccount, useSendTransaction } from "thirdweb/react";
import { prepareContractCall } from "thirdweb";
import { usdcContract, protocolContract, PROTOCOL_ADDRESS, fetchOnChainBalances } from "@/lib/contracts";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import { HalftoneFlowBg } from "@/components/HalftoneFlowBg";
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
  const [txHash, setTxHash] = useState("");
  const [venues, setVenues] = useState<Venue[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pts, setPts] = useState<number>(0);
  const [usdc, setUsdc] = useState<number>(0);
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("All");
  const [selected, setSelected] = useState<Venue | null>(null);
  const [date, setDate] = useState("2026-12-20");
  const [nights, setNights] = useState(1);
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
    try {
      setMsg("Confirm booking on Base Sepolia...");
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
      const res = await sendTx(bookTx);
      setTxHash(res.transactionHash);
    } catch (err: unknown) {
      const m = err instanceof Error ? err.message : "Transaction rejected";
      setMsg(`On-chain booking failed: ${m}`);
      return;
    }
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
    setMsg(
      `Booked ${requestedDates.join(", ")} for ${cost} ${payAsset}. ${poolShare} FRACT added to Admin Pass Pool.`
    );
  }

  return (
    <AuthGate title="CONSUMER MARKETPLACE" subtitle="Sign in to continue.">
      <div className="relative min-h-screen bg-[#0A0A0C] text-[#F4F4F0]">
        <HalftoneFlowBg />
        <Navbar ptsOverride={account ? pts : undefined} />
        <main className="relative z-10 mx-auto max-w-7xl px-6 pb-16 pt-28">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-[#C98A4B]">
                Date-Locked Bookings · 1 FRACT or 1 USDC per Night
              </div>
              <h1 className="mt-2 text-4xl font-extrabold uppercase tracking-tight sm:text-6xl">
                REDEEM &amp; PULL UP
              </h1>
            </div>
            <div className="flex gap-3">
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

          {selected && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
              <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#C98A4B]/60 bg-[#16161B] shadow-2xl">
                <div className="grid md:grid-cols-2">
                  {/* Left: Photo, Details, Map, Locked Dates */}
                  <div className="border-b border-[#27272A] bg-[#0A0A0C] p-6 md:border-b-0 md:border-r">
                    <img
                      src={selected.img}
                      alt={selected.name}
                      className="h-44 w-full rounded-xl object-cover"
                    />
                    <div className="mt-4 font-mono text-xs text-[#C98A4B]">
                      {selected.city}, {selected.country} · {selected.category}
                    </div>
                    <h2 className="mt-1 text-2xl font-extrabold uppercase">{selected.name}</h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#EBD2B4]/90">{selected.perk}</p>

                    <div className="mt-4 overflow-hidden rounded-xl border border-[#27272A]">
                      <iframe
                        title={`${selected.name} location`}
                        className="h-36 w-full border-0 grayscale invert contrast-125"
                        loading="lazy"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${selected.lng - 0.08}%2C${selected.lat - 0.06}%2C${selected.lng + 0.08}%2C${selected.lat + 0.06}&layer=mapnik&marker=${selected.lat}%2C${selected.lng}`}
                      />
                    </div>

                    <div className="mt-4">
                      <div className="font-mono text-[11px] uppercase text-[#A1A1AA]">
                        LOCKED / UNAVAILABLE DATES ({lockedDates.length})
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {lockedDates.length === 0 ? (
                          <span className="font-mono text-xs text-[#A1A1AA]/70">All dates open</span>
                        ) : (
                          lockedDates.map((d) => (
                            <span
                              key={d}
                              className="rounded border border-red-500/40 bg-red-500/10 px-2 py-0.5 font-mono text-[11px] text-red-300"
                            >
                              {d}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Date Picker & 1 FRACT / 1 USDC Checkout */}
                  <div className="flex flex-col justify-between p-6">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs uppercase text-[#C98A4B]">
                          Reserve Dates · {selected.bookingCostUnit} FRACT / USDC per Night
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelected(null)}
                          className="font-mono text-xs text-[#A1A1AA] hover:text-white"
                        >
                          CLOSE &times;
                        </button>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-mono text-xs text-[#A1A1AA]">CHECK-IN DATE</label>
                          <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#A1A1AA]">NIGHTS</label>
                          <input
                            type="number"
                            min={1}
                            max={14}
                            value={nights}
                            onChange={(e) => setNights(Math.max(1, Math.min(14, Number(e.target.value) || 1)))}
                            className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                          />
                        </div>
                      </div>

                      <div className="mt-4">
                        <label className="block font-mono text-xs text-[#A1A1AA]">PAY WITH</label>
                        <div className="mt-1 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setPayAsset("FRACT")}
                            className={`rounded-lg border py-2.5 font-mono text-xs font-bold ${
                              payAsset === "FRACT"
                                ? "border-[#C98A4B] bg-[#C98A4B] text-[#0A0A0C]"
                                : "border-[#27272A] bg-[#0A0A0C] text-[#A1A1AA]"
                            }`}
                          >
                            FRACT ({selected.bookingCostUnit}/night)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPayAsset("USDC")}
                            className={`rounded-lg border py-2.5 font-mono text-xs font-bold ${
                              payAsset === "USDC"
                                ? "border-[#C98A4B] bg-[#C98A4B] text-[#0A0A0C]"
                                : "border-[#27272A] bg-[#0A0A0C] text-[#A1A1AA]"
                            }`}
                          >
                            USDC ({selected.bookingCostUnit}/night)
                          </button>
                        </div>
                      </div>

                      <div className="mt-5 space-y-2 rounded-xl border border-[#27272A] bg-[#0A0A0C] p-4 font-mono text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#A1A1AA]">DATES</span>
                          <span className="text-[#F4F4F0]">{buildDateRange(date, nights).join(", ")}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#A1A1AA]">TOTAL</span>
                          <span className="font-bold text-[#C98A4B]">
                            {selected.bookingCostUnit * nights} {payAsset}
                          </span>
                        </div>
                      </div>

                      {msg && (
                        <div className="mt-4 rounded-lg border border-[#C98A4B]/40 bg-[#C98A4B]/10 p-3 font-mono text-xs text-[#EBD2B4]">
                          <div>{msg}</div>
                          {txHash && (
                            <a
                              href={`https://sepolia.basescan.org/tx/${txHash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-block text-[#C98A4B] underline"
                            >
                              View on BaseScan &rarr;
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleBook}
                      className="mt-6 w-full rounded-xl bg-[#C98A4B] py-3 text-sm font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
                    >
                      Confirm Booking · {selected.bookingCostUnit * nights} {payAsset}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </AuthGate>
  );
}
