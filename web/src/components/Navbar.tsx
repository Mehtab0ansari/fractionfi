"use client";

import { useEffect, useState } from "react";
import { ConnectButton, darkTheme, useActiveAccount } from "thirdweb/react";
import { thirdwebClient, ACTIVE_CHAIN, wallets } from "@/lib/thirdweb";
import { getWalletPoints } from "@/lib/fraction-store";
import { fetchOnChainBalances } from "@/lib/contracts";
import {
  Navbar as ResizableNav,
  NavBody,
  NavItems,
  MobileNav,
  NavbarLogo,
  MobileNavHeader,
  MobileNavToggle,
  MobileNavMenu,
} from "@/components/ui/resizable-navbar";

const NAV_ITEMS = [
  { name: "Home", link: "/" },
  { name: "Loyalty Passes", link: "/loyalty-passes" },
  { name: "Marketplace", link: "/marketplace" },
  { name: "Admin", link: "/admin" },
];

const fractionTheme = darkTheme({
  colors: {
    modalBg: "#16161B",
    borderColor: "#27272A",
    accentText: "#C98A4B",
    primaryButtonBg: "#C98A4B",
    primaryButtonText: "#0A0A0C",
    primaryText: "#F4F4F0",
    secondaryText: "#A1A1AA",
  },
});

export function Navbar({ ptsOverride }: { ptsOverride?: number }) {
  const account = useActiveAccount();
  const [pts, setPts] = useState(0);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setPts(getWalletPoints(account?.address));
    if (account?.address) {
      fetchOnChainBalances(account.address)
        .then((b) => setPts(b.fract))
        .catch(() => {});
    }
  }, [account?.address, ptsOverride]);

  return (
    <ResizableNav>
      <NavBody>
        <NavbarLogo />
        <NavItems items={NAV_ITEMS} />
        <div className="relative z-20 flex shrink-0 items-center gap-2.5">
          {account && (
            <div className="rounded-full border border-[#27272A] bg-[#16161B] px-3 py-1.5 font-mono text-xs text-[#EBD2B4]">
              {(ptsOverride ?? pts).toLocaleString()} FRACT
            </div>
          )}
          <ConnectButton
            client={thirdwebClient}
            chain={ACTIVE_CHAIN}
            wallets={wallets}
            accountAbstraction={{
              chain: ACTIVE_CHAIN,
              sponsorGas: true,
            }}
            theme={fractionTheme}
            connectButton={{ label: "Sign In" }}
          />
        </div>
      </NavBody>

      <MobileNav>
        <MobileNavHeader>
          <NavbarLogo />
          <MobileNavToggle
            isOpen={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          />
        </MobileNavHeader>
        <MobileNavMenu
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.link}
              href={item.link}
              onClick={() => setIsMobileMenuOpen(false)}
              className="block w-full py-1 text-neutral-300 hover:text-white"
            >
              {item.name}
            </a>
          ))}
          <div className="pt-2">
            <ConnectButton
              client={thirdwebClient}
              chain={ACTIVE_CHAIN}
              wallets={wallets}
              accountAbstraction={{
                chain: ACTIVE_CHAIN,
                sponsorGas: true,
              }}
              theme={fractionTheme}
              connectButton={{ label: "Sign In" }}
            />
          </div>
        </MobileNavMenu>
      </MobileNav>
    </ResizableNav>
  );
}
