import { JSX, useImperativeHandle, useRef } from "react";
import { Quaternion, Vector3 } from "three";

import BlenderOrbitControls from "@modules/webgl/Experience/three/controls/BlenderOrbitControls";
import { InputAction } from "@utils/classes/key-bindings";

import "./ViewGizmo.scss";

export type ViewGizmoHandle = {
  /** Rotates the gizmo to match the camera, call it every frame. */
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
  {
    id: "+x",
    axis: "x",
    direction: new Vector3(1, 0, 0),
    action: InputAction.ViewRight,
    isPositive: true,
  },
  {
    id: "-x",
    axis: "x",
    direction: new Vector3(-1, 0, 0),
    action: InputAction.ViewLeft,
    isPositive: false,
  },
  {
    id: "+y",
    axis: "y",
    direction: new Vector3(0, 1, 0),
    action: InputAction.ViewTop,
    isPositive: true,
  },
  {
    id: "-y",
    axis: "y",
    direction: new Vector3(0, -1, 0),
    action: InputAction.ViewBottom,
    isPositive: false,
  },
  {
    id: "+z",
    axis: "z",
    direction: new Vector3(0, 0, 1),
    action: InputAction.ViewFront,
    isPositive: true,
  },
  {
    id: "-z",
    axis: "z",
    direction: new Vector3(0, 0, -1),
    action: InputAction.ViewBack,
    isPositive: false,
  },
];

const inverseCameraRotation = new Quaternion();
const viewDirection = new Vector3();

/** Blender-style navigation gizmo. JS hands each axis its view-space direction, the SCSS draws it. */
function ViewGizmo({ ref, onSelect }: ViewGizmoProps): JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);
  const axisElementsRef = useRef(new Map<string, HTMLDivElement>());
  const facingIdRef = useRef<string | null>(null);

  useImperativeHandle(ref, () => ({
    setOrientation: (cameraQuaternion) => {
      const { current: axisElements } = axisElementsRef;
      const { axisAlignedThreshold } = BlenderOrbitControls.CONFIG;
      inverseCameraRotation.copy(cameraQuaternion).invert();

      facingIdRef.current = null;
      for (const { id, direction } of GIZMO_AXES) {
        const element: HTMLDivElement | undefined = axisElements.get(id);
        if (!element) continue;

        const { x, y, z } = viewDirection
          .copy(direction)
          .applyQuaternion(inverseCameraRotation);

        element.style.setProperty("--_x", `${x}`);
        element.style.setProperty("--_y", `${y}`);
        element.style.setProperty("--_z", `${z}`);

        const isFacing: boolean = z > axisAlignedThreshold;
        if (isFacing) facingIdRef.current = id;

        element.classList.toggle("view-gizmo__axis--facing", isFacing);
        element.classList.toggle(
          "view-gizmo__axis--behind",
          z < -axisAlignedThreshold,
        );
      }

      rootRef.current?.classList.toggle(
        "view-gizmo--aligned",
        facingIdRef.current !== null,
      );
    },
  }));

  function handleSelect({ id, axis, isPositive, action }: GizmoAxis): void {
    if (id !== facingIdRef.current) {
      onSelect(action);
      return;
    }

    // ? Re-clicking the axis the view is aligned to flips to the opposite side, like Blender.
    const opposite: GizmoAxis | undefined = GIZMO_AXES.find(
      (other) => other.axis === axis && other.isPositive !== isPositive,
    );
    if (!opposite) return;

    onSelect(opposite.action);
  }

  return (
    <div ref={rootRef} className="view-gizmo square">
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
            className={`view-gizmo__axis view-gizmo__axis--${axis}`}
          >
            <span
              className={`view-gizmo__line ${isPositive ? "" : "view-gizmo__line--negative"}`}
            />
            <button
              type="button"
              className={`view-gizmo__bubble ${isPositive ? "" : "view-gizmo__bubble--negative"}`}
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
