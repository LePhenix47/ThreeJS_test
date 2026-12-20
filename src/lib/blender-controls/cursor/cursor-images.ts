import cursorMac from "./assets/cursor-mac.svg";
import cursorUbuntu from "./assets/cursor-ubuntu.svg";
import cursorWindows from "./assets/cursor-windows.png";

export type Platform = "windows" | "mac" | "ubuntu";

export type CursorImage = {
  readonly src: string;
  /** `bc-cursor--*` modifier that sizes it, see `blender-controls.css`. */
  readonly modifier: "pixelated" | "vector";
};

/** The real OS cursor of each platform, so the virtual cursor reads as native instead of a demo. */
export const CURSOR_IMAGES: Readonly<Record<Platform, CursorImage>> = {
  windows: { src: cursorWindows, modifier: "pixelated" },
  mac: { src: cursorMac, modifier: "vector" },
  ubuntu: { src: cursorUbuntu, modifier: "vector" },
};

/**
 * Resolves the OS the browser is running on. `navigator.platform` is deprecated and
 * `userAgentData` isn't supported everywhere (no Safari/Firefox), so this falls back through
 * both before guessing from the UA string.
 */
export function detectPlatform(): Platform {
  const { userAgentData } = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };

  const platformString: string = (
    userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent
  ).toLowerCase();

  if (platformString.includes("mac")) return "mac";
  if (platformString.includes("linux")) return "ubuntu";

  return "windows";
}
