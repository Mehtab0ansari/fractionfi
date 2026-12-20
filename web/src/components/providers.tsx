"use client";

import type { ReactNode } from "react";
import { ThirdwebProvider } from "thirdweb/react";
import { HalftoneTransition } from "@/components/HalftoneTransition";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThirdwebProvider>
      <HalftoneTransition />
      {children}
    </ThirdwebProvider>
  );
}
