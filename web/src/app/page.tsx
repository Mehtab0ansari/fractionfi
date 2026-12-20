"use client";

import { useEffect, useRef, useState } from "react";
import {
  Navbar,
  NavBody,
  NavItems,
  MobileNav,
  NavbarLogo,
  NavbarButton,
  MobileNavHeader,
  MobileNavToggle,
  MobileNavMenu,
} from "@/components/ui/resizable-navbar";
import { HOME_MARKUP, INLINE_JS, GLOBE_JS } from "./home-markup";

const NAV_ITEMS = [
  { name: "How It Works", link: "#how-it-works" },
  { name: "Back Globally", link: "#back-globally" },
  { name: "Team", link: "#team" },
  { name: "FAQ", link: "#faq" },
];

export default function HomePage() {
  const initializedRef = useRef(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const s1 = document.createElement("script");
    s1.textContent = INLINE_JS;
    document.body.appendChild(s1);

    const s2 = document.createElement("script");
    s2.type = "module";
    s2.textContent = GLOBE_JS;
    document.body.appendChild(s2);

    if (document.readyState !== "loading") {
      window.dispatchEvent(new Event("DOMContentLoaded"));
    }
  }, []);

  return (
    <>
      <Navbar>
        <NavBody>
          <NavbarLogo />
          <NavItems items={NAV_ITEMS} />
          <div className="flex items-center gap-3">
            <NavbarButton href="/loyalty-passes" variant="secondary">
              Loyalty Passes
            </NavbarButton>
            <NavbarButton href="/marketplace" variant="primary">
              Marketplace
            </NavbarButton>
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
            {NAV_ITEMS.map((item, idx) => (
              <a
                key={`mobile-link-${idx}`}
                href={item.link}
                onClick={() => setIsMobileMenuOpen(false)}
                className="block w-full py-1 text-neutral-300 hover:text-white"
              >
                {item.name}
              </a>
            ))}
            <div className="flex w-full flex-col gap-3 pt-2">
              <NavbarButton
                href="/loyalty-passes"
                onClick={() => setIsMobileMenuOpen(false)}
                variant="dark"
                className="w-full"
              >
                Loyalty Passes
              </NavbarButton>
              <NavbarButton
                href="/marketplace"
                onClick={() => setIsMobileMenuOpen(false)}
                variant="primary"
                className="w-full"
              >
                Marketplace
              </NavbarButton>
            </div>
          </MobileNavMenu>
        </MobileNav>
      </Navbar>

      <div
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: HOME_MARKUP }}
      />
    </>
  );
}
