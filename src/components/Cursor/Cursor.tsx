import { JSX, useImperativeHandle, useRef } from "react";

import { resolveCursorImage } from "@lib/blender-controls";
import type { CursorImageSource, VirtualCursorHandle } from "@lib/blender-controls";

export type CursorHandle = VirtualCursorHandle;

type CursorProps = {
  ref?: React.Ref<CursorHandle>;
  /** Custom image: one URL for every OS, or one per OS. Leave it out for the OS-looking cursor. */
  src?: CursorImageSource;
};

/**
 * React twin of the lib's built-in virtual cursor: stands in for the OS cursor that Pointer Lock
 * hides, so the wrap-around drag has something visible. Same image and `bc-cursor` classes, styled
 * by `blender-controls.css`.
 */
function Cursor({ ref, src: customSrc }: CursorProps): JSX.Element {
  const elementRef = useRef<HTMLImageElement>(null);

  useImperativeHandle(ref, () => ({
    show: (x, y) => {
      const { current: element } = elementRef;
      if (!element) return;

      element.hidden = false;
      setCursorPosition(element, x, y);
    },
    hide: () => {
      const { current: element } = elementRef;
      if (!element) return;

      element.hidden = true;
    },
    setPosition: (x, y) => {
      const { current: element } = elementRef;
      if (!element) return;

      setCursorPosition(element, x, y);
    },
  }));

  const { src, modifier } = resolveCursorImage(customSrc);
  const modifierClass: string = modifier ? `bc-cursor--${modifier}` : "";

  return (
    <img
      ref={elementRef}
      className={`bc-cursor ${modifierClass}`}
      src={src}
      alt=""
      hidden
    />
  );
}

function setCursorPosition(element: HTMLImageElement, x: number, y: number): void {
  const { style } = element;
  style.setProperty("--bc-cursor-x", `${x}px`);
  style.setProperty("--bc-cursor-y", `${y}px`);
}

export default Cursor;
