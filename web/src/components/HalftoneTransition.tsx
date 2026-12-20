"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type Phase = "idle" | "in" | "hold" | "out";

// Quintic smootherstep for silky ease-in and ease-out
function smootherstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

// Interpolate #C98A4B (201,138,75) -> #0A0A0C (10,10,12) smoothly with no harsh color bands
function dotColor(local: number): string {
  // First 35% of dot growth carries a warm amber tint, then blends smoothly into obsidian
  const blend = Math.max(0, Math.min(1, (local - 0.08) / 0.38));
  const r = Math.round(201 + (10 - 201) * blend);
  const g = Math.round(138 + (10 - 138) * blend);
  const b = Math.round(75 + (12 - 75) * blend);
  return `rgb(${r},${g},${b})`;
}

export function HalftoneTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const routerRef = useRef(router);
  const pathnameRef = useRef(pathname);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const scrollRafRef = useRef<number>(0);
  const waitTimerRef = useRef<number>(0);
  const maxHoldTimerRef = useRef<number>(0);
  const waitingForPathRef = useRef<string | null>(null);
  const phaseRef = useRef<Phase>("hold");
  const busyRef = useRef<boolean>(false);
  const holdStartedAtRef = useRef<number>(0);
  const startExitRef = useRef<(() => void) | null>(null);
  const [phase, setPhase] = useState<Phase>("hold");

  const setBothPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  // Wait for real route match before lifting curtain
  useEffect(() => {
    pathnameRef.current = pathname;
    const target = waitingForPathRef.current;
    if (
      target &&
      phaseRef.current === "hold" &&
      pathname === target.split("?")[0].split("#")[0]
    ) {
      waitingForPathRef.current = null;
      if (maxHoldTimerRef.current) {
        window.clearTimeout(maxHoldTimerRef.current);
        maxHoldTimerRef.current = 0;
      }
      const elapsedHold = performance.now() - holdStartedAtRef.current;
      const delay = Math.max(220, 600 - elapsedHold);
      if (waitTimerRef.current) window.clearTimeout(waitTimerRef.current);
      waitTimerRef.current = window.setTimeout(() => {
        startExitRef.current?.();
      }, delay);
    }
  }, [pathname]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const drawDots = (progress: number, mode: "in" | "out") => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Dense, crisp editorial halftone grid
      const cell = w < 640 ? 16 : 20;
      const cols = Math.ceil(w / cell) + 1;
      const rows = Math.ceil(h / cell) + 1;
      const maxDist = Math.hypot(cols, rows);
      const maxR = cell * 0.76;
      const easedProgress = smootherstep(progress);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Opening ("in"): top-left (0,0) -> bottom-right (1,1)
          // Closing ("out"): inverse wave from bottom-right (1,1) -> top-left (0,0)
          const d = Math.hypot(c, r) / maxDist;
          let local: number;
          if (mode === "in") {
            local = Math.max(0, Math.min(1, easedProgress * 1.65 - d * 0.65));
          } else {
            const invD = 1 - d;
            local = Math.max(0, Math.min(1, 1 - (easedProgress * 1.65 - invD * 0.65)));
          }
          if (local <= 0.01) continue;

          const radius = maxR * smootherstep(local);
          ctx.fillStyle = dotColor(local);
          ctx.beginPath();
          ctx.arc(c * cell, r * cell, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const animateWave = (mode: "in" | "out", duration: number, onDone: () => void) => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / duration));
        drawDots(p, mode);
        if (p < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = 0;
          onDone();
        }
      };
      rafRef.current = requestAnimationFrame(step);
    };

    const startExit = () => {
      setBothPhase("out");
      animateWave("out", 1050, () => {
        setBothPhase("idle");
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        busyRef.current = false;
      });
    };
    startExitRef.current = startExit;

    // Initial load: hold fractionfi curtain briefly, then ease halftone dots away
    drawDots(1, "in");
    holdStartedAtRef.current = performance.now();
    const introTimer = window.setTimeout(() => {
      startExit();
    }, 680);

    // Custom rAF eased scroll so #team, #back-globally, #faq ALWAYS glide smoothly
    const smoothScrollTo = (targetY: number, duration = 1050) => {
      if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
      const startY = window.scrollY;
      const diff = targetY - startY;
      if (Math.abs(diff) < 2) return;
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / duration));
        window.scrollTo(0, startY + diff * smootherstep(p));
        if (p < 1) {
          scrollRafRef.current = requestAnimationFrame(step);
        } else {
          scrollRafRef.current = 0;
        }
      };
      scrollRafRef.current = requestAnimationFrame(step);
    };

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href) return;

      // In-page section links: custom eased smooth scroll
      if (href.startsWith("#") && href.length > 1) {
        const el = document.querySelector(href) as HTMLElement | null;
        if (el) {
          e.preventDefault();
          e.stopPropagation();
          const rect = el.getBoundingClientRect();
          const targetY = Math.max(0, window.scrollY + rect.top - 72);
          smoothScrollTo(targetY, 1050);
          window.history.replaceState(null, "", href);
        }
        return;
      }

      if (
        busyRef.current ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.target === "_blank"
      ) {
        return;
      }

      const cleanTarget = href.split("?")[0].split("#")[0];
      if (cleanTarget === pathnameRef.current) return;

      e.preventDefault();
      e.stopPropagation();
      busyRef.current = true;
      waitingForPathRef.current = href;
      setBothPhase("in");

      animateWave("in", 1050, () => {
        holdStartedAtRef.current = performance.now();
        setBothPhase("hold");
        routerRef.current.push(href);

        maxHoldTimerRef.current = window.setTimeout(() => {
          waitingForPathRef.current = null;
          startExit();
        }, 2800);
      });
    };

    document.addEventListener("click", onClick, true);
    return () => {
      window.clearTimeout(introTimer);
      if (waitTimerRef.current) window.clearTimeout(waitTimerRef.current);
      if (maxHoldTimerRef.current) window.clearTimeout(maxHoldTimerRef.current);
      if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
      window.removeEventListener("resize", resize);
      document.removeEventListener("click", onClick, true);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, []);

  const showMark = phase === "hold";

  return (
    <div
      data-ht-phase={phase}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        isolation: "isolate",
        pointerEvents: "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          zIndex: 1,
        }}
      />
      <div
        style={{
          position: "relative",
          zIndex: 2,
          opacity: showMark ? 1 : 0,
          transform: showMark ? "translateY(0) scale(1)" : "translateY(8px) scale(0.96)",
          transition:
            "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 460ms cubic-bezier(0.22, 1, 0.36, 1)",
          fontFamily: "'Barlow Condensed', 'Inter', system-ui, sans-serif",
          fontWeight: 800,
          letterSpacing: "-0.02em",
          fontSize: "clamp(2.8rem, 7vw, 5.2rem)",
          lineHeight: 1,
        }}
      >
        <span style={{ color: "#F4F4F0" }}>fraction</span>
        <span style={{ color: "#C98A4B" }}>fi</span>
      </div>
    </div>
  );
}
