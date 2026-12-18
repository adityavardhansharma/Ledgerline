"use client";

import { useEffect, type RefObject } from "react";

const STEPS = 18;
const JUMP_PX = 10;

type Track = { x: number; y: number; jx: number; jy: number };

const smoothstep = (t: number) => t * t * (3 - 2 * t);

// Glides blocks only when the container's width changes (resize or sidebar toggle), never on data arrival or DOM mutations.
export function useGlide(container: RefObject<HTMLElement | null>, selector: string) {
  useEffect(() => {
    const root = container.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tracks = new WeakMap<Element, Track>();
    let lastWidth = root.getBoundingClientRect().width;
    let frame = 0;

    const place = (el: HTMLElement, origin: DOMRect) => {
      const r = el.getBoundingClientRect();
      const transform = getComputedStyle(el).transform;
      const m = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
      return {
        x: r.left + r.width / 2 - origin.left - m.m41,
        y: r.top + r.height / 2 - origin.top - m.m42,
        seenX: r.left + r.width / 2 - origin.left,
        seenY: r.top + r.height / 2 - origin.top,
      };
    };

    const blocks = () => {
      const all = [...root.querySelectorAll<HTMLElement>(selector)];
      return all.filter((el) => !all.some((other) => other !== el && el.contains(other)));
    };

    const settle = () => {
      frame = 0;
      const origin = root.getBoundingClientRect();
      const dW = origin.width - lastWidth;
      lastWidth = origin.width;
      const widthChanged = Math.abs(dW) >= 1;
      const jumps: { el: HTMLElement; dx: number; dy: number }[] = [];

      for (const el of blocks()) {
        const now = place(el, origin);
        const before = tracks.get(el);
        if (!before || !widthChanged) {
          tracks.set(el, { x: now.x, y: now.y, jx: before?.jx ?? 0, jy: before?.jy ?? 0 });
          continue;
        }
        const missX = now.x - (before.x + before.jx * dW);
        const missY = now.y - (before.y + before.jy * dW);
        if (Math.hypot(missX, missY) > JUMP_PX) {
          jumps.push({ el, dx: now.seenX - now.x - missX, dy: now.seenY - now.y - missY });
          tracks.set(el, { x: now.x, y: now.y, jx: 0, jy: 0 });
        } else {
          const slope = (d: number) => Math.max(-3, Math.min(3, d / dW));
          tracks.set(el, { x: now.x, y: now.y, jx: slope(now.x - before.x), jy: slope(now.y - before.y) });
        }
      }
      if (still.matches || !jumps.length) return;
      for (const { el, dx, dy } of jumps) {
        const distance = Math.hypot(dx, dy);
        if (distance < 1) continue;
        el.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
        const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
          const left = 1 - smoothstep(i / STEPS);
          return { transform: `translate3d(${dx * left}px, ${dy * left}px, 0)` };
        });
        const animation = el.animate(frames, { duration: Math.min(320, 160 + 9 * Math.sqrt(distance)), easing: "linear" });
        animation.id = "glide";
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(settle);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [container, selector]);
}
