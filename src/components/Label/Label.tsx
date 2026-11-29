import { JSX, useImperativeHandle, useRef } from "react";

import "./Label.scss";

export type LabelHandle = {
  setScreenPosition: (x: number, y: number, visible: boolean) => void;
};

type LabelProps = {
  ref?: React.Ref<LabelHandle>;
  children: React.ReactNode;
  nthLabel: number;
};

function Label({ ref, children, nthLabel }: LabelProps): JSX.Element {
  const elementRef = useRef<HTMLElement>(null);

  useImperativeHandle(ref, () => ({
    setScreenPosition: (x, y, visible) => {
      const element: HTMLElement | null = elementRef.current;
      if (!element) return;

      element.style.setProperty("--_x", `${x}px`);
      element.style.setProperty("--_y", `${y}px`);

      element.classList.toggle("label--hidden", !visible);
    },
  }));

  return (
    <figure ref={elementRef} className="label label--hidden">
      {/* {
        React.Children.map(child, ()=>{

        })
      } */}
      <span className="label__marker square">{nthLabel}</span>
      <figcaption className="label__caption">
        <p className="label__caption-text">{children}</p>
      </figcaption>
    </figure>
  );
}

export default Label;
