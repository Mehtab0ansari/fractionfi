"use client";
import { cn } from "@/lib/utils";
import { IconMenu2, IconX } from "@tabler/icons-react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
} from "motion/react";

import Link from "next/link";
import React, { useRef, useState } from "react";

interface NavbarProps {
  children: React.ReactNode;
  className?: string;
}

interface NavBodyProps {
  children: React.ReactNode;
  className?: string;
  visible?: boolean;
}

interface NavItemsProps {
  items: {
    name: string;
    link: string;
  }[];
  className?: string;
  onItemClick?: () => void;
}

interface MobileNavProps {
  children: React.ReactNode;
  className?: string;
  visible?: boolean;
}

interface MobileNavHeaderProps {
  children: React.ReactNode;
  className?: string;
}

interface MobileNavMenuProps {
  children: React.ReactNode;
  className?: string;
  isOpen: boolean;
  onClose: () => void;
}

export const Navbar = ({ children, className }: NavbarProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const [visible, setVisible] = useState<boolean>(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setVisible(latest > 80);
  });

  return (
    <motion.div
      ref={ref}
      style={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}
      className={cn("fixed inset-x-0 z-50 w-full px-3 sm:px-4", className)}
    >
      {React.Children.map(children, (child) =>
        React.isValidElement(child)
          ? React.cloneElement(
            child as React.ReactElement<{ visible?: boolean }>,
            { visible },
          )
          : child,
      )}
    </motion.div>
  );
};

export const NavBody = ({ children, className, visible }: NavBodyProps) => {
  return (
    <motion.div
      animate={{
        backdropFilter: visible ? "blur(14px)" : "blur(6px)",
        boxShadow: visible
          ? "0 12px 40px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(201, 138, 75, 0.3)"
          : "0 0 0 1px rgba(39, 39, 42, 0.55)",
        width: visible ? "960px" : "100%",
        maxWidth: "calc(100% - 1.5rem)",
        y: visible ? 4 : 0,
      }}
      transition={{
        type: "spring",
        duration: 0.35,
        bounce: 0,
      }}
      className={cn(
        "relative z-[60] mx-auto hidden max-h-[68px] max-w-6xl flex-row items-center justify-between overflow-hidden rounded-full bg-[#0A0A0C]/80 px-5 py-2 lg:flex",
        visible && "bg-[#0A0A0C]/94",
        className,
      )}
    >
      {children}
    </motion.div>
  );
};

export const NavItems = ({ items, className, onItemClick }: NavItemsProps) => {
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <motion.div
      onMouseLeave={() => setHovered(null)}
      className={cn(
        "hidden flex-1 flex-row items-center justify-center gap-1 text-sm font-medium text-[#EBD2B4]/85 lg:flex",
        className,
      )}
    >
      {items.map((item, idx) => (
        <a
          onMouseEnter={() => setHovered(idx)}
          onClick={onItemClick}
          className="relative whitespace-nowrap px-3.5 py-1.5 transition-colors hover:text-[#F4F4F0]"
          key={`link-${idx}`}
          href={item.link}
        >
          {hovered === idx && (
            <motion.div
              layoutId="hovered"
              className="absolute inset-0 rounded-full bg-[#C98A4B]/20 border border-[#C98A4B]/30"
            />
          )}
          <span className="relative z-20">{item.name}</span>
        </a>
      ))}
    </motion.div>
  );
};

export const MobileNav = ({ children, className, visible }: MobileNavProps) => {
  return (
    <motion.div
      animate={{
        backdropFilter: visible ? "blur(14px)" : "blur(8px)",
        boxShadow: visible
          ? "0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(201, 138, 75, 0.25)"
          : "0 0 0 1px rgba(39, 39, 42, 0.5)",
        y: visible ? 4 : 0,
      }}
      transition={{
        type: "spring",
        duration: 0.35,
        bounce: 0,
      }}
      className={cn(
        "relative z-50 mx-auto flex w-full flex-col items-center justify-between rounded-2xl bg-[#0A0A0C]/88 px-3.5 py-2 sm:px-4 lg:hidden",
        className,
      )}
    >
      {children}
    </motion.div>
  );
};

export const MobileNavHeader = ({
  children,
  className,
}: MobileNavHeaderProps) => {
  return (
    <div
      className={cn(
        "flex w-full flex-row items-center justify-between",
        className,
      )}
    >
      {children}
    </div>
  );
};

export const MobileNavMenu = ({
  children,
  className,
  isOpen,
  onClose,
}: MobileNavMenuProps) => {
  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.14 } }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className={cn(
            "absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 flex max-h-[calc(100dvh-6rem)] w-full flex-col items-start justify-start gap-2 overflow-y-auto overscroll-contain rounded-2xl border border-[#27272A] bg-[#0A0A0C]/96 p-4 shadow-2xl backdrop-blur-md",
            className,
          )}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const MobileNavToggle = ({
  isOpen,
  onClick,
}: {
  isOpen: boolean;
  onClick: () => void;
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isOpen ? "Close menu" : "Open menu"}
      aria-expanded={isOpen}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#F4F4F0] transition-colors duration-150 hover:bg-white/10 active:scale-[0.96]"
    >
      {isOpen ? <IconX size={22} aria-hidden="true" /> : <IconMenu2 size={22} aria-hidden="true" />}
    </button>
  );
};

export const NavbarLogo = () => {
  return (
    <Link
      href="/"
      className="relative z-20 flex shrink-0 items-center px-2 py-1 text-lg font-extrabold tracking-tight text-[#F4F4F0]"
    >
      fraction<span className="text-[#C98A4B]">fi</span>
    </Link>
  );
};

export const NavbarButton = ({
  href,
  as: Tag = "a",
  children,
  className,
  variant = "primary",
  ...props
}: {
  href?: string;
  as?: React.ElementType;
  children: React.ReactNode;
  className?: string;
  variant?: "primary" | "secondary" | "dark" | "gradient";
} & (
    | React.ComponentPropsWithoutRef<"a">
    | React.ComponentPropsWithoutRef<"button">
  )) => {
  const baseStyles =
  "relative z-20 inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.96]";

  const variantStyles = {
    primary:
      "bg-[#C98A4B] text-[#0A0A0C] shadow-[0_0_20px_rgba(201,138,75,0.25)] hover:bg-[#EBD2B4]",
    secondary:
      "border border-[#27272A] bg-[#16161B]/80 text-[#F4F4F0] hover:border-[#C98A4B] hover:text-[#EBD2B4]",
    dark: "bg-[#16161B] text-[#F4F4F0] border border-[#27272A]",
    gradient:
      "bg-gradient-to-b from-blue-500 to-blue-700 text-white",
  };

  return (
    <Tag
      href={href || undefined}
      className={cn(baseStyles, variantStyles[variant], className)}
      {...props}
    >
      {children}
    </Tag>
  );
};
