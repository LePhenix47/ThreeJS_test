import { JSX, useImperativeHandle, useRef } from "react";

import {
  GIZMO_AXES,
  projectGizmoAxes,
  resolveGizmoClick,
} from "@lib/blender-controls";
import type {
  AxisViewName,
  GizmoAxis,
  GizmoAxisId,
  ViewGizmoHandle,
} from "@lib/blender-controls";

export type { ViewGizmoHandle };

type ViewGizmoProps = {
  ref?: React.Ref<ViewGizmoHandle>;
  onSelect: (view: AxisViewName) => void;
};

/**
 * React twin of the lib's vanilla `ViewGizmo`: same `bc-gizmo` markup, styled by
 * `blender-controls.css` and themed through its `--bc-*` variables.
 */
function ViewGizmo({ ref, onSelect }: ViewGizmoProps): JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);
  const axisElementsRef = useRef(new Map<GizmoAxisId, HTMLDivElement>());
  const facingIdRef = useRef<GizmoAxisId | null>(null);

  useImperativeHandle(ref, () => ({
    setOrientation: (cameraQuaternion) => {
      const { current: axisElements } = axisElementsRef;

      facingIdRef.current = null;
      for (const { gizmoAxis, x, y, z, isFacing, isBehind } of projectGizmoAxes(
        cameraQuaternion,
      )) {
        const element: HTMLDivElement | undefined = axisElements.get(gizmoAxis.id);
        if (!element) continue;

        element.style.setProperty("--_x", `${x}`);
        element.style.setProperty("--_y", `${y}`);
        element.style.setProperty("--_z", `${z}`);
        element.classList.toggle("bc-gizmo__axis--facing", isFacing);
        element.classList.toggle("bc-gizmo__axis--behind", isBehind);

        if (isFacing) facingIdRef.current = gizmoAxis.id;
      }

      rootRef.current?.classList.toggle(
        "bc-gizmo--aligned",
        facingIdRef.current !== null,
      );
    },
  }));

  function handleSelect(gizmoAxis: GizmoAxis): void {
    onSelect(resolveGizmoClick(gizmoAxis, facingIdRef.current));
  }

  return (
    <div ref={rootRef} className="bc-gizmo">
      {GIZMO_AXES.map((gizmoAxis) => {
        const { id, axis, isPositive } = gizmoAxis;

        return (
          <div
            key={id}
            ref={(element) => {
              if (!element) return;

              const { current: axisElements } = axisElementsRef;
              axisElements.set(id, element);
              return () => {
                axisElements.delete(id);
              };
            }}
            className={`bc-gizmo__axis bc-gizmo__axis--${axis}`}
          >
            <span
              className={`bc-gizmo__line ${isPositive ? "" : "bc-gizmo__line--negative"}`}
            />
            <button
              type="button"
              className={`bc-gizmo__bubble ${isPositive ? "" : "bc-gizmo__bubble--negative"}`}
              aria-label={`View from ${id.toUpperCase()}`}
              onClick={() => handleSelect(gizmoAxis)}
            >
              {`${isPositive ? "" : "-"}${axis.toUpperCase()}`}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ViewGizmo;
