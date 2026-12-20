import type GUI from "lil-gui";
import type { Controller } from "lil-gui";

import type {
  BlenderAction,
  BlenderControls,
  Bindings,
} from "@lib/blender-controls";
import GUIStateRegistry from "@utils/classes/gui-state-registry";
import type { Destroyable } from "@utils/types/lifecycle.type";

/**
 * Debug GUI folder to rebind the controls' keys, one button per action. Saves the bindings
 * through `GUIStateRegistry`, so they survive reloads.
 */
class KeyBindingsGui implements Destroyable {
  public static readonly CONFIG = {
    guiKey: "blender-key-bindings-gui-state",
  } as const;

  private readonly registry: GUIStateRegistry<Bindings>;

  /** Label shown on an action's rebind button, e.g. `"viewFront: Numpad1"`. */
  private static formatLabel(action: BlenderAction, combo: string): string {
    return `${action}: ${combo || "(unbound)"}`;
  }

  constructor(
    private readonly controls: BlenderControls,
    gui: GUI,
  ) {
    const { guiKey } = KeyBindingsGui.CONFIG;
    this.registry = new GUIStateRegistry<Bindings>(guiKey, controls.getBindings());

    // ? Saved bindings were conflict-free when saved, so they're restored as they are.
    controls.setBindings(this.registry.state);

    const folder: GUI = gui.addFolder("Key Bindings");
    folder.close();

    const actions = Object.keys(this.registry.state) as BlenderAction[];
    for (const action of actions) {
      this.addRebindControl(folder, action);
    }
  }

  /** Adds `action`'s rebind button, its label follows the saved combo. */
  private addRebindControl(folder: GUI, action: BlenderAction): void {
    const control = { rebind: () => this.startRebind(action, controller) };
    const controller: Controller = folder.add(control, "rebind");

    this.registry.bind(action, (combo) => {
      controller.name(KeyBindingsGui.formatLabel(action, combo));
    });
  }

  /** Waits for the next combo the user presses, then binds it to `action`. */
  private startRebind(action: BlenderAction, controller: Controller): void {
    controller.name(`${action}: press a key or modifiers...`);
    this.controls.captureNextCombo((combo) => this.applyRebind(action, combo));
  }

  private applyRebind(action: BlenderAction, combo: string): void {
    const unboundAction: BlenderAction | null = this.controls.setBinding(action, combo);

    // ? The controls already unbound it, this saves it and updates that action's button too.
    if (unboundAction) {
      console.warn(`"${combo}" was bound to ${unboundAction}, unbinding it to bind ${action}.`);
      this.registry.state[unboundAction] = "";
    }

    this.registry.state[action] = combo;
  }

  public destroy(): void {
    this.registry.dispose();
  }
}

export default KeyBindingsGui;
