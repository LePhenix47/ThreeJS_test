import { JSX, useImperativeHandle, useRef } from "react";

import "./NameTagLabel.scss";

export type NameTagLabelHandle = {
  getElement: () => HTMLElement | null;
  setTransform: (transform: string, visible: boolean) => void;
};

type NameTagLabelProps = {
  ref?: React.Ref<NameTagLabelHandle>;
  children: React.ReactNode;
};

/**
 * Renders the owner-name text. `NameTag` reads `getElement()` once, to measure the rendered
 * footprint, then drives `transform: matrix3d(...)` every frame through `setTransform` — same
 * shape as `Label`'s `setScreenPosition`, so the DOM write stays inside this component.
 */
function NameTagLabel({ ref, children }: NameTagLabelProps): JSX.Element {
  const elementRef = useRef<HTMLParagraphElement>(null);

  useImperativeHandle(ref, () => ({
    getElement: () => elementRef.current,
    setTransform: (transform, visible) => {
      const element: HTMLElement | null = elementRef.current;
      if (!element) return;

      element.style.setProperty("--_transform", transform);
      element.classList.toggle("name-tag-label--hidden", !visible);
    },
  }));

  return (
    <p ref={elementRef} className="name-tag-label name-tag-label--hidden">
      {children}
    </p>
  );
}

export default NameTagLabel;
