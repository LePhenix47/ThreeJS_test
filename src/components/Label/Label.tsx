import { JSX, useImperativeHandle, useRef } from "react";

import "./Label.scss";

export type LabelHandle = {
  setScreenPosition: (x: number, y: number, visible: boolean) => void;
};

type LabelProps = {
  ref?: React.Ref<LabelHandle>;
  children: React.ReactNode;
};

function Label({ ref, children }: LabelProps): JSX.Element {
  const elementRef = useRef<HTMLParagraphElement>(null);

  useImperativeHandle(ref, () => ({
    setScreenPosition: (x, y, visible) => {
      const element: HTMLParagraphElement | null = elementRef.current;
      if (!element) return;

      element.style.setProperty("--_x", `${x}px`);
      element.style.setProperty("--_y", `${y}px`);

      element.classList.toggle("label--hidden", !visible);
    },
  }));

  return (
    <p ref={elementRef} className="label label--hidden">
      {children}
    </p>
  );
}

export default Label;
