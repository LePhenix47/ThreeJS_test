import { JSX, useImperativeHandle, useRef } from "react";

import "./NameTagLabel.scss";

export type NameTagLabelHandle = {
  getElement: () => HTMLElement | null;
};

type NameTagLabelProps = {
  ref?: React.Ref<NameTagLabelHandle>;
  children: React.ReactNode;
};

/**
 * Renders the owner-name text. `NameTag` drives `transform: matrix3d(...)` on this element
 * directly every frame (not a screen-position setter) — stays exactly where React put it in
 * the DOM, only a way to hand the raw node over, once, after mount.
 */
function NameTagLabel({ ref, children }: NameTagLabelProps): JSX.Element {
  const elementRef = useRef<HTMLParagraphElement>(null);

  useImperativeHandle(ref, () => ({
    getElement: () => elementRef.current,
  }));

  return (
    <p ref={elementRef} className="name-tag-label">
      {children}
    </p>
  );
}

export default NameTagLabel;
