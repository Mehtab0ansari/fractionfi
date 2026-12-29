"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ConnectButton, darkTheme, useActiveAccount } from "thirdweb/react";
import { thirdwebClient, ACTIVE_CHAIN, wallets } from "@/lib/thirdweb";
import { HalftoneFlowBg } from "@/components/HalftoneFlowBg";

const fractionTheme = darkTheme({
  colors: {
    modalBg: "#16161B",
    borderColor: "#27272A",
    accentText: "#C98A4B",
    accentButtonBg: "#C98A4B",
    accentButtonText: "#0A0A0C",
    primaryButtonBg: "#C98A4B",
    primaryButtonText: "#0A0A0C",
    secondaryButtonBg: "#0A0A0C",
    secondaryButtonText: "#F4F4F0",
    primaryText: "#F4F4F0",
    secondaryText: "#A1A1AA",
  },
});

export function AuthGate({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const account = useActiveAccount();

  if (!account) {
    return (
      <div className="relative flex min-h-[100svh] flex-col items-center justify-center bg-[#0A0A0C] px-4 py-8 text-[#F4F4F0] sm:px-6">
        <HalftoneFlowBg />

        <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#27272A] bg-[#0A0A0C]/85 p-6 text-center shadow-2xl backdrop-blur-xl sm:p-8">
          <Link href="/" className="text-2xl font-extrabold tracking-tight">
            fraction<span className="text-[#C98A4B]">fi</span>
          </Link>

          <h1
            className="mt-6 text-4xl font-extrabold uppercase tracking-tight [text-wrap:balance] sm:text-5xl"
            style={{ fontFamily: "var(--font-barlow-condensed), 'Barlow Condensed', sans-serif", lineHeight: 0.96 }}
          >
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#EBD2B4]/85 [text-wrap:pretty]">
            {subtitle}
          </p>

          <div className="mt-7">
            <ConnectButton
              client={thirdwebClient}
              chain={ACTIVE_CHAIN}
              wallets={wallets}
              accountAbstraction={{
                chain: ACTIVE_CHAIN,
                sponsorGas: true,
              }}
              theme={fractionTheme}
              connectButton={{
                label: "Sign In",
                style: {
                  width: "100%",
                  height: "48px",
                  borderRadius: "8px",
                  fontWeight: 700,
                  fontSize: "14px",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                },
              }}
            />
          </div>

          <Link
            href="/"
            className="mt-6 inline-block font-mono text-xs uppercase tracking-wider text-[#A1A1AA] transition hover:text-[#C98A4B]"
          >
            &larr; Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
