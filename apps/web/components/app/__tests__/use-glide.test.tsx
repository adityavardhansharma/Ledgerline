// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { useGlide } from "@/components/app/useGlide";

let resizeCallback: ResizeObserverCallback | null = null;
const OriginalResizeObserver = globalThis.ResizeObserver;
const originalMatchMedia = window.matchMedia;
const OriginalDOMMatrixReadOnly = globalThis.DOMMatrixReadOnly;

function installMocks() {
  globalThis.ResizeObserver = class {
    constructor(cb: ResizeObserverCallback) {
      resizeCallback = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as typeof window.matchMedia;
  if (typeof globalThis.DOMMatrixReadOnly === "undefined") {
    globalThis.DOMMatrixReadOnly = class {
      m41 = 0;
      m42 = 0;
    } as unknown as typeof DOMMatrixReadOnly;
  }
}

afterEach(() => {
  globalThis.ResizeObserver = OriginalResizeObserver;
  window.matchMedia = originalMatchMedia;
  globalThis.DOMMatrixReadOnly = OriginalDOMMatrixReadOnly;
  resizeCallback = null;
  vi.restoreAllMocks();
});

function Harness() {
  const ref = useRef<HTMLDivElement>(null);
  useGlide(ref, ".block");
  return (
    <div ref={ref} data-testid="root">
      <div className="block" data-testid="block" />
    </div>
  );
}

test("useGlide does not animate when content shifts without a container width change", () => {
  installMocks();
  const rafs: FrameRequestCallback[] = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    rafs.push(cb);
    return rafs.length;
  });
  const animate = vi.fn((_frames: Keyframe[]) => ({ id: "" }) as unknown as Animation);

  const { getByTestId } = render(<Harness />);
  const root = getByTestId("root");
  const block = getByTestId("block");
  block.animate = animate as unknown as typeof block.animate;
  block.getAnimations = () => [];

  let blockTop = 0;
  root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 600, right: 1000, bottom: 600, x: 0, y: 0, toJSON: () => {} });
  block.getBoundingClientRect = () => ({ left: 0, top: blockTop, width: 400, height: 100, right: 400, bottom: blockTop + 100, x: 0, y: blockTop, toJSON: () => {} });

  resizeCallback?.([], {} as ResizeObserver);
  rafs.shift()?.(0);

  // Data arrives above and shifts the block down by 120px, with width unchanged.
  blockTop = 120;
  resizeCallback?.([], {} as ResizeObserver);
  rafs.shift()?.(16);

  expect(animate).not.toHaveBeenCalled();
});

test("useGlide glides with transform-only keyframes when container width changes and a block jumps", () => {
  installMocks();
  const rafs: FrameRequestCallback[] = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    rafs.push(cb);
    return rafs.length;
  });
  const animate = vi.fn((_frames: Keyframe[]) => ({ id: "" }) as unknown as Animation);

  const { getByTestId } = render(<Harness />);
  const root = getByTestId("root");
  const block = getByTestId("block");
  block.animate = animate as unknown as typeof block.animate;
  block.getAnimations = () => [];

  let rootWidth = 1000;
  let blockTop = 0;
  root.getBoundingClientRect = () => ({ left: 0, top: 0, width: rootWidth, height: 600, right: rootWidth, bottom: 600, x: 0, y: 0, toJSON: () => {} });
  block.getBoundingClientRect = () => ({ left: 0, top: blockTop, width: 400, height: 100, right: 400, bottom: blockTop + 100, x: 0, y: blockTop, toJSON: () => {} });

  resizeCallback?.([], {} as ResizeObserver);
  rafs.shift()?.(0);

  rootWidth = 760;
  blockTop = 140;
  resizeCallback?.([], {} as ResizeObserver);
  rafs.shift()?.(16);

  expect(animate).toHaveBeenCalledOnce();
  const frames = animate.mock.calls[0]?.[0] ?? [];
  expect(frames.every((f) => "transform" in f && !("boxShadow" in f))).toBe(true);
});
