import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export const accentText: Record<string, string> = {
  cyan: "text-cyan",
  pink: "text-pink",
  yellow: "text-yellow",
  green: "text-emerald-400",
};
export const accentBg: Record<string, string> = {
  cyan: "bg-cyan",
  pink: "bg-pink",
  yellow: "bg-yellow",
  green: "bg-emerald-500",
};
export const accentBorder: Record<string, string> = {
  cyan: "border-cyan",
  pink: "border-pink",
  yellow: "border-yellow",
  green: "border-emerald-500",
};

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SplitHeading({
  text,
  className,
  immediate = false,
}: {
  text: string;
  className?: string;
  immediate?: boolean;
}) {
  const reduce = useReducedMotion();
  if (immediate || reduce) {
    return (
      <h2 className={className} aria-label={text}>
        {text.split(" ").map((w, i) => (
          <span key={i} className="inline-block pb-[0.1em] align-bottom" aria-hidden>
            {w}&nbsp;
          </span>
        ))}
      </h2>
    );
  }
  return (
    <motion.h2
      className={className}
      aria-label={text}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      transition={{ staggerChildren: 0.07 }}
    >
      {text.split(" ").map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.1em] align-bottom" aria-hidden>
          <motion.span
            className="inline-block"
            variants={{
              hidden: { y: "110%" },
              show: {
                y: 0,
                transition: { duration: 0.8, delay: i * 0.07, ease: [0.16, 1, 0.3, 1] },
              },
            }}
          >
            {w}&nbsp;
          </motion.span>
        </span>
      ))}
    </motion.h2>
  );
}

export function SectionTag({ label, n }: { label: string; n?: string }) {
  return null;
}
