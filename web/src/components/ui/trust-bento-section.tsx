import { IconLock, IconShieldCheck, IconStack2 } from "@tabler/icons-react";

const ITEMS = [
  {
    icon: IconLock,
    title: "Custodian",
    text: "Venue reserves stay with licensed third-party custodians for pass holders.",
  },
  {
    icon: IconStack2,
    title: "Smart Contracts",
    text: "Payments move through smart contracts, so nobody can pull funds in secret.",
  },
  {
    icon: IconShieldCheck,
    title: "Legal Agreements",
    text: "Every listed venue operates under enforceable commercial loyalty agreements.",
  },
];

export function TrustBentoSection() {
  return (
    <section
      id="trust"
      className="relative z-[2] mx-auto my-10 w-full max-w-[1336px] px-4 sm:my-14 sm:px-6"
      aria-labelledby="trust-heading"
    >
      <div className="rounded-2xl border border-[#27272A] bg-[#0E0E12]/78 p-6 backdrop-blur-md sm:p-10">
        <h2
          id="trust-heading"
          className="font-display text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] tracking-[-0.02em] text-[#F4F4F0] [text-wrap:balance]"
        >
          How Pass Holders Are Secured
        </h2>

        <div className="mt-7 grid grid-cols-1 divide-y divide-[#27272A] md:mt-9 md:grid-cols-3 md:divide-x md:divide-y-0">
          {ITEMS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="min-w-0 py-6 first:pt-2 last:pb-2 md:px-7 md:py-2 md:first:pl-0 md:last:pr-0">
              <Icon size={26} stroke={1.65} className="text-[#C98A4B]" aria-hidden="true" />
              <h3 className="mt-4 font-display text-[1.5rem] leading-[1.1] tracking-[-0.01em] text-[#F4F4F0]">
                {title}
              </h3>
              <p className="mt-2 max-w-[36ch] text-sm leading-relaxed text-[#A1A1AA] [text-wrap:pretty]">
                {text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default TrustBentoSection;
