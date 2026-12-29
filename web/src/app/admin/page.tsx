"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { useActiveAccount, useSendTransaction } from "thirdweb/react";
import { prepareContractCall } from "thirdweb";
import { usdcContract, fractContract, protocolContract } from "@/lib/contracts";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import {
  Venue,
  Booking,
  getVenues,
  saveVenues,
  getBookings,
  getWalletPoints,
  setWalletPoints,
  getWalletUsdc,
  setWalletUsdc,
  getAllPassHolders,
} from "@/lib/fraction-store";

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function AdminPage() {
  const account = useActiveAccount();
  const { mutateAsync: sendTx } = useSendTransaction();
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [passInput, setPassInput] = useState("");
  const [authErr, setAuthErr] = useState("");

  const [venues, setVenues] = useState<Venue[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null);
  const [editMsg, setEditMsg] = useState("");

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
  const [vAddress, setVAddress] = useState("");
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
    if (typeof window !== "undefined" && sessionStorage.getItem("fraction_admin_ok") === "1") {
      setAdminUnlocked(true);
    }
  }, []);

  useEffect(() => {
    if (account?.address && !targetWallet) {
      setTargetWallet(account.address);
    }
  }, [account?.address, targetWallet]);

  async function handleAdminUnlock(e: FormEvent) {
    e.preventDefault();
    const key = passInput.trim();
    if (!key) {
      setAuthErr("Enter admin key.");
      return;
    }
    try {
      const res = await fetch("/api/admin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        sessionStorage.setItem("fraction_admin_ok", "1");
        setAdminUnlocked(true);
        setPassInput("");
        setAuthErr("");
      } else {
        setAuthErr(data.error || "Invalid admin security key.");
      }
    } catch {
      setAuthErr("Unable to verify admin key. Try again.");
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
      address: vAddress.trim() || undefined,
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
    setVAddress("");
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

  async function handleSaveEditedVenue(e: FormEvent) {
    e.preventDefault();
    if (!editingVenue) return;
    const next = venues.map((v) => (v.id === editingVenue.id ? editingVenue : v));
    setVenues(next);
    saveVenues(next);
    try {
      setEditMsg("Syncing supply & pool % on Base Sepolia...");
      await sendTx(
        prepareContractCall({
          contract: protocolContract,
          method:
            "function setVenue(uint256 venueId, bool active, uint256 maxSupply, uint16 distributionBps)",
          params: [
            BigInt(editingVenue.onChainId),
            editingVenue.status === "Active",
            BigInt(Math.max(1, editingVenue.maxSupply)),
            editingVenue.distributionBps,
          ],
        })
      );
      setEditMsg("Venue updated locally and on-chain.");
      setTimeout(() => {
        setEditingVenue(null);
        setEditMsg("");
      }, 900);
    } catch {
      setEditMsg("Saved locally. Connect admin wallet to sync on-chain.");
    }
  }

  return (
    <AuthGate title="PROTOCOL ADMIN" subtitle="Sign in to continue.">
      <div className="min-h-[100dvh] bg-[#0A0A0C] text-[#F4F4F0]">
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-[calc(5.75rem+env(safe-area-inset-top))] sm:px-6 sm:pt-28">
          {!adminUnlocked ? (
            <div className="mx-auto max-w-md rounded-2xl border border-[#C98A4B]/50 bg-[#16161B] p-6 sm:p-8">
              <div className="font-mono text-xs uppercase tracking-widest text-[#C98A4B]">
                Role Security · Wallet Verified
              </div>
              <h1 className="mt-2 text-2xl font-extrabold uppercase sm:text-3xl">ADMIN AUTHORIZATION</h1>
              <p className="mt-2 break-all font-mono text-xs text-[#A1A1AA]">
                Connected: {account?.address}
              </p>
              <form onSubmit={handleAdminUnlock} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="admin-key-input" className="block font-mono text-xs text-[#A1A1AA]">ADMIN SECURITY KEY</label>
                  <input
                    id="admin-key-input"
                    type="password"
                    required
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    placeholder="Enter admin key…"
                    autoComplete="off"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3.5 py-2.5 text-base text-[#F4F4F0] focus:border-[#C98A4B] sm:text-sm"
                  />
                </div>
                {authErr && <div className="font-mono text-xs text-red-400">{authErr}</div>}
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-[#C98A4B] py-2.5 text-sm font-bold uppercase text-[#0A0A0C] transition-[background-color,transform] duration-150 ease-out active:scale-[0.96] hover:bg-[#EBD2B4]"
                >
                  Unlock Admin Console
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-mono text-xs uppercase tracking-widest text-[#C98A4B]">
                    Protocol Operations · Verified
                  </div>
                  <h1 className="mt-2 text-2xl font-extrabold uppercase [text-wrap:balance] sm:text-4xl lg:text-5xl">
                    PROTOCOL &amp; DISTRIBUTION ADMIN
                  </h1>
                </div>
                <div className="min-w-0 max-w-full break-all font-mono text-xs text-[#A1A1AA]">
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
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      required
                      aria-label="Property or Venue Name"
                      value={vName}
                      onChange={(e) => setVName(e.target.value)}
                      placeholder="Property / Venue Name"
                      className="min-h-[44px] rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-base sm:text-sm"
                    />
                    <select
                      aria-label="Category"
                      value={vCat}
                      onChange={(e) => setVCat(e.target.value as Venue["category"])}
                      className="min-h-[44px] rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-base sm:text-sm"
                    >
                      <option value="Hotels">Hotels</option>
                      <option value="Airbnbs">Airbnbs</option>
                      <option value="Restaurants">Restaurants</option>
                      <option value="Experiences">Experiences</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      required
                      aria-label="City"
                      value={vCity}
                      onChange={(e) => setVCity(e.target.value)}
                      placeholder="City (e.g. Uluwatu)"
                      className="min-h-[44px] rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-base sm:text-sm"
                    />
                    <input
                      required
                      aria-label="Country"
                      value={vCountry}
                      onChange={(e) => setVCountry(e.target.value)}
                      placeholder="Country (e.g. Indonesia)"
                      className="min-h-[44px] rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                  <input
                    value={vAddress}
                    onChange={(e) => setVAddress(e.target.value)}
                    placeholder="Specific Location / Street Address (shown on booking page)"
                    className="w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={vPerk}
                    onChange={(e) => setVPerk(e.target.value)}
                    placeholder="Member Perks & Description"
                    className="w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                  />
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      required
                      value={vImg}
                      onChange={(e) => setVImg(e.target.value)}
                      placeholder="Cover Image URL"
                      className="flex-1 rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
                    />
                    <label className="cursor-pointer whitespace-nowrap rounded-lg border border-[#C98A4B]/60 bg-[#0A0A0C] px-3.5 py-2 text-center font-mono text-xs font-bold uppercase text-[#EBD2B4] transition hover:bg-[#C98A4B] hover:text-[#0A0A0C]">
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const dataUrl = await resizeImageToDataUrl(file);
                            setVImg(dataUrl);
                            setVenueMsg(`Uploaded "${file.name}".`);
                          } catch {
                            setVenueMsg("Could not process image file.");
                          }
                        }}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <label className="block font-mono text-[10px] uppercase text-[#A1A1AA]">
                      Max Supply
                      <input
                        type="number"
                        min={1}
                        value={vSupply}
                        onChange={(e) => setVSupply(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-2 text-base tabular-nums text-[#F4F4F0] sm:text-xs"
                      />
                    </label>
                    <label className="block font-mono text-[10px] uppercase text-[#A1A1AA]">
                      Book Price
                      <input
                        type="number"
                        min={1}
                        value={vCostPts}
                        onChange={(e) => setVCostPts(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-2 text-base tabular-nums text-[#F4F4F0] sm:text-xs"
                      />
                    </label>
                    <label className="block font-mono text-[10px] uppercase text-[#A1A1AA]">
                      Est / Mo
                      <input
                        type="number"
                        min={1}
                        value={vEstMo}
                        onChange={(e) => setVEstMo(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-2 text-base tabular-nums text-[#F4F4F0] sm:text-xs"
                      />
                    </label>
                    <label className="block font-mono text-[10px] uppercase text-[#A1A1AA]">
                      Pool %
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={vDistPct}
                        onChange={(e) => setVDistPct(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-2.5 py-2 text-base tabular-nums text-[#F4F4F0] sm:text-xs"
                      />
                    </label>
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
                <div className="mt-4 overflow-x-auto overscroll-contain rounded-xl border border-[#27272A] bg-[#16161B]">
                  <table className="w-full min-w-[780px] text-left text-sm">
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
                          <td className="flex flex-wrap gap-2 p-3.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVenue({ ...v });
                                setEditMsg("");
                              }}
                              className="rounded border border-[#C98A4B]/60 px-3 py-1 font-mono text-xs text-[#EBD2B4] hover:bg-[#C98A4B] hover:text-[#0A0A0C]"
                            >
                              Edit
                            </button>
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

              {editingVenue && (
                <div
                  role="dialog"
                  aria-modal="true"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setEditingVenue(null);
                  }}
                  className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 px-4 pb-4 pt-20 backdrop-blur-sm"
                >
                  <form
                    onSubmit={handleSaveEditedVenue}
                    onClick={(e) => e.stopPropagation()}
                    className="max-h-[calc(100dvh-6.5rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-[#C98A4B]/60 bg-[#16161B] p-5 shadow-2xl sm:p-6"
                  >
                    <div className="flex items-center justify-between border-b border-[#27272A] pb-3">
                      <h3 className="text-xl font-extrabold uppercase">Edit Venue</h3>
                      <button
                        type="button"
                        aria-label="Close modal"
                        onClick={() => setEditingVenue(null)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#27272A] text-lg text-[#F4F4F0] hover:border-[#C98A4B]"
                      >
                        &times;
                      </button>
                    </div>

                    <div className="mt-4 overflow-hidden rounded-xl border border-[#27272A]">
                      <img
                        src={editingVenue.img}
                        alt={editingVenue.name}
                        loading="lazy"
                        decoding="async"
                        className="h-40 w-full object-cover"
                      />
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">NAME</label>
                        <input
                          required
                          value={editingVenue.name}
                          onChange={(e) =>
                            setEditingVenue({ ...editingVenue, name: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">CATEGORY</label>
                        <select
                          value={editingVenue.category}
                          onChange={(e) =>
                            setEditingVenue({
                              ...editingVenue,
                              category: e.target.value as Venue["category"],
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        >
                          <option value="Hotels">Hotels</option>
                          <option value="Airbnbs">Airbnbs</option>
                          <option value="Restaurants">Restaurants</option>
                          <option value="Experiences">Experiences</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">CITY</label>
                        <input
                          required
                          value={editingVenue.city}
                          onChange={(e) =>
                            setEditingVenue({ ...editingVenue, city: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">COUNTRY</label>
                        <input
                          required
                          value={editingVenue.country}
                          onChange={(e) =>
                            setEditingVenue({ ...editingVenue, country: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">
                          SPECIFIC LOCATION / ADDRESS
                        </label>
                        <input
                          value={editingVenue.address || ""}
                          onChange={(e) =>
                            setEditingVenue({ ...editingVenue, address: e.target.value })
                          }
                          placeholder="e.g. 142 Cliffside Lane, Uluwatu, Bali 80361"
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">
                          COVER IMAGE (URL OR UPLOAD)
                        </label>
                        <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
                          <input
                            required
                            value={editingVenue.img}
                            onChange={(e) =>
                              setEditingVenue({ ...editingVenue, img: e.target.value })
                            }
                            className="flex-1 rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 font-mono text-xs text-[#F4F4F0]"
                          />
                          <label className="cursor-pointer whitespace-nowrap rounded-lg border border-[#C98A4B]/60 bg-[#0A0A0C] px-3.5 py-2 text-center font-mono text-xs font-bold uppercase text-[#EBD2B4] transition hover:bg-[#C98A4B] hover:text-[#0A0A0C]">
                            Upload Photo
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                  const dataUrl = await resizeImageToDataUrl(file);
                                  setEditingVenue({ ...editingVenue, img: dataUrl });
                                  setEditMsg(`Uploaded "${file.name}".`);
                                } catch {
                                  setEditMsg("Could not process image file.");
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">PERK / DESCRIPTION</label>
                        <textarea
                          rows={2}
                          required
                          value={editingVenue.perk}
                          onChange={(e) =>
                            setEditingVenue({ ...editingVenue, perk: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">MAX SUPPLY</label>
                        <input
                          type="number"
                          min={1}
                          value={editingVenue.maxSupply}
                          onChange={(e) =>
                            setEditingVenue({
                              ...editingVenue,
                              maxSupply: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">NIGHTLY PRICE (USDC/FRACT)</label>
                        <input
                          type="number"
                          step="0.5"
                          min={0.5}
                          value={editingVenue.bookingCostUnit}
                          onChange={(e) =>
                            setEditingVenue({
                              ...editingVenue,
                              bookingCostUnit: Math.max(0.5, Number(e.target.value) || 1),
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">POOL % PER BOOKING</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={Math.round(editingVenue.distributionBps / 100)}
                          onChange={(e) =>
                            setEditingVenue({
                              ...editingVenue,
                              distributionBps: Math.max(0, Math.min(100, Number(e.target.value) || 0)) * 100,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] text-[#A1A1AA]">STATUS</label>
                        <select
                          value={editingVenue.status}
                          onChange={(e) =>
                            setEditingVenue({
                              ...editingVenue,
                              status: e.target.value as Venue["status"],
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm text-[#F4F4F0]"
                        >
                          <option value="Active">Active</option>
                          <option value="Review">Review</option>
                        </select>
                      </div>
                    </div>

                    {editMsg && (
                      <div className="mt-3 font-mono text-xs text-[#EBD2B4]">{editMsg}</div>
                    )}

                    <div className="mt-5 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingVenue(null)}
                        className="rounded-lg border border-[#27272A] px-4 py-2 text-xs font-semibold text-[#A1A1AA] hover:text-[#F4F4F0]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded-lg bg-[#C98A4B] px-5 py-2 text-xs font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
                      >
                        Save &amp; Sync On-Chain
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </AuthGate>
  );
}
