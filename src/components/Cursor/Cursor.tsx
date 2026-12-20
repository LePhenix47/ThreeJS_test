import { JSX, useImperativeHandle, useRef } from "react";

import { CURSOR_IMAGES, detectPlatform } from "@lib/blender-controls";
import type { CursorImage, VirtualCursorHandle } from "@lib/blender-controls";

export type CursorHandle = VirtualCursorHandle;

type CursorProps = {
  ref?: React.Ref<CursorHandle>;
};

// * Same for the whole session, so there's no need to redetect it per instance.
const { src, modifier }: CursorImage = CURSOR_IMAGES[detectPlatform()];

/**
 * React twin of the lib's built-in virtual cursor: stands in for the OS cursor that Pointer Lock
 * hides, so the wrap-around drag has something visible. Same image and `bc-cursor` classes, styled
 * by `blender-controls.css`.
 */
function Cursor({ ref }: CursorProps): JSX.Element {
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

  return (
    <img
      ref={elementRef}
      className={`bc-cursor bc-cursor--${modifier}`}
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
