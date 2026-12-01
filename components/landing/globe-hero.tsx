"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";

import { dragView, drawGlobe, landDots, placement, RADIUS, type Mark } from "@/lib/landing/globe";

/** Spin speeds in degrees a second. */
const SPIN = { hero: 8, free: 16, hover: 3 };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const x = clamp(v);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Fades a layer through frosted glass: it blurs and drifts as it leaves or arrives. */
function frost(el: HTMLElement, opacity: number, shift: number) {
  const blur = (1 - opacity) * 20;
  el.style.opacity = String(opacity);
  el.style.filter = blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : "none";
  el.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0)`;
}

type Tip = { name: string; country: string; left: number; top: number };

/**
 * The landing page's first two screens. One sticky stage; scrolling fades the hero out, moves the
 * globe to the bottom right and brings in the section about it. The globe spins for everyone,
 * including reduced-motion visitors (D-036); "Pause motion" stops it.
 */
export function GlobeHero({ hero, about }: { hero: ReactNode; about: ReactNode }) {
  const [paused, setPaused] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);

  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const night = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const glows = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const second = useRef<HTMLElement>(null);
  const anchor = useRef<HTMLDivElement>(null);

  /** Animation state: it changes every frame, so it stays out of React state. */
  const sim = useRef({
    view: { lon: 70, lat: 18, tilt: 35 },
    marks: [] as Mark[],
    speed: SPIN.hero,
    progress: 0,
    over: false,
    onMark: false,
    drag: null as { x: number; y: number } | null,
    globe: { x: 0, y: 0, r: 1 },
    paused: false,
  });

  useEffect(() => {
    sim.current.paused = paused;
  }, [paused]);

  useEffect(() => {
    const trackEl = track.current;
    const stageEl = stage.current;
    const canvasEl = canvas.current;
    const ctx = canvasEl?.getContext("2d");
    if (!trackEl || !stageEl || !canvasEl || !ctx) return;

    const dots = landDots();
    let frameId = 0;
    let last = 0;
    let eased = 0;
    let size = 0;

    const frame = (time: number) => {
      frameId = requestAnimationFrame(frame);
      const s = sim.current;
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
      const width = stageEl.clientWidth;
      const height = stageEl.clientHeight;
      const span = Math.max(1, trackEl.offsetHeight - height);
      const scrolled = Math.max(0, Math.min(span, -trackEl.getBoundingClientRect().top));
      eased = last ? eased + (scrolled - eased) * (1 - Math.exp(-dt * 5)) : scrolled;
      last = time;

      const p = eased / span;
      s.progress = p;
      const leave = smooth(p / 0.55);
      const arrive = smooth((p - 0.45) / 0.45);
      const travel = smooth((p - 0.04) / 0.88);

      if (first.current) {
        frost(first.current, 1 - leave, -170 * leave);
        first.current.dataset.live = String(leave < 0.5);
      }
      if (second.current) {
        frost(second.current, arrive, 90 * (1 - arrive));
        second.current.dataset.live = String(arrive > 0.5);
      }
      if (photo.current) {
        const gone = smooth(p / 0.72);
        photo.current.style.opacity = String(1 - gone);
        photo.current.style.transform = `scale(${1 + 0.09 * gone})`;
      }
      if (glows.current) glows.current.style.opacity = String(1 - smooth(p / 0.85));
      if (shade.current) shade.current.style.opacity = String(1 - leave);
      if (night.current) night.current.style.opacity = String(smooth(p / 0.85));

      const place = placement(width, height);
      const wanted = place.section.r / RADIUS;
      if (Math.abs(wanted - size) > 0.5) {
        size = wanted;
        const pixels = Math.min(1600, Math.round(size * Math.min(window.devicePixelRatio || 1, 2)));
        canvasEl.width = pixels;
        canvasEl.height = pixels;
        canvasEl.style.width = `${size}px`;
        canvasEl.style.height = `${size}px`;
      }
      s.globe = {
        x: mix(place.hero.x, place.section.x, travel),
        y: mix(place.hero.y, place.section.y, travel),
        r: mix(place.hero.r, place.section.r, travel),
      };
      const live = p > 0.8;
      if (!live) {
        s.over = false;
        s.drag = null;
        if (s.onMark) {
          s.onMark = false;
          setTip(null);
        }
      }
      canvasEl.style.transform = `translate3d(${s.globe.x - size / 2}px, ${s.globe.y - size / 2}px, 0) scale(${s.globe.r / place.section.r})`;
      canvasEl.style.opacity = String(mix(0.46, 1, travel));
      canvasEl.style.pointerEvents = live ? "auto" : "none";
      canvasEl.style.cursor = s.drag ? "grabbing" : s.over ? "grab" : "default";

      const cruising = mix(SPIN.hero, SPIN.free, travel);
      const hovering = s.onMark ? 0 : SPIN.hover;
      const target = s.paused ? 0 : s.over ? hovering : cruising;
      const ease = Math.min(1, dt * (s.onMark || s.paused ? 12 : 3));
      s.speed = s.drag ? 0 : s.speed + (target - s.speed) * ease;
      if (Math.abs(target - s.speed) < 0.05) s.speed = target;
      s.view.lon -= s.speed * dt;
      s.marks = drawGlobe(ctx, canvasEl.width, dots, s.view, s.paused ? 0 : time);
    };

    // Draw only while the stage is on screen.
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frameId);
      last = 0;
      if (entry?.isIntersecting) frameId = requestAnimationFrame(frame);
    });
    observer.observe(trackEl);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameId);
    };
  }, []);

  /** Pointer position from the globe's centre, in radii, y up. */
  function locate(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const radius = box.width * RADIUS;
    return {
      radius,
      x: (e.clientX - box.left - box.width / 2) / radius,
      y: -(e.clientY - box.top - box.height / 2) / radius,
    };
  }

  function clearTip() {
    sim.current.onMark = false;
    setTip(null);
  }

  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    const at = locate(e);
    if (Math.hypot(at.x, at.y) > 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    sim.current.over = true;
    sim.current.drag = { x: e.clientX, y: e.clientY };
    clearTip();
  }

  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    const s = sim.current;
    const at = locate(e);
    s.over = Math.hypot(at.x, at.y) <= 1;
    if (s.drag) {
      s.view = dragView(
        s.view,
        (e.clientX - s.drag.x) / at.radius,
        -(e.clientY - s.drag.y) / at.radius,
      );
      s.drag = { x: e.clientX, y: e.clientY };
      return;
    }
    const near = s.marks.find((m) => Math.hypot(m.ux - at.x, m.uy - at.y) < 0.04);
    if (!near) {
      if (s.onMark) clearTip();
      return;
    }
    s.onMark = true;
    setTip({
      name: near.city.name,
      country: near.city.country,
      left: s.globe.x + near.ux * s.globe.r,
      top: s.globe.y - near.uy * s.globe.r,
    });
  }

  function onPointerUp(e: PointerEvent<HTMLCanvasElement>) {
    sim.current.drag = null;
    if (e.pointerType !== "mouse") sim.current.over = false;
  }

  function onPointerLeave() {
    if (sim.current.drag) return;
    sim.current.over = false;
    if (sim.current.onMark) clearTip();
  }

  const playState = { animationPlayState: paused ? "paused" : "running" };

  return (
    <div ref={track} className="relative h-[calc(100svh+1300px)] bg-forest-deep motion-reduce:h-[200svh]">
      <div id="globe" ref={anchor} className="absolute top-[1300px] motion-reduce:top-[100svh]" />
      <div
        ref={stage}
        className="sticky top-0 isolate h-svh overflow-hidden bg-forest text-white [&_:focus-visible]:outline-white"
      >
        <div ref={night} aria-hidden="true" className="absolute inset-0 bg-forest-deep opacity-0" />
        <div aria-hidden="true" className="dot-grid absolute inset-0" />
        <div ref={photo} className="absolute inset-0">
          <Image
            src="/brand/campus-aerial.webp"
            alt="An aerial view of the IIUC campus: green lawns, a mosque and academic buildings among trees."
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-linear-to-b from-forest/45 to-forest/70" />
        </div>
        <div ref={glows} aria-hidden="true" className="absolute inset-0">
          <div className="glow glow-main" style={playState} />
          <div className="glow glow-accent" style={playState} />
        </div>
        <canvas
          ref={canvas}
          role="img"
          aria-label="A turning globe dotted with illustrative cities"
          className="pointer-events-none absolute top-0 left-0 touch-pan-y will-change-transform"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onPointerLeave}
        />
        <div ref={shade} aria-hidden="true" className="hero-shade pointer-events-none absolute inset-0" />
        <div
          ref={first}
          data-live="true"
          onFocus={() => {
            if (sim.current.progress > 0.5) window.scrollTo({ top: 0 });
          }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 pt-20 data-[live=true]:[&_a]:pointer-events-auto"
        >
          {hero}
        </div>
        <section
          ref={second}
          aria-labelledby="globe-heading"
          data-live="false"
          onFocus={() => {
            if (sim.current.progress < 0.5) anchor.current?.scrollIntoView();
          }}
          className="pointer-events-none absolute inset-0 opacity-0 data-[live=true]:[&_a]:pointer-events-auto"
        >
          {about}
        </section>
        {tip ? (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-[130%] rounded-lg border border-leaf-light/45 bg-forest px-3 py-2 whitespace-nowrap"
            style={{ left: tip.left, top: tip.top }}
          >
            <p className="text-sm font-bold text-leaf-light">{tip.name}</p>
            <p className="text-xs text-white">{tip.country}</p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          className="absolute bottom-4 left-4 min-h-11 cursor-pointer rounded-full border border-white/30 bg-forest/85 px-4 text-sm font-semibold text-white"
        >
          {paused ? "Play motion" : "Pause motion"}
        </button>
      </div>
    </div>
  );
}
