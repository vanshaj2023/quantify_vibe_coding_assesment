"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { formatCurrencyFromCents } from "@/lib/format";

type NumberFormat = "currency" | "integer";

interface AnimatedNumberProps {
  value: number;
  format: NumberFormat;
  className?: string;
}

function render(value: number, format: NumberFormat): string {
  return format === "currency"
    ? formatCurrencyFromCents(value)
    : String(Math.round(value));
}

/**
 * Counts from the previous value to the new one so a pause reads as money
 * visibly leaving the burn rate. The rendered child stays fixed at the mount
 * value so React re-renders never fight the running tween for the text node.
 */
export function AnimatedNumber({
  value,
  format,
  className,
}: AnimatedNumberProps) {
  const nodeRef = useRef<HTMLSpanElement>(null);
  const displayedRef = useRef(value);
  const [mountValue] = useState(() => render(value, format));

  useEffect(() => {
    const node = nodeRef.current;
    if (!node || displayedRef.current === value) {
      return;
    }

    const proxy = { value: displayedRef.current };
    const tween = gsap.to(proxy, {
      value,
      duration: 0.55,
      ease: "power2.out",
      onUpdate: () => {
        node.textContent = render(proxy.value, format);
      },
      onComplete: () => {
        displayedRef.current = value;
        node.textContent = render(value, format);
      },
    });

    return () => {
      displayedRef.current = proxy.value;
      tween.kill();
    };
  }, [value, format]);

  return (
    <span ref={nodeRef} className={className}>
      {mountValue}
    </span>
  );
}
