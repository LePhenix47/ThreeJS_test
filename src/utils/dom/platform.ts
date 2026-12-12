export type Platform = "windows" | "mac" | "ubuntu";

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
