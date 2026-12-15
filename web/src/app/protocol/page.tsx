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
  PassListing,
  getVenues,
  saveVenues,
  getWalletPassMap,
  setWalletPassMap,
  getWalletPoints,
  setWalletPoints,
  getWalletUsdc,
  setWalletUsdc,
  getPassListings,
  savePassListings,
} from "@/lib/fraction-store";

const CATEGORIES = ["All", "Hotels", "Airbnbs", "Restaurants", "Experiences"] as const;
const PASS_UNIT_PRICE = 1; // 1 USDC = 1 Pass, or 1 FRACT = 1 Pass

export default function ProtocolPage() {
  const account = useActiveAccount();
  const { mutateAsync: sendTx, isPending: isTxPending } = useSendTransaction();
  const [txHash, setTxHash] = useState<string>("");
  const [venues, setVenues] = useState<Venue[]>([]);
  const [passMap, setPassMap] = useState<Record<string, number>>({});
  const [listings, setListings] = useState<PassListing[]>([]);
  const [pts, setPts] = useState<number>(0);
  const [usdc, setUsdc] = useState<number>(0);
  const [cat, setCat] = useState<string>("All");
  const [country, setCountry] = useState<string>("All");
  const [search, setSearch] = useState<string>("");
  const [selected, setSelected] = useState<Venue | null>(null);
  const [tradeMode, setTradeMode] = useState<"BUY" | "SELL">("BUY");
  const [qty, setQty] = useState<number>(1);
  const [askPrice, setAskPrice] = useState<string>("0.75");
  const [payMethod, setPayMethod] = useState<"USDC" | "FRACT">("USDC");
  const [showInfoTip, setShowInfoTip] = useState<boolean>(false);
  const [msg, setMsg] = useState<string>("");

  useEffect(() => {
    setVenues(getVenues());
    setListings(getPassListings());
  }, []);

  useEffect(() => {
    setPassMap(getWalletPassMap(account?.address));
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

  const totalPassesHeld = Object.values(passMap).reduce((a, b) => a + b, 0);
  const countries = ["All", ...Array.from(new Set(venues.map((v) => v.country)))];

  const filtered = venues.filter((v) => {
    if (v.status !== "Active") return false;
    if (cat !== "All" && v.category !== cat) return false;
    if (country !== "All" && v.country !== country) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        v.name.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q) ||
        v.country.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const venueListings = selected
    ? listings
        .filter((l) => l.venueId === selected.id && l.qtyRemaining > 0)
        .sort((a, b) => a.priceUsdc - b.priceUsdc)
    : [];

  async function handlePrimaryBuy() {
    if (!selected || !account) return;
    if (selected.backers + qty > selected.maxSupply) {
      setMsg(`Supply limit reached. Only ${selected.maxSupply - selected.backers} passes remaining.`);
      return;
    }
    const totalCost = PASS_UNIT_PRICE * qty;
    try {
      setMsg("Confirm transaction in your wallet...");
      if (payMethod === "USDC") {
        const approveTx = prepareContractCall({
          contract: usdcContract,
          method: "function approve(address spender, uint256 amount) returns (bool)",
          params: [PROTOCOL_ADDRESS, BigInt(totalCost) * BigInt(1_000_000)],
        });
        await sendTx(approveTx);
        const buyTx = prepareContractCall({
          contract: protocolContract,
          method: "function buyPassWithUSDC(uint256 venueId, uint256 qty)",
          params: [BigInt(selected.onChainId), BigInt(qty)],
        });
        const res = await sendTx(buyTx);
        setTxHash(res.transactionHash);
      } else {
        const buyTx = prepareContractCall({
          contract: protocolContract,
          method: "function buyPassWithFRACT(uint256 venueId, uint256 qty)",
          params: [BigInt(selected.onChainId), BigInt(qty)],
        });
        const res = await sendTx(buyTx);
        setTxHash(res.transactionHash);
      }
    } catch (err: unknown) {
      const m = err instanceof Error ? err.message : "Transaction rejected";
      setMsg(`On-chain tx failed: ${m}`);
      return;
    }
    if (payMethod === "USDC") {
      if (usdc < totalCost) {
        setMsg(`Insufficient USDC (${usdc} USDC available). Ask Admin to credit testnet USDC.`);
        return;
      }
      const nextUsdc = usdc - totalCost;
      setWalletUsdc(account.address, nextUsdc);
      setUsdc(nextUsdc);
    } else {
      if (pts < totalCost) {
        setMsg(`Insufficient FRACT (${pts} FRACT available).`);
        return;
      }
      const nextPts = pts - totalCost;
      setWalletPoints(account.address, nextPts);
      setPts(nextPts);
    }

    const held = passMap[selected.id] || 0;
    const nextMap = { ...passMap, [selected.id]: held + qty };
    setWalletPassMap(account.address, nextMap);
    setPassMap(nextMap);

    const updated = venues.map((v) =>
      v.id === selected.id ? { ...v, backers: v.backers + qty } : v
    );
    setVenues(updated);
    saveVenues(updated);
    setSelected({ ...selected, backers: selected.backers + qty });
    setMsg(`Purchased ${qty} Loyalty Pass${qty > 1 ? "es" : ""} for ${totalCost} ${payMethod}.`);
  }

  async function handleListForSale() {
    if (!selected || !account) return;
    const held = passMap[selected.id] || 0;
    const price = Number(askPrice);
    if (held < qty) {
      setMsg(`You only hold ${held} pass${held === 1 ? "" : "es"} for ${selected.name}.`);
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setMsg("Enter a valid ask price in USDC (e.g. 0.50).");
      return;
    }
    try {
      setMsg("Listing pass on Base Sepolia...");
      const listTx = prepareContractCall({
        contract: protocolContract,
        method: "function listPassForSale(uint256 venueId, uint256 qty, uint256 pricePerPassUsdc) returns (uint256)",
        params: [BigInt(selected.onChainId), BigInt(qty), BigInt(Math.round(price * 1_000_000))],
      });
      const res = await sendTx(listTx);
      setTxHash(res.transactionHash);
    } catch (err: unknown) {
      const m = err instanceof Error ? err.message : "Transaction rejected";
      setMsg(`On-chain listing failed: ${m}`);
      return;
    }

    const nextMap = { ...passMap, [selected.id]: held - qty };
    setWalletPassMap(account.address, nextMap);
    setPassMap(nextMap);

    const newListing: PassListing = {
      id: `lst-${Date.now()}`,
      venueId: selected.id,
      seller: account.address,
      qtyRemaining: qty,
      priceUsdc: price,
      createdAt: new Date().toISOString(),
    };
    const nextListings = [newListing, ...listings];
    setListings(nextListings);
    savePassListings(nextListings);
    setMsg(`Listed ${qty} pass${qty > 1 ? "es" : ""} for sale at ${price} USDC each.`);
  }

  async function handleBuySecondary(listing: PassListing) {
    if (!account || !selected) return;
    const fillQty = 1;
    const cost = listing.priceUsdc * fillQty;
    try {
      setMsg("Approving USDC & buying listed pass on Base Sepolia...");
      await sendTx(
        prepareContractCall({
          contract: usdcContract,
          method: "function approve(address spender, uint256 amount) returns (bool)",
          params: [PROTOCOL_ADDRESS, BigInt(Math.round(cost * 1_000_000))],
        })
      );
      const res = await sendTx(
        prepareContractCall({
          contract: protocolContract,
          method: "function buyListedPass(uint256 listingId, uint256 qty)",
          params: [BigInt(1), BigInt(fillQty)],
        })
      );
      setTxHash(res.transactionHash);
    } catch (err: unknown) {
      const m = err instanceof Error ? err.message : "Transaction rejected";
      setMsg(`On-chain secondary buy failed: ${m}`);
      return;
    }

    // Deduct buyer USDC & credit seller USDC
    const nextBuyerUsdc = usdc - cost;
    setWalletUsdc(account.address, nextBuyerUsdc);
    setUsdc(nextBuyerUsdc);
    setWalletUsdc(listing.seller, getWalletUsdc(listing.seller) + cost);

    // Credit buyer pass
    const held = passMap[selected.id] || 0;
    const nextMap = { ...passMap, [selected.id]: held + fillQty };
    setWalletPassMap(account.address, nextMap);
    setPassMap(nextMap);

    // Update listing
    const nextListings = listings
      .map((l) =>
        l.id === listing.id ? { ...l, qtyRemaining: l.qtyRemaining - fillQty } : l
      )
      .filter((l) => l.qtyRemaining > 0);
    setListings(nextListings);
    savePassListings(nextListings);
    setMsg(`Bought 1 listed pass at ${listing.priceUsdc} USDC!`);
  }

  return (
    <AuthGate title="LOYALTY PASSES" subtitle="Sign in to continue.">
      <div className="relative min-h-screen bg-[#0A0A0C] text-[#F4F4F0]">
        <HalftoneFlowBg />
        <Navbar ptsOverride={account ? pts : undefined} />
        <main className="relative z-10 mx-auto max-w-7xl px-6 pb-16 pt-28">
          <div className="mb-10 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#27272A] bg-[#16161B]/85 p-5 backdrop-blur-md">
              <div className="font-mono text-xs uppercase text-[#A1A1AA]">FRACT LOYALTY BALANCE</div>
              <div className="mt-1 text-3xl font-extrabold text-[#C98A4B]">
                {pts.toLocaleString()} FRACT
              </div>
            </div>
            <div className="rounded-xl border border-[#27272A] bg-[#16161B]/85 p-5 backdrop-blur-md">
              <div className="font-mono text-xs uppercase text-[#A1A1AA]">TESTNET USDC BALANCE</div>
              <div className="mt-1 text-3xl font-extrabold text-[#EBD2B4]">
                ${usdc.toLocaleString()} USDC
              </div>
            </div>
            <div className="rounded-xl border border-[#27272A] bg-[#16161B]/85 p-5 backdrop-blur-md">
              <div className="font-mono text-xs uppercase text-[#A1A1AA]">ACTIVE LOYALTY PASSES</div>
              <div className="mt-1 text-3xl font-extrabold text-[#F4F4F0]">{totalPassesHeld}</div>
            </div>
          </div>

          <div className="mb-8">
            <div className="font-mono text-xs uppercase tracking-widest text-[#C98A4B]">
              Buy &amp; Sell Loyalty Passes · 1 USDC or 1 FRACT
            </div>
            <h1 className="mt-2 text-4xl font-extrabold uppercase tracking-tight sm:text-6xl">
              BACK PLACES ACROSS THE GLOBE
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-[#EBD2B4]">
              Buy primary passes at 1 USDC / 1 FRACT or trade secondary listings below 1 USDC. Loyalty points are distributed dynamically from real bookings.
            </p>
          </div>

          <div className="mb-6 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search villa, hotel, restaurant, city..."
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

          <div className="mb-8 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`rounded-lg border px-3.5 py-1.5 font-mono text-xs uppercase transition ${
                  cat === c
                    ? "border-[#C98A4B] bg-[#C98A4B] font-bold text-[#0A0A0C]"
                    : "border-[#27272A] bg-[#16161B]/90 text-[#A1A1AA] hover:text-[#F4F4F0]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((v) => {
              const held = passMap[v.id] || 0;
              const full = v.backers >= v.maxSupply;
              const lowestAsk = listings
                .filter((l) => l.venueId === v.id && l.qtyRemaining > 0)
                .sort((a, b) => a.priceUsdc - b.priceUsdc)[0];
              return (
                <article
                  key={v.id}
                  className="overflow-hidden rounded-xl border border-[#27272A] bg-[#16161B]/85 backdrop-blur-md transition hover:border-[#C98A4B]"
                >
                  <img src={v.img} alt={v.name} className="h-48 w-full object-cover" />
                  <div className="p-5">
                    <div className="flex items-center justify-between font-mono text-xs text-[#C98A4B]">
                      <span>
                        {v.city} · {v.category}
                      </span>
                      <span className="text-[#A1A1AA]">
                        {v.backers} / {v.maxSupply}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-xl font-bold">{v.name}</h2>
                    <p className="mt-1.5 text-sm text-[#A1A1AA]">{v.perk}</p>
                    <div className="mt-4 flex items-center justify-between border-t border-[#27272A] pt-4">
                      <span className="font-mono text-xs text-[#EBD2B4]">
                        {lowestAsk
                          ? `LISTED: ${lowestAsk.priceUsdc} USDC`
                          : full
                          ? "SUPPLY FULL"
                          : held > 0
                          ? `${held} HELD`
                          : "1 USDC / 1 FRACT"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(v);
                          setTradeMode("BUY");
                          setQty(1);
                          setMsg("");
                        }}
                        className="rounded-lg bg-[#C98A4B] px-3.5 py-1.5 text-xs font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
                      >
                        {held > 0 ? "Buy / Sell" : "Buy Loyalty Pass"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {selected && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
              <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#C98A4B]/60 bg-[#16161B] shadow-2xl">
                <div className="grid md:grid-cols-2">
                  <div className="border-b border-[#27272A] bg-[#0A0A0C] p-6 md:border-b-0 md:border-r">
                    <img
                      src={selected.img}
                      alt={selected.name}
                      className="h-44 w-full rounded-xl object-cover"
                    />
                    <div className="mt-4 flex items-center justify-between font-mono text-xs text-[#C98A4B]">
                      <span>{selected.city}, {selected.country}</span>
                      <span>{selected.category}</span>
                    </div>
                    <h2 className="mt-1 text-2xl font-extrabold uppercase">{selected.name}</h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#EBD2B4]/90">{selected.perk}</p>

                    <div className="mt-4">
                      <div className="flex justify-between font-mono text-xs text-[#A1A1AA]">
                        <span>PASS SUPPLY</span>
                        <span className="text-[#F4F4F0]">
                          {selected.backers} / {selected.maxSupply}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#27272A]">
                        <div
                          className="h-full bg-[#C98A4B]"
                          style={{
                            width: `${Math.min(100, (selected.backers / Math.max(1, selected.maxSupply)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="relative mt-4 flex items-center justify-between rounded-lg border border-[#27272A] bg-[#16161B] px-3.5 py-2.5">
                      <span className="font-mono text-xs text-[#A1A1AA]">APPROX. MONTHLY POINTS</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#EBD2B4]">
                          ~{selected.estPtsPerMonth} FRACT / MO
                        </span>
                        <button
                          type="button"
                          aria-label="Estimated points info"
                          onMouseEnter={() => setShowInfoTip(true)}
                          onMouseLeave={() => setShowInfoTip(false)}
                          onClick={() => setShowInfoTip((s) => !s)}
                          className="flex h-4 w-4 items-center justify-center rounded-full border border-[#C98A4B] font-mono text-[10px] font-bold text-[#C98A4B]"
                        >
                          i
                        </button>
                      </div>
                      {showInfoTip && (
                        <div className="absolute right-0 top-11 z-20 w-64 rounded-lg border border-[#C98A4B] bg-[#0A0A0C] p-3 text-[11px] leading-relaxed text-[#EBD2B4] shadow-xl">
                          Approximate estimate only. Actual points depend on real bookings—the more people book through Fraction, the more points pass holders receive.
                        </div>
                      )}
                    </div>

                    <div className="mt-4 overflow-hidden rounded-xl border border-[#27272A]">
                      <iframe
                        title={`${selected.name} map`}
                        className="h-32 w-full border-0 grayscale invert contrast-125"
                        loading="lazy"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${selected.lng - 0.08}%2C${selected.lat - 0.06}%2C${selected.lng + 0.08}%2C${selected.lat + 0.06}&layer=mapnik&marker=${selected.lat}%2C${selected.lng}`}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col justify-between p-6">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs uppercase tracking-wider text-[#C98A4B]">
                          Buy &amp; Sell Loyalty Passes
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelected(null)}
                          className="font-mono text-xs text-[#A1A1AA] hover:text-white"
                        >
                          CLOSE &times;
                        </button>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-[#0A0A0C] p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTradeMode("BUY");
                            setMsg("");
                          }}
                          className={`rounded-md py-2 font-mono text-xs font-bold uppercase ${
                            tradeMode === "BUY" ? "bg-[#C98A4B] text-[#0A0A0C]" : "text-[#A1A1AA]"
                          }`}
                        >
                          Buy Passes
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTradeMode("SELL");
                            setMsg("");
                          }}
                          className={`rounded-md py-2 font-mono text-xs font-bold uppercase ${
                            tradeMode === "SELL" ? "bg-[#C98A4B] text-[#0A0A0C]" : "text-[#A1A1AA]"
                          }`}
                        >
                          List to Sell ({passMap[selected.id] || 0})
                        </button>
                      </div>

                      {tradeMode === "BUY" ? (
                        <>
                          <div className="mt-4 grid grid-cols-2 gap-3">
                            <div>
                              <label className="block font-mono text-xs text-[#A1A1AA]">QUANTITY</label>
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={qty}
                                onChange={(e) =>
                                  setQty(Math.max(1, Math.min(100, Number(e.target.value) || 1)))
                                }
                                className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                              />
                            </div>
                            <div>
                              <label className="block font-mono text-xs text-[#A1A1AA]">PAY WITH</label>
                              <div className="mt-1 grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPayMethod("USDC")}
                                  className={`rounded-lg border py-2 font-mono text-xs font-bold ${
                                    payMethod === "USDC"
                                      ? "border-[#C98A4B] bg-[#C98A4B] text-[#0A0A0C]"
                                      : "border-[#27272A] bg-[#0A0A0C] text-[#A1A1AA]"
                                  }`}
                                >
                                  USDC
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPayMethod("FRACT")}
                                  className={`rounded-lg border py-2 font-mono text-xs font-bold ${
                                    payMethod === "FRACT"
                                      ? "border-[#C98A4B] bg-[#C98A4B] text-[#0A0A0C]"
                                      : "border-[#27272A] bg-[#0A0A0C] text-[#A1A1AA]"
                                  }`}
                                >
                                  FRACT
                                </button>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={selected.backers >= selected.maxSupply}
                            onClick={handlePrimaryBuy}
                            className="mt-4 w-full rounded-xl bg-[#C98A4B] py-2.5 text-sm font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4] disabled:opacity-40"
                          >
                            {selected.backers >= selected.maxSupply
                              ? "Supply Full"
                              : `Buy ${qty} Primary Pass${qty > 1 ? "es" : ""} · ${qty} ${payMethod}`}
                          </button>

                          {/* Secondary Pass Listings (Lowest First — any price) */}
                          <div className="mt-5 border-t border-[#27272A] pt-4">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs uppercase text-[#A1A1AA]">
                                Member Listings ({venueListings.length})
                              </span>
                              {venueListings[0] && (
                                <button
                                  type="button"
                                  onClick={() => handleBuySecondary(venueListings[0])}
                                  className="rounded bg-[#EBD2B4] px-2.5 py-1 font-mono text-[11px] font-bold text-[#0A0A0C]"
                                >
                                  Buy Lowest ({venueListings[0].priceUsdc} USDC)
                                </button>
                              )}
                            </div>
                            {venueListings.length === 0 ? (
                              <div className="mt-2 font-mono text-xs text-[#A1A1AA]/70">
                                No member listings yet.
                              </div>
                            ) : (
                              <div className="mt-2 max-h-36 space-y-2 overflow-y-auto">
                                {venueListings.map((l) => (
                                  <div
                                    key={l.id}
                                    className="flex items-center justify-between rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 font-mono text-xs"
                                  >
                                    <div>
                                      <span className="text-[#EBD2B4]">{l.priceUsdc} USDC</span>
                                      <span className="ml-2 text-[#A1A1AA]">· {l.qtyRemaining} left</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleBuySecondary(l)}
                                      className="rounded bg-[#C98A4B] px-2.5 py-1 text-[11px] font-bold text-[#0A0A0C]"
                                    >
                                      Buy 1
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="mt-4 grid grid-cols-2 gap-3">
                            <div>
                              <label className="block font-mono text-xs text-[#A1A1AA]">QTY TO LIST</label>
                              <input
                                type="number"
                                min={1}
                                max={Math.max(1, passMap[selected.id] || 1)}
                                value={qty}
                                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                                className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                              />
                            </div>
                            <div>
                              <label className="block font-mono text-xs text-[#A1A1AA]">PRICE (USDC)</label>
                              <input
                                type="number"
                                step="0.05"
                                min="0.05"
                                value={askPrice}
                                onChange={(e) => setAskPrice(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                              />
                            </div>
                          </div>
                          <p className="mt-2 font-mono text-[11px] text-[#A1A1AA]">
                            List at any USDC price (below or above 1 USDC). Your pass stays listed until another member buys it.
                          </p>
                          <button
                            type="button"
                            onClick={handleListForSale}
                            className="mt-4 w-full rounded-xl bg-[#C98A4B] py-2.5 text-sm font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
                          >
                            List {qty} Pass{qty > 1 ? "es" : ""} at {askPrice} USDC
                          </button>
                        </>
                      )}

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
