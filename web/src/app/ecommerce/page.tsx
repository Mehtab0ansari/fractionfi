"use client";

import { FormEvent, useEffect, useState } from "react";
import { useActiveAccount } from "thirdweb/react";
import { Navbar } from "@/components/Navbar";
import {
  Manufacturer,
  getManufacturers,
  saveManufacturers,
  getWalletPoints,
  setWalletPoints,
} from "@/lib/fraction-store";

export default function EcommercePage() {
  const account = useActiveAccount();
  const [pts, setPts] = useState(0);
  const [backPts, setBackPts] = useState(500);
  const [maskMsg, setMaskMsg] = useState("");
  const [mfgs, setMfgs] = useState<Manufacturer[]>([]);
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [spec, setSpec] = useState("");
  const [moq, setMoq] = useState("");
  const [mfgMsg, setMfgMsg] = useState("");

  useEffect(() => {
    setMfgs(getManufacturers());
  }, []);

  useEffect(() => {
    setPts(getWalletPoints(account?.address));
  }, [account?.address]);

  function handleBackMask() {
    if (!account) {
      setMaskMsg("Sign In with Thirdweb first to back Cryptic Mask.");
      return;
    }
    if (pts < backPts) {
      setMaskMsg(`Insufficient FRACT balance (${pts} available).`);
      return;
    }
    const next = pts - backPts;
    setWalletPoints(account.address, next);
    setPts(next);
    setMaskMsg(`Backed Cryptic Mask with ${backPts} FRACT. DAO voting unlocked.`);
  }

  function handleVote(id: string) {
    if (!account) {
      setMfgMsg("Sign In with Thirdweb to cast a DAO vote.");
      return;
    }
    const updated = mfgs.map((m) => (m.id === id ? { ...m, votes: m.votes + 1 } : m));
    setMfgs(updated);
    saveManufacturers(updated);
  }

  function handleApply(e: FormEvent) {
    e.preventDefault();
    const entry: Manufacturer = {
      id: `mfg-${Date.now()}`,
      name,
      country,
      specialty: spec,
      moq,
      leadTime: "30 Days",
      votes: 1,
      status: "Pending",
    };
    const next = [entry, ...mfgs];
    setMfgs(next);
    saveManufacturers(next);
    setName("");
    setCountry("");
    setSpec("");
    setMoq("");
    setMfgMsg(`Proposal submitted for ${entry.name} (Pending Admin & DAO review).`);
  }

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F4F4F0]">
      <Navbar ptsOverride={account ? pts : undefined} />
      <main className="mx-auto max-w-7xl px-5 py-12">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="overflow-hidden rounded-lg border border-[#27272A] bg-[#16161B]">
            <img src="/assets/cryptic-mask.jpg" alt="Cryptic Mask" className="h-[420px] w-full object-cover" />
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-[#C98A4B]">
              Decentralized Web3 Brand · Drop 01
            </div>
            <h1 className="mt-2 text-5xl font-extrabold uppercase tracking-tight">CRYPTIC MASK</h1>
            <p className="mt-3 text-sm text-[#EBD2B4]">
              Back the flagship wearable with FRACT loyalty points and vote on which manufacturer produces the batch.
            </p>
            <div className="mt-6 rounded-lg border border-[#27272A] bg-[#16161B] p-5">
              <div className="flex justify-between font-mono text-sm">
                <span className="text-[#A1A1AA]">BACKING AMOUNT</span>
                <span className="font-bold text-[#C98A4B]">{backPts} FRACT</span>
              </div>
              <input
                type="range"
                min={100}
                max={2000}
                step={50}
                value={backPts}
                onChange={(e) => setBackPts(Number(e.target.value))}
                className="my-4 w-full accent-[#C98A4B]"
              />
              <button
                type="button"
                onClick={handleBackMask}
                className="w-full rounded-md bg-[#C98A4B] py-2.5 text-sm font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
              >
                Back Cryptic Mask With Points &rarr;
              </button>
              {maskMsg && <div className="mt-3 font-mono text-xs text-[#EBD2B4]">{maskMsg}</div>}
            </div>
          </div>
        </div>

        <section className="mt-16">
          <h2 className="text-3xl font-extrabold uppercase">MANUFACTURER SELECTION DAO</h2>
          <div className="mt-6 grid gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {mfgs.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#27272A] bg-[#16161B] p-5"
                >
                  <div>
                    <div className="font-mono text-xs text-[#C98A4B]">
                      {m.country} · {m.status} · {m.moq}
                    </div>
                    <h3 className="mt-1 text-lg font-bold">{m.name}</h3>
                    <p className="text-sm text-[#A1A1AA]">{m.specialty}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-sm font-bold text-[#EBD2B4]">{m.votes} VOTES</span>
                    <button
                      type="button"
                      onClick={() => handleVote(m.id)}
                      className="rounded-md bg-[#C98A4B] px-3.5 py-2 text-xs font-bold uppercase text-[#0A0A0C] hover:bg-[#EBD2B4]"
                    >
                      Vote Factory
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleApply}
              className="rounded-lg border border-[#27272A] bg-[#16161B] p-5 space-y-3"
            >
              <div className="font-mono text-xs uppercase text-[#C98A4B]">Apply as Manufacturer</div>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Factory / Atelier Name"
                className="w-full rounded-md border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
              />
              <input
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country"
                className="w-full rounded-md border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
              />
              <input
                required
                value={spec}
                onChange={(e) => setSpec(e.target.value)}
                placeholder="Material & Tooling Capability"
                className="w-full rounded-md border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
              />
              <input
                required
                value={moq}
                onChange={(e) => setMoq(e.target.value)}
                placeholder="MOQ & Lead Time"
                className="w-full rounded-md border border-[#27272A] bg-[#0A0A0C] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-md border border-[#C98A4B] py-2 text-xs font-bold uppercase text-[#C98A4B] hover:bg-[#C98A4B] hover:text-[#0A0A0C]"
              >
                Submit DAO Proposal
              </button>
              {mfgMsg && <div className="font-mono text-xs text-[#EBD2B4]">{mfgMsg}</div>}
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
