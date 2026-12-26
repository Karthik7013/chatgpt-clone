"use client";

import * as React from "react";
import { useTheme } from "next-themes";

/**
 * Organic, undulating snow-drift cap that rests on the top edge of the chat
 * input box. `pointer-events-none` so clicks pass straight through to the
 * textarea underneath. Adapts to light/dark so it stays visible in both.
 */
export function SnowDriftCap({ className }: { className?: string }) {
  const { theme } = useTheme();
  const dark = theme === "dark";

  const drift =
    "M 30,8 " +
    "C 160,4 250,12 330,6 " +
    "C 410,0 490,8 570,2 " +
    "C 650,-4 730,4 810,-2 " +
    "C 890,-6 950,0 970,8 " +
    "L 30,8 Z";

  const shadow =
    "M 30,9.5 " +
    "C 160,9.5 250,10.5 330,10 " +
    "C 410,9 490,10 570,9.5 " +
    "C 650,9 730,10 810,9 " +
    "C 890,9.5 950,9.5 970,10 " +
    "L 30,10 Z";

  const edge =
    "M 30,8 " +
    "C 160,4 250,12 330,6 " +
    "C 410,0 490,8 570,2 " +
    "C 650,-4 730,4 810,-2 " +
    "C 890,-6 950,0 970,8 " +
    "L 970,10 " +
    "L 30,10 Z";

  const fill = dark ? "#e8e8e6" : "#ffffff";
  const shadowFill = dark ? "#c4c4c0" : "#d8e2ee";
  const edgeStroke = dark ? "none" : "#cbd5e1";

  return (
    <svg
      className={className}
      width="100%"
      height="100%"
      aria-hidden="true"
      viewBox="0 0 1000 16"
      preserveAspectRatio="none"
      style={{ display: "block" }}
    >
      <path fill={shadowFill} fillOpacity={0.5} d={shadow} />
      {dark ? (
        <path fill={fill} d={drift} />
      ) : (
        <>
          <path fill={fill} d={drift} />
          <path fill="none" stroke={edgeStroke} strokeWidth="1" d={edge} />
        </>
      )}
    </svg>
  );
}
