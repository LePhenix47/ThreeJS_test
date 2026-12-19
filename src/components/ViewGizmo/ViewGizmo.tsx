import { JSX, useImperativeHandle, useRef } from "react";
import { Quaternion, Vector3 } from "three";

import { InputAction } from "@utils/classes/key-bindings";

import "./ViewGizmo.scss";

export type ViewGizmoHandle = {
  setOrientation: (cameraQuaternion: Quaternion) => void;
};

type ViewGizmoProps = {
  ref?: React.Ref<ViewGizmoHandle>;
  onSelect: (action: InputAction) => void;
};

type GizmoAxis = {
  id: string;
  axis: "x" | "y" | "z";
  direction: Vector3;
  action: InputAction;
  isPositive: boolean;
};

// ? Clicking a bubble looks *from* that axis toward the origin, same as Blender, so +Z (camera on
// ? +Z) is the front view, matching `AxisViewSnapper`'s azimuth 0.
const GIZMO_AXES: readonly GizmoAxis[] = [
  { id: "+x", axis: "x", direction: new Vector3(1, 0, 0), action: InputAction.ViewRight, isPositive: true },
  { id: "-x", axis: "x", direction: new Vector3(-1, 0, 0), action: InputAction.ViewLeft, isPositive: false },
  { id: "+y", axis: "y", direction: new Vector3(0, 1, 0), action: InputAction.ViewTop, isPositive: true },
  { id: "-y", axis: "y", direction: new Vector3(0, -1, 0), action: InputAction.ViewBottom, isPositive: false },
  { id: "+z", axis: "z", direction: new Vector3(0, 0, 1), action: InputAction.ViewFront, isPositive: true },
  { id: "-z", axis: "z", direction: new Vector3(0, 0, -1), action: InputAction.ViewBack, isPositive: false },
];

// * Reused every frame instead of allocating 6 vectors per `setOrientation` call.
const inverseCameraRotation = new Quaternion();
const viewDirection = new Vector3();

/**
 * Blender-style navigation gizmo: one bubble per axis direction, drawn orthographically from the
 * camera's orientation. JS only hands each axis its view-space direction, ViewGizmo.scss turns
 * that into position, line, stacking and depth fade.
 */
function ViewGizmo({ ref, onSelect }: ViewGizmoProps): JSX.Element {
  const axisElementsRef = useRef(new Map<string, HTMLDivElement>());

  useImperativeHandle(ref, () => ({
    setOrientation: (cameraQuaternion) => {
      const { current: axisElements } = axisElementsRef;
      inverseCameraRotation.copy(cameraQuaternion).invert();

      for (const { id, direction } of GIZMO_AXES) {
        const element: HTMLDivElement | undefined = axisElements.get(id);
        if (!element) continue;

        const { x, y, z } = viewDirection
          .copy(direction)
          .applyQuaternion(inverseCameraRotation);

        element.style.setProperty("--_x", `${x}`);
        element.style.setProperty("--_y", `${y}`);
        element.style.setProperty("--_z", `${z}`);
      }
    },
  }));

  return (
    <div className="view-gizmo square">
      {GIZMO_AXES.map(({ id, axis, action, isPositive }) => (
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
          className={`view-gizmo__axis view-gizmo__axis--${axis}`}
        >
          {isPositive && <span className="view-gizmo__line" />}
          <button
            type="button"
            className={`view-gizmo__bubble ${isPositive ? "" : "view-gizmo__bubble--negative"}`}
            aria-label={`View from ${id.toUpperCase()}`}
            onClick={() => onSelect(action)}
          >
            {`${isPositive ? "" : "-"}${axis.toUpperCase()}`}
          </button>
        </div>
      ))}
    </div>
  );
}

export default ViewGizmo;
