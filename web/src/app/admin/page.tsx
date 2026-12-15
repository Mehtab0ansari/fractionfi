"use client";

import { FormEvent, useEffect, useState } from "react";
import { useActiveAccount, useSendTransaction } from "thirdweb/react";
import { prepareContractCall } from "thirdweb";
import { usdcContract, fractContract, protocolContract } from "@/lib/contracts";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import {
  Venue,
  Booking,
  Manufacturer,
  getVenues,
  saveVenues,
  getBookings,
  getManufacturers,
  saveManufacturers,
  getWalletPoints,
  setWalletPoints,
  getWalletUsdc,
  setWalletUsdc,
  getAllPassHolders,
} from "@/lib/fraction-store";

const ADMIN_PASSCODE = "FRACTION-ADMIN-2026";

export default function AdminPage() {
  const account = useActiveAccount();
  const { mutateAsync: sendTx } = useSendTransaction();
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [passInput, setPassInput] = useState("");
  const [authErr, setAuthErr] = useState("");

  const [venues, setVenues] = useState<Venue[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [mfgs, setMfgs] = useState<Manufacturer[]>([]);

  // Token Grant State
  const [targetWallet, setTargetWallet] = useState("");
  const [grantUsdc, setGrantUsdc] = useState("100");
  const [grantFract, setGrantFract] = useState("500");
  const [grantMsg, setGrantMsg] = useState("");

  // Add New Venue / Experience / Real Estate Form
  const [vName, setVName] = useState("");
  const [vCat, setVCat] = useState<Venue["category"]>("Hotels");
  const [vCountry, setVCountry] = useState("");
  const [vCity, setVCity] = useState("");
  const [vPerk, setVPerk] = useState("");
  const [vImg, setVImg] = useState(
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80"
  );
  const [vSupply, setVSupply] = useState("500");
  const [vCostPts, setVCostPts] = useState("1");
  const [vEstMo, setVEstMo] = useState("20");
  const [vDistPct, setVDistPct] = useState("20");
  const [venueMsg, setVenueMsg] = useState("");

  useEffect(() => {
    setVenues(getVenues());
    setBookings(getBookings());
    setMfgs(getManufacturers());
    if (typeof window !== "undefined" && sessionStorage.getItem("fraction_admin_ok") === "1") {
      setAdminUnlocked(true);
    }
  }, []);

  useEffect(() => {
    if (account?.address && !targetWallet) {
      setTargetWallet(account.address);
    }
  }, [account?.address, targetWallet]);

  function handleAdminUnlock(e: FormEvent) {
    e.preventDefault();
    if (passInput.trim() === ADMIN_PASSCODE) {
      sessionStorage.setItem("fraction_admin_ok", "1");
      setAdminUnlocked(true);
      setAuthErr("");
    } else {
      setAuthErr("Invalid admin security key.");
    }
  }

  async function handleGrantTokens(e: FormEvent) {
    e.preventDefault();
    const addr = targetWallet.trim();
    if (!addr.startsWith("0x") || addr.length < 10) {
      setGrantMsg("Enter a valid 0x wallet address.");
      return;
    }
    const addU = Math.max(0, Number(grantUsdc) || 0);
    const addF = Math.max(0, Number(grantFract) || 0);
    try {
      setGrantMsg("Sending on-chain faucet/mint transactions...");
      if (addU > 0) {
        await sendTx(
          prepareContractCall({
            contract: usdcContract,
            method: "function faucet(address to, uint256 amount)",
            params: [addr, BigInt(Math.round(addU * 1_000_000))],
          })
        );
      }
      if (addF > 0) {
        await sendTx(
          prepareContractCall({
            contract: fractContract,
            method: "function mint(address to, uint256 amount)",
            params: [addr, BigInt(Math.round(addF)) * BigInt("1000000000000000000")],
          })
        );
      }
    } catch (err: unknown) {
      const m = err instanceof Error ? err.message : "Transaction rejected";
      setGrantMsg(`On-chain grant failed: ${m}`);
      return;
    }
    setWalletUsdc(addr, getWalletUsdc(addr) + addU);
    setWalletPoints(addr, getWalletPoints(addr) + addF);
    setGrantMsg(`Credited +${addU} USDC and +${addF} FRACT on-chain to ${addr.slice(0, 6)}...${addr.slice(-4)}.`);
  }

  function handleCreateVenue(e: FormEvent) {
    e.preventDefault();
    const newVenue: Venue = {
      id: `${vName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
      onChainId: venues.length + 1,
      name: vName,
      category: vCat,
      country: vCountry,
      city: vCity,
      perk: vPerk,
      bookingCostUnit: Math.max(0.1, Number(vCostPts) || 1),
      distributionBps: Math.max(0, Math.min(10000, Math.round((Number(vDistPct) || 20) * 100))),
      maxSupply: Math.max(1, Number(vSupply) || 500),
      estPtsPerMonth: Math.max(1, Number(vEstMo) || 15),
      lat: 15.5,
      lng: 73.8,
      status: "Active",
      backers: 0,
      pendingPoolFract: 0,
      img: vImg,
    };
    const next = [newVenue, ...venues];
    setVenues(next);
    saveVenues(next);
    setVName("");
    setVCountry("");
    setVCity("");
    setVPerk("");
    setVenueMsg(`Launched "${newVenue.name}" with ${newVenue.maxSupply} Loyalty Passes!`);
  }

  async function handleDistributePool(venue: Venue) {
    if (venue.pendingPoolFract <= 0) return;
    try {
      setVenueMsg("Distributing pool on Base Sepolia...");
      await sendTx(
        prepareContractCall({
          contract: protocolContract,
          method: "function distributePool(uint256 venueId)",
          params: [BigInt(venue.onChainId)],
        })
      );
    } catch (err: unknown) {
      const m = err instanceof Error ? err.message : "Transaction rejected";
      setVenueMsg(`On-chain distribute failed: ${m}`);
      return;
    }
    const holders = getAllPassHolders(venue.id);
    const totalPasses = holders.reduce((s, h) => s + h.count, 0);
    if (totalPasses <= 0) {
      setVenueMsg(`No active Loyalty Pass holders for ${venue.name} yet.`);
      return;
    }
    holders.forEach((h) => {
      const share = Number(((venue.pendingPoolFract * h.count) / totalPasses).toFixed(4));
      if (share > 0) {
        setWalletPoints(h.address, getWalletPoints(h.address) + share);
      }
    });
    const next = venues.map((v) =>
      v.id === venue.id ? { ...v, pendingPoolFract: 0 } : v
    );
    setVenues(next);
    saveVenues(next);
    setVenueMsg(
      `Distributed ${venue.pendingPoolFract} FRACT pro-rata to ${holders.length} Loyalty Pass holder(s) of ${venue.name}.`
    );
  }

  function updateBookingPrice(id: string, price: number) {
    const clean = Math.max(0.1, Number(price.toFixed(2)) || 1);
    const next = venues.map((v) => (v.id === id ? { ...v, bookingCostUnit: clean } : v));
    setVenues(next);
    saveVenues(next);
  }

  function updateBps(id: string, pct: number) {
    const bps = Math.max(0, Math.min(10000, Math.round(pct * 100)));
    const next = venues.map((v) => (v.id === id ? { ...v, distributionBps: bps } : v));
    setVenues(next);
    saveVenues(next);
  }

  function toggleVenue(id: string) {
    const next = venues.map((v) =>
      v.id === id
        ? { ...v, status: (v.status === "Active" ? "Review" : "Active") as Venue["status"] }
        : v
    );
    setVenues(next);
    saveVenues(next);
  }

  function toggleMfg(id: string) {
    const next = mfgs.map((m) =>
      m.id === id
        ? { ...m, status: (m.status === "Approved" ? "Pending" : "Approved") as Manufacturer["status"] }
        : m
    );
    setMfgs(next);
    saveManufacturers(next);
  }

  return (
    <AuthGate title="CTO & PROTOCOL ADMIN" subtitle="Sign in to continue.">
      <div className="min-h-screen bg-[#0A0A0C] text-[#F4F4F0]">
        <Navbar />
        <main className="mx-auto max-w-7xl px-6 pb-16 pt-28">
          {!adminUnlocked ? (
            <div className="mx-auto max-w-md rounded-2xl border border-[#C98A4B]/50 bg-[#16161B] p-8">
              <div className="font-mono text-xs uppercase tracking-widest text-[#C98A4B]">
                Role Security · Wallet Verified
              </div>
              <h1 className="mt-2 text-3xl font-extrabold uppercase">ADMIN AUTHORIZATION</h1>
              <p className="mt-2 text-xs text-[#A1A1AA]">
                Connected: {account?.address}
              </p>
              <form onSubmit={handleAdminUnlock} className="mt-6 space-y-4">
                <div>
                  <label className="block font-mono text-xs text-[#A1A1AA]">ADMIN SECURITY KEY</label>
                  <input
                    type="password"
                    required
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    placeholder="Enter admin key (FRACTION-ADMIN-2026)"
                    className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-[#F4F4F0] outline-none focus:border-[#C98A4B]"
                  />
                </div>
                {authErr && <div className="font-mono text-xs text-red-400">{authErr}</div>}
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#C98A4B] py-2.5 text-sm font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
                >
                  Unlock Admin Console
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="font-mono text-xs uppercase tracking-widest text-[#C98A4B]">
                    CTO &amp; Protocol Operations · Verified
                  </div>
                  <h1 className="mt-2 text-4xl font-extrabold uppercase sm:text-5xl">
                    PROTOCOL &amp; DISTRIBUTION ADMIN
                  </h1>
                </div>
                <div className="font-mono text-xs text-[#A1A1AA]">
                  Admin: {account?.address}
                </div>
              </div>

              <div className="mb-10 grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#27272A] bg-[#16161B] p-5">
                  <div className="font-mono text-xs text-[#A1A1AA]">ACTIVE VENUES</div>
                  <div className="mt-1 text-3xl font-extrabold text-[#C98A4B]">
                    {venues.filter((v) => v.status === "Active").length}
                  </div>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#16161B] p-5">
                  <div className="font-mono text-xs text-[#A1A1AA]">TOTAL BOOKINGS</div>
                  <div className="mt-1 text-3xl font-extrabold text-[#F4F4F0]">{bookings.length}</div>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#16161B] p-5">
                  <div className="font-mono text-xs text-[#A1A1AA]">PASS POOL DISTRIBUTED</div>
                  <div className="mt-1 text-3xl font-extrabold text-[#2563EB]">
                    {bookings.reduce((s, b) => s + b.poolShare, 0).toLocaleString()} FRACT
                  </div>
                </div>
              </div>

              {/* Treasury Faucet + Launch New Property / Experience */}
              <div className="mb-12 grid gap-8 lg:grid-cols-2">
                <form
                  onSubmit={handleGrantTokens}
                  className="rounded-xl border border-[#27272A] bg-[#16161B] p-6 space-y-4"
                >
                  <div className="font-mono text-xs uppercase tracking-wider text-[#C98A4B]">
                    Testnet Treasury · Grant USDC &amp; FRACT
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="font-mono text-xs text-[#A1A1AA]">RECIPIENT WALLET</label>
                      <button
                        type="button"
                        onClick={() => account?.address && setTargetWallet(account.address)}
                        className="font-mono text-[11px] text-[#C98A4B] hover:underline"
                      >
                        Use My Wallet
                      </button>
                    </div>
                    <input
                      required
                      value={targetWallet}
                      onChange={(e) => setTargetWallet(e.target.value)}
                      placeholder="0x..."
                      className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 font-mono text-xs text-[#F4F4F0]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-mono text-xs text-[#A1A1AA]">USDC AMOUNT</label>
                      <input
                        type="number"
                        min={0}
                        value={grantUsdc}
                        onChange={(e) => setGrantUsdc(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-[#A1A1AA]">FRACT AMOUNT</label>
                      <input
                        type="number"
                        min={0}
                        value={grantFract}
                        onChange={(e) => setGrantFract(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#C98A4B] py-2.5 text-xs font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
                  >
                    Credit USDC &amp; FRACT
                  </button>
                  {grantMsg && <div className="font-mono text-xs text-[#EBD2B4]">{grantMsg}</div>}
                </form>

                <form
                  onSubmit={handleCreateVenue}
                  className="rounded-xl border border-[#27272A] bg-[#16161B] p-6 space-y-3"
                >
                  <div className="font-mono text-xs uppercase tracking-wider text-[#C98A4B]">
                    Launch New Property / Experience / Business
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      required
                      value={vName}
                      onChange={(e) => setVName(e.target.value)}
                      placeholder="Property / Venue Name"
                      className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                    />
                    <select
                      value={vCat}
                      onChange={(e) => setVCat(e.target.value as Venue["category"])}
                      className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                    >
                      <option value="Hotels">Hotels</option>
                      <option value="Airbnbs">Airbnbs</option>
                      <option value="Restaurants">Restaurants</option>
                      <option value="Experiences">Experiences</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      required
                      value={vCity}
                      onChange={(e) => setVCity(e.target.value)}
                      placeholder="City (e.g. Uluwatu)"
                      className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                    />
                    <input
                      required
                      value={vCountry}
                      onChange={(e) => setVCountry(e.target.value)}
                      placeholder="Country (e.g. Indonesia)"
                      className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                    />
                  </div>
                  <input
                    required
                    value={vPerk}
                    onChange={(e) => setVPerk(e.target.value)}
                    placeholder="Member Perks & Description"
                    className="w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={vImg}
                    onChange={(e) => setVImg(e.target.value)}
                    placeholder="Cover Image URL"
                    className="w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-4 gap-2">
                    <input
                      type="number"
                      min={1}
                      value={vSupply}
                      onChange={(e) => setVSupply(e.target.value)}
                      placeholder="Max Supply"
                      title="Max Pass Supply"
                      className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={10}
                      value={vCostPts}
                      onChange={(e) => setVCostPts(e.target.value)}
                      placeholder="Book FRACT"
                      title="Booking Cost (FRACT)"
                      className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      value={vEstMo}
                      onChange={(e) => setVEstMo(e.target.value)}
                      placeholder="Est/Mo"
                      title="Approx. Points/Mo"
                      className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={vDistPct}
                      onChange={(e) => setVDistPct(e.target.value)}
                      placeholder="Pool %"
                      title="Pool Distribution %"
                      className="rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg border border-[#C98A4B] py-2.5 text-xs font-bold uppercase text-[#C98A4B] hover:bg-[#C98A4B] hover:text-[#0A0A0C]"
                  >
                    Launch Venue &amp; Loyalty Passes
                  </button>
                  {venueMsg && <div className="font-mono text-xs text-[#EBD2B4]">{venueMsg}</div>}
                </form>
              </div>

              <section className="mb-12">
                <h2 className="text-2xl font-extrabold uppercase">
                  VENUE APPROVALS, SUPPLY &amp; LOYALTY DISTRIBUTION %
                </h2>
                <div className="mt-4 overflow-x-auto rounded-xl border border-[#27272A] bg-[#16161B]">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#27272A] font-mono text-xs text-[#A1A1AA]">
                      <tr>
                        <th className="p-3.5">Venue</th>
                        <th className="p-3.5">Passes</th>
                        <th className="p-3.5">Nightly Price</th>
                        <th className="p-3.5">Pending Pool</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5">Pool % per Booking</th>
                        <th className="p-3.5">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {venues.map((v) => (
                        <tr key={v.id} className="border-b border-[#27272A]/60">
                          <td className="p-3.5 font-semibold">{v.name}</td>
                          <td className="p-3.5 font-mono text-xs text-[#A1A1AA]">
                            {v.backers} / {v.maxSupply}
                          </td>
                          <td className="p-3.5">
                            <input
                              type="number"
                              step="0.5"
                              min={0.1}
                              value={v.bookingCostUnit}
                              onChange={(e) => updateBookingPrice(v.id, Number(e.target.value) || 1)}
                              className="w-20 rounded border border-[#27272A] bg-[#0A0A0C] px-2 py-1 font-mono text-xs text-[#EBD2B4]"
                            />{" "}
                            <span className="font-mono text-[10px] text-[#A1A1AA]">USDC/FRACT</span>
                          </td>
                          <td className="p-3.5 font-mono text-xs text-[#C98A4B]">
                            {v.pendingPoolFract} FRACT
                          </td>
                          <td className="p-3.5 font-mono text-xs text-[#EBD2B4]">{v.status}</td>
                          <td className="p-3.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={Math.round(v.distributionBps / 100)}
                              onChange={(e) => updateBps(v.id, Number(e.target.value) || 0)}
                              className="w-20 rounded border border-[#27272A] bg-[#0A0A0C] px-2 py-1 font-mono text-xs text-[#C98A4B]"
                            />{" "}
                            <span className="font-mono text-xs text-[#A1A1AA]">%</span>
                          </td>
                          <td className="flex gap-2 p-3.5">
                            <button
                              type="button"
                              disabled={v.pendingPoolFract <= 0}
                              onClick={() => handleDistributePool(v)}
                              className="rounded bg-[#C98A4B] px-3 py-1 font-mono text-xs font-bold text-[#0A0A0C] disabled:opacity-35"
                            >
                              Distribute
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleVenue(v.id)}
                              className="rounded border border-[#27272A] px-3 py-1 font-mono text-xs hover:border-[#C98A4B]"
                            >
                              {v.status === "Active" ? "Set Review" : "Approve"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section>
                <h2 className="text-2xl font-extrabold uppercase">CRYPTIC MASK DAO · MANUFACTURERS</h2>
                <div className="mt-4 overflow-x-auto rounded-xl border border-[#27272A] bg-[#16161B]">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#27272A] font-mono text-xs text-[#A1A1AA]">
                      <tr>
                        <th className="p-3.5">Factory</th>
                        <th className="p-3.5">Votes</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mfgs.map((m) => (
                        <tr key={m.id} className="border-b border-[#27272A]/60">
                          <td className="p-3.5 font-semibold">{m.name}</td>
                          <td className="p-3.5 font-mono text-xs text-[#EBD2B4]">{m.votes}</td>
                          <td className="p-3.5 font-mono text-xs">{m.status}</td>
                          <td className="p-3.5">
                            <button
                              type="button"
                              onClick={() => toggleMfg(m.id)}
                              className="rounded border border-[#27272A] px-3 py-1 font-mono text-xs hover:border-[#C98A4B]"
                            >
                              {m.status === "Approved" ? "Pause" : "Approve DAO"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </AuthGate>
  );
}
