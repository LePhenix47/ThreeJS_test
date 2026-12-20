import { ChangeEvent, JSX, useEffect, useState } from "react";

import { detectPlatform } from "@lib/blender-controls";
import type {
  BlenderAction,
  BlenderControls,
  BlenderControlsSettings,
  Platform,
} from "@lib/blender-controls";

import "./ControlsPanel.scss";

type NumericGroup = "snap" | "walk" | "drag";

// ? One entry per numeric setting, typed so `key` can only be a field of its own `group`.
type NumberField = {
  [Group in NumericGroup]: {
    group: Group;
    key: keyof BlenderControlsSettings[Group];
    label: string;
    step: number;
  };
}[NumericGroup];

export type CursorImages = Partial<Record<Platform, string>>;

type ControlsPanelProps = {
  controls: BlenderControls;
  cursorImages: CursorImages;
  onCursorImagesChange: (images: CursorImages) => void;
};

const PLATFORMS: readonly Platform[] = ["windows", "mac", "ubuntu"];

// * Same for the whole session, only used to mark which row shows on this machine.
const currentPlatform: Platform = detectPlatform();

type CursorStyleField = {
  variable: string;
  label: string;
  unit: "px" | "";
  step: number;
  initialValue: number;
};

// ? Written as CSS variables on the root, so they reach whichever cursor is shown.
const CURSOR_STYLE_FIELDS: readonly CursorStyleField[] = [
  { variable: "--bc-cursor-hotspot-x", label: "Hotspot X (px)", unit: "px", step: 1, initialValue: 0 },
  { variable: "--bc-cursor-hotspot-y", label: "Hotspot Y (px)", unit: "px", step: 1, initialValue: 0 },
  { variable: "--bc-cursor-scale", label: "Scale", unit: "", step: 0.1, initialValue: 1 },
];

const NUMBER_FIELDS: readonly NumberField[] = [
  { group: "snap", key: "duration", label: "Snap duration (s)", step: 0.05 },
  { group: "snap", key: "orbitStepDeg", label: "Numpad orbit step (°)", step: 1 },
  { group: "walk", key: "speed", label: "Walk speed", step: 0.5 },
  { group: "walk", key: "speedStep", label: "Walk speed step", step: 0.05 },
  {
    group: "walk",
    key: "lookSensitivity",
    label: "Look sensitivity",
    step: 0.0005,
  },
  { group: "drag", key: "zoomSensitivity", label: "Zoom drag", step: 0.01 },
  { group: "drag", key: "dollySensitivity", label: "Dolly drag", step: 0.0005 },
];

/**
 * Test panel for the lib: edits `controls.settings` and the key bindings live. Nothing is saved,
 * a reload brings back the defaults.
 */
function ControlsPanel({
  controls,
  cursorImages,
  onCursorImagesChange,
}: ControlsPanelProps): JSX.Element {
  // ? The controls own the values, this only re-renders after they change.
  const [, setRevision] = useState<number>(0);
  const [capturingAction, setCapturingAction] = useState<BlenderAction | null>(
    null,
  );
  const [cursorStyle, setCursorStyle] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      CURSOR_STYLE_FIELDS.map(({ variable, initialValue }) => [variable, initialValue]),
    ),
  );

  // ? Numpad +/- change the walk speed during a walk, so re-read it once the walk ends.
  useEffect(() => {
    function handleWalkEnd(): void {
      setRevision((revision) => revision + 1);
    }

    controls.addEventListener("walkend", handleWalkEnd);
    return () => {
      controls.removeEventListener("walkend", handleWalkEnd);
    };
  }, [controls]);

  // ? Nothing is saved: closing the panel puts the stylesheet's values back.
  useEffect(() => {
    const { style } = document.documentElement;

    return () => {
      for (const { variable } of CURSOR_STYLE_FIELDS) style.removeProperty(variable);
    };
  }, []);

  const { settings } = controls;
  const bindings = controls.getBindings();
  const actions = Object.keys(bindings) as BlenderAction[];

  function rerender(): void {
    setRevision((revision) => revision + 1);
  }

  function handleNumberChange(
    { group, key }: NumberField,
    { currentTarget }: ChangeEvent<HTMLInputElement>,
  ): void {
    const { valueAsNumber } = currentTarget;
    if (Number.isNaN(valueAsNumber)) return;

    // ? Every field of these groups is a number, `NumberField` already ties `key` to `group`.
    (settings[group] as Record<string, number>)[key] = valueAsNumber;
    rerender();
  }

  function handleAutoPerspectiveChange({
    currentTarget,
  }: ChangeEvent<HTMLInputElement>): void {
    settings.autoPerspective = currentTarget.checked;
    rerender();
  }

  function handleRebind(action: BlenderAction): void {
    setCapturingAction(action);
    controls.captureNextCombo((combo) => {
      controls.setBinding(action, combo);
      setCapturingAction(null);
    });
  }

  function handleUnbind(action: BlenderAction): void {
    controls.setBinding(action, "");
    rerender();
  }

  function setCursorImage(platform: Platform, src: string): void {
    // ? Object URLs from the file picker hold the file in memory until revoked.
    const previousSrc: string | undefined = cursorImages[platform];
    if (previousSrc?.startsWith("blob:")) URL.revokeObjectURL(previousSrc);

    const nextImages: CursorImages = { ...cursorImages, [platform]: src };
    if (!src) delete nextImages[platform];

    onCursorImagesChange(nextImages);
  }

  function handleCursorFileChange(
    platform: Platform,
    { currentTarget }: ChangeEvent<HTMLInputElement>,
  ): void {
    const file: File | undefined = currentTarget.files?.[0];
    if (!file) return;

    setCursorImage(platform, URL.createObjectURL(file));
    // ? Lets the same file be picked again after clearing it.
    currentTarget.value = "";
  }

  function handleCursorStyleChange(
    { variable, unit }: CursorStyleField,
    { currentTarget }: ChangeEvent<HTMLInputElement>,
  ): void {
    const { valueAsNumber } = currentTarget;
    if (Number.isNaN(valueAsNumber)) return;

    document.documentElement.style.setProperty(variable, `${valueAsNumber}${unit}`);
    setCursorStyle((previous) => ({ ...previous, [variable]: valueAsNumber }));
  }

  function readNumber({ group, key }: NumberField): number {
    return (settings[group] as Record<string, number>)[key];
  }

  return (
    <details className="controls-panel">
      <summary className="controls-panel__title">Blender controls</summary>

      <section className="controls-panel__section">
        <h3 className="controls-panel__heading">Settings</h3>

        <ul>
          {NUMBER_FIELDS.map((field, i) => {
            const { group, key, label, step } = field;

            const labelKeyId = `${group}-${key}`;
            return (
              <li key={labelKeyId} className="controls-panel__row">
                <label htmlFor={labelKeyId}>
                  <span className="controls-panel__label">{label}</span>
                </label>

                <input
                  id={labelKeyId}
                  className="controls-panel__input"
                  type="number"
                  min={0}
                  step={step}
                  value={readNumber(field)}
                  onChange={(event) => handleNumberChange(field, event)}
                />
              </li>
            );
          })}
        </ul>

        <label className="controls-panel__row">
          <span className="controls-panel__label">Auto perspective</span>
          <input
            type="checkbox"
            checked={settings.autoPerspective}
            onChange={handleAutoPerspectiveChange}
          />
        </label>
      </section>

      <section className="controls-panel__section">
        <h3 className="controls-panel__heading">Key bindings</h3>

        <ul>
          {actions.map((action, i) => {
            const isCapturing: boolean = capturingAction === action;

            const bindingActionKey: string = bindings[action] || "(unbound)";
            const comboLabel: string = isCapturing
              ? "Press a key..."
              : bindingActionKey;

            return (
              <li key={action} className="controls-panel__row">
                <span className="controls-panel__label">{action}</span>
                <button
                  type="button"
                  className={`controls-panel__combo ${isCapturing ? "controls-panel__combo--capturing" : ""}`}
                  onClick={() => handleRebind(action)}
                >
                  {comboLabel}
                </button>
                <button
                  type="button"
                  className="controls-panel__unbind"
                  aria-label={`Unbind ${action}`}
                  onClick={() => handleUnbind(action)}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="controls-panel__section">
        <h3 className="controls-panel__heading">Cursor image</h3>

        <ul>
          {PLATFORMS.map((platform) => {
            const inputId: string = `cursor-image-${platform}`;
            const platformLabel: string =
              platform === currentPlatform ? `${platform} (this OS)` : platform;

            return (
              <li key={platform} className="controls-panel__row">
                <label htmlFor={inputId} className="controls-panel__label">
                  {platformLabel}
                </label>
                <input
                  id={inputId}
                  className="controls-panel__input"
                  type="text"
                  placeholder="Built-in"
                  value={cursorImages[platform] ?? ""}
                  onChange={({ currentTarget }) =>
                    setCursorImage(platform, currentTarget.value.trim())
                  }
                />
                <label className="controls-panel__file">
                  File
                  <input
                    className="controls-panel__file-input"
                    type="file"
                    accept="image/*"
                    onChange={(event) =>
                      handleCursorFileChange(platform, event)
                    }
                  />
                </label>
                <button
                  type="button"
                  className="controls-panel__unbind"
                  aria-label={`Reset ${platform} cursor`}
                  onClick={() => setCursorImage(platform, "")}
                >
                  ×
                </button>
              </li>
            );
          })}

          {CURSOR_STYLE_FIELDS.map((field) => {
            const { variable, label, step } = field;

            return (
              <li key={variable} className="controls-panel__row">
                <label htmlFor={variable} className="controls-panel__label">
                  {label}
                </label>
                <input
                  id={variable}
                  className="controls-panel__input"
                  type="number"
                  step={step}
                  value={cursorStyle[variable]}
                  onChange={(event) => handleCursorStyleChange(field, event)}
                />
              </li>
            );
          })}
        </ul>
      </section>
    </details>
  );
}

export default ControlsPanel;
