"use client";

import React, { useEffect, useState } from "react";

import { cn } from "@/lib/ui/cn";

interface RippleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  rippleColor?: string;
  duration?: string;
}

export const RippleButton = React.forwardRef<HTMLButtonElement, RippleButtonProps>(
  ({ className, children, rippleColor = "#ADD8E6", duration = "600ms", onClick, ...props }, ref) => {
    const [ripples, setRipples] = useState<Array<{ x: number; y: number; size: number; key: number }>>([]);

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      const button = event.currentTarget;
      const rect = button.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const x = event.clientX - rect.left - size / 2;
      const y = event.clientY - rect.top - size / 2;
      setRipples((prev) => [...prev, { x, y, size, key: Date.now() }]);
      onClick?.(event);
    };

    useEffect(() => {
      if (ripples.length === 0) return;
      const timer = setTimeout(() => {
        setRipples((prev) => prev.slice(1));
      }, parseInt(duration, 10) || 600);
      return () => clearTimeout(timer);
    }, [ripples, duration]);

    return (
      <button
        ref={ref}
        type="button"
        onClick={handleClick}
        className={cn(
          "relative inline-flex cursor-pointer items-center justify-center overflow-hidden rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200",
          className,
        )}
        {...props}
      >
        <span className="relative z-10 flex items-center gap-1.5">{children}</span>
        <span className="pointer-events-none absolute inset-0">
          {ripples.map((r) => (
            <span
              key={r.key}
              className="absolute animate-ping rounded-full opacity-40"
              style={{
                width: `${r.size}px`,
                height: `${r.size}px`,
                top: `${r.y}px`,
                left: `${r.x}px`,
                backgroundColor: rippleColor,
                animationDuration: duration,
                animationIterationCount: 1,
              }}
            />
          ))}
        </span>
      </button>
    );
  },
);

RippleButton.displayName = "RippleButton";
