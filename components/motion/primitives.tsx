"use client";

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";

import { approach } from "@/lib/ui/approach";

/**
 * The site's motion toolkit (D-038). Everything is plain CSS plus a few small observers: no
 * animation library. The rules it follows:
 *  - content is visible by default; script only hides what is below the fold, and only to reveal it;
 *  - reduced motion gets the finished state, never a half-played animation;
 *  - nothing keeps running while it is offscreen;
 *  - only transform, opacity and filter move.
 */

/**
 * D-043: the site does not follow the OS reduced-motion setting. Windows "animation effects: off"
 * (the owner's laptop, D-036) made every desktop browser report it, so the pinned scenes, reveals
 * and demos showed their finished state and never moved. The site's motion is scroll-driven and
 * short, and runs for everyone, as the globe already did (D-036, D-041).
 */
const reducedNow = () => false;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function watchReduced() {
  return () => {};
}

/** Always false (D-043). Kept so callers need no change if the policy is reversed. */
export function useReducedMotion() {
  return useSyncExternalStore(watchReduced, reducedNow, () => false);
}

/** Whether an element is on screen. With `once`, it stays true after the first time. */
export function useInView<T extends Element>({ once = false, threshold = 0.25 } = {}) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) observer.disconnect();
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [once, threshold]);
  return [ref, inView] as const;
}

type RevealProps = Omit<HTMLAttributes<HTMLElement>, "style"> & {
  as?: ElementType;
  /** Direction the element arrives from, so sections do not all enter the same way. */
  from?: "up" | "left" | "right" | "scale" | "rise";
  /** Milliseconds to wait once it is in view. */
  delay?: number;
  style?: CSSProperties & Record<`--${string}`, string | number>;
};

/**
 * Brings an element in the first time it scrolls into view. Elements already on screen when the page
 * loads are left alone, so nothing flashes; the hidden state is set by script, so a failed script
 * leaves the content showing.
 */
export function Reveal({ as: Tag = "div", from = "up", delay = 0, style, children, ...rest }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reducedNow()) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    el.dataset.reveal = "pending";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        el.dataset.reveal = "in";
        observer.disconnect();
      },
      { threshold: 0.18 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    // Without a delay, --d is left to the stylesheet, which staggers neighbouring list items.
    <Tag ref={ref} data-from={from} style={delay ? { "--d": `${delay}ms`, ...style } : style} {...rest}>
      {children}
    </Tag>
  );
}

/**
 * Keeps `--p` and `--draw` on an element in step with the scroll. `measure` says where they should
 * be; the values shown ease toward that (see `approach`), so a wheel jump plays as a glide. The
 * first measurement and anything that happens offscreen are applied at once. The loop runs only
 * until the values settle.
 */
function useScrollVars(
  ref: RefObject<HTMLElement | null>,
  measure: (el: HTMLElement) => { p: number; draw: number },
  rootMargin: string,
) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedNow()) {
      el.style.setProperty("--p", "0.5");
      el.style.setProperty("--draw", "1");
      return;
    }
    let frame = 0;
    let last = 0;
    let near = false;
    let shown = measure(el);
    const write = () => {
      el.style.setProperty("--p", shown.p.toFixed(4));
      el.style.setProperty("--draw", shown.draw.toFixed(4));
    };
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 1 / 60;
      const target = measure(el);
      shown = near
        ? { p: approach(shown.p, target.p, dt), draw: approach(shown.draw, target.draw, dt) }
        : target;
      write();
      const settled = shown.p === target.p && shown.draw === target.draw;
      last = settled ? 0 : now;
      frame = settled ? 0 : requestAnimationFrame(step);
    };
    const run = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    const wake = () => {
      if (near) run();
    };
    write();
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = !!entry?.isIntersecting;
        run();
      },
      { rootMargin },
    );
    observer.observe(el);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      cancelAnimationFrame(frame);
    };
  }, [ref, measure, rootMargin]);
}

function passThrough(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  const vh = window.innerHeight;
  return {
    p: clamp((vh - box.top) / (vh + box.height)),
    draw: clamp((vh * 0.8 - box.top) / (Math.max(1, box.height) * 0.55)),
  };
}

function pinTravel(el: HTMLElement) {
  const travel = clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - window.innerHeight));
  return { p: travel, draw: clamp(travel / 0.85) };
}

/**
 * A section that reports how far it has travelled through the viewport as CSS variables:
 * `--p` (0 to 1 over its whole pass, for parallax) and `--draw` (0 to 1 while its top half crosses
 * the screen, for things that draw themselves). Both default to the finished state in CSS.
 */
export function Scene({
  as: Tag = "section",
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: ElementType }) {
  const ref = useRef<HTMLElement>(null);
  useScrollVars(ref, passThrough, "20% 0px");
  return (
    <Tag ref={ref} {...rest}>
      {children}
    </Tag>
  );
}

/**
 * A section that holds still while the page scrolls through it. It is `pin` viewport-heights taller
 * than the screen and its content sits in a sticky stage, so scrolling does not move the content;
 * it moves `--draw` (0 to 1, finished at 85% of the pinned distance, so the last stretch holds the
 * finished state before the page moves on). Native scrolling is untouched: nothing is hijacked.
 * Reduced motion drops the pin and shows the finished state.
 */
export function PinnedScene({
  pin = 260,
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { pin?: number }) {
  const ref = useRef<HTMLElement>(null);
  useScrollVars(ref, pinTravel, "10% 0px");
  return (
    <section
      ref={ref}
      style={{ "--pin": pin } as CSSProperties}
      className={`pinned scene ${className ?? ""}`}
      {...rest}
    >
      <div className="pinned-stage">{children}</div>
    </section>
  );
}

/**
 * A heading that arrives word by word from behind a mask. The words are in the page from the start
 * (so it reads the same without script); `data-words` plus the section's Reveal state decide when
 * they rise. The container itself does not fade or move.
 */
export function Headline({
  as = "h2",
  children,
  className,
  ...rest
}: Omit<HTMLAttributes<HTMLElement>, "children" | "style"> & { as?: ElementType; children: string }) {
  return (
    <Reveal as={as} data-words="" className={className} {...rest}>
      {children.split(" ").map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          <span className="w">
            <span style={{ "--i": i } as CSSProperties}>{word}</span>
          </span>{" "}
        </Fragment>
      ))}
    </Reveal>
  );
}

/**
 * Leans a panel a few degrees toward the mouse. Mouse only; reduced motion and touch do nothing.
 * It wraps the panel rather than being the panel, so it never fights an entrance transition.
 */
export function Tilt({
  className,
  max = 4,
  children,
}: {
  className?: string;
  max?: number;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <div
      className={`tilt ${className ?? ""}`}
      onPointerMove={(event) => {
        if (reduced || event.pointerType !== "mouse") return;
        const el = event.currentTarget;
        const box = el.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width - 0.5;
        const y = (event.clientY - box.top) / box.height - 0.5;
        el.style.setProperty("--rx", `${(-y * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--ry", `${(x * max * 2).toFixed(2)}deg`);
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty("--rx", "0deg");
        event.currentTarget.style.setProperty("--ry", "0deg");
      }}
    >
      {children}
    </div>
  );
}

/** Marks a region live while on screen; CSS pauses its `.loop` animations when it is not. */
export function Live({ className, children }: { className?: string; children: ReactNode }) {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.1 });
  return (
    <div ref={ref} data-live={inView} className={className}>
      {children}
    </div>
  );
}

/** A number that counts up once when it first appears. The real value is always in the text. */
export function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    let frame = 0;
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = clamp((now - start) / duration);
        el.textContent = String(Math.round(value * (1 - Math.pow(1 - t, 4))));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      el.textContent = "0";
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        run();
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = String(value);
    };
  }, [value, duration, reduced]);
  return (
    <>
      <span ref={ref} aria-hidden="true">
        {value}
      </span>
      <span className="sr-only">{value}</span>
    </>
  );
}

/**
 * One listener for the whole site: any element marked `data-glow` gets `--mx` and `--my`, the
 * pointer position inside it, which `.glow-card` turns into a soft spotlight. Mouse only.
 */
export function PointerGlow() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    const apply = () => {
      frame = 0;
      const card = (last?.target as Element | null)?.closest<HTMLElement>("[data-glow]");
      if (!card || !last) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${last.clientX - box.left}px`);
      card.style.setProperty("--my", `${last.clientY - box.top}px`);
    };
    const move = (event: PointerEvent) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
