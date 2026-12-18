"use client";

import { LazyMotion } from "motion/react";
import { type ReactNode, useEffect } from "react";

const loadAnimation = () => import("./motionFeatures").then((mod) => mod.domAnimation);
const loadMax = () => import("./motionFeatures").then((mod) => mod.domMax);

export function MotionProvider({ layout = false, children }: { layout?: boolean; children: ReactNode }) {
  useEffect(() => {
    void (layout ? loadMax : loadAnimation)();
  }, [layout]);
  return (
    <LazyMotion features={layout ? loadMax : loadAnimation} strict>
      {children}
    </LazyMotion>
  );
}
