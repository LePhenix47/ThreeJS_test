import { JSX, useImperativeHandle, useRef } from "react";

import { detectPlatform, type Platform } from "@/utils/dom/platform";
import cursorMac from "@assets/cursors/cursor-mac.svg";
import cursorUbuntu from "@assets/cursors/cursor-ubuntu.svg";
import cursorWindows from "@assets/cursors/cursor-windows.png";

import "./Cursor.scss";

export type CursorHandle = {
  show: (x: number, y: number) => void;
  hide: () => void;
  setPosition: (x: number, y: number) => void;
};

type CursorProps = {
  ref?: React.Ref<CursorHandle>;
};

const CURSOR_SRC_BY_PLATFORM: Record<Platform, string> = {
  windows: cursorWindows,
  mac: cursorMac,
  ubuntu: cursorUbuntu,
};

// * Same for the whole session, so there's no need to redetect it per instance.
const platform: Platform = detectPlatform();

/**
 * Stand-in for the real OS cursor while Pointer Lock hides it, so Blender-style wrap-around drag
 * (the cursor teleports to the opposite screen edge instead of clamping at it) has something
 * visible to do the wrapping. Picks the asset matching the user's OS so it still reads as a
 * native cursor instead of a demo artifact.
 */
function Cursor({ ref }: CursorProps): JSX.Element {
  const elementRef = useRef<HTMLImageElement>(null);

  useImperativeHandle(ref, () => ({
    show: (x, y) => {
      const element: HTMLImageElement | null = elementRef.current;
      if (!element) return;

      element.classList.remove("cursor--hidden");
      element.style.setProperty("--_x", `${x}px`);
      element.style.setProperty("--_y", `${y}px`);
    },
    hide: () => {
      elementRef.current?.classList.add("cursor--hidden");
    },
    setPosition: (x, y) => {
      const element: HTMLImageElement | null = elementRef.current;
      if (!element) return;

      element.style.setProperty("--_x", `${x}px`);
      element.style.setProperty("--_y", `${y}px`);
    },
  }));

  const platformClass: string =
    platform === "windows" ? "cursor--windows" : "cursor--vector";

  return (
    <img
      ref={elementRef}
      className={`cursor cursor--hidden ${platformClass}`}
      src={CURSOR_SRC_BY_PLATFORM[platform]}
      alt=""
    />
  );
}

export default Cursor;
