import GUI, { Controller } from "lil-gui";
import Experience from "@modules/webgl/Experience/Experience";
import GUIStateRegistry from "@utils/classes/gui-state-registry";

/**
 * Single source of truth for every input action: its id and the physical combo it's bound to by
 * default. Adding an action means adding one entry here — `InputAction`, `KeyBindingsState` and
 * the debug GUI's fields are all derived from this table instead of being listed again by hand.
 */
const ACTIONS = [
  { id: "ToggleProjection", defaultCombo: "Numpad5" },
  { id: "ViewFront", defaultCombo: "Numpad1" },
  // ? Ctrl+Numpad1/3/7 collide with Firefox's native Ctrl+1..9 tab-switch shortcut, which fires
  // ? on the numpad digits too and wins before this listener ever sees the keydown.
  { id: "ViewBack", defaultCombo: "Shift+Numpad1" },
  { id: "ViewRight", defaultCombo: "Numpad3" },
  { id: "ViewLeft", defaultCombo: "Shift+Numpad3" },
  { id: "ViewTop", defaultCombo: "Numpad7" },
  { id: "ViewBottom", defaultCombo: "Shift+Numpad7" },
  { id: "ToggleWalk", defaultCombo: "Shift+KeyF" },
  { id: "MoveForward", defaultCombo: "KeyW" },
  { id: "MoveBack", defaultCombo: "KeyS" },
  { id: "MoveLeft", defaultCombo: "KeyA" },
  { id: "MoveRight", defaultCombo: "KeyD" },
] as const;

/** `InputAction.ViewFront === "ViewFront"` — an enum-like value generated from {@link ACTIONS}. */
export const InputAction = Object.fromEntries(
  ACTIONS.map(({ id }) => [id, id]),
) as {
  [K in (typeof ACTIONS)[number]["id"]]: K;
};

export type InputAction = (typeof InputAction)[keyof typeof InputAction];

type ActionListener = () => void;

/**
 * One row per `InputAction`, holding the physical combo currently bound to it (`event.code`, or
 * `Ctrl+${event.code}`/`Shift+${event.code}` for a modified combo). Backed by {@link GUIStateRegistry}
 * so it's persisted and user-remappable instead of a hardcoded table.
 */
type KeyBindingsState = Record<InputAction, string>;

/**
 * Single source of truth for every physical-key-to-action mapping in the app, plus the one
 * `keydown`/`keyup` listener pair tracking them. Consumers subscribe to a semantic `InputAction`
 * instead of matching raw `event.code`/modifier combos themselves, so remapping a shortcut means
 * rebinding through the debug GUI instead of hunting through every feature class that reads
 * keyboard input.
 */
class KeyBindings {
  public static instance: KeyBindings | null = null;

  public static readonly CONFIG = {
    guiKey: "key-bindings-gui-state",
    defaultBindings: Object.fromEntries(
      ACTIONS.map(({ id, defaultCombo }) => [id, defaultCombo]),
    ) as KeyBindingsState,
  } as const;

  private readonly listeners = new Map<InputAction, ActionListener>();
  private readonly heldActions = new Set<InputAction>();
  private readonly abortController = new AbortController();

  private comboToAction: Map<string, InputAction>;
  private guiRegistry: GUIStateRegistry<KeyBindingsState> | null = null;
  // ? Set while the debug GUI is waiting for the next keypress to rebind one action; the next
  // ? `keydown` is consumed as the new combo for this field instead of dispatched as an action.
  private rebindingField: InputAction | null = null;

  /** Rebuilds the combo→action lookup from the current state, dropping any unbound ("") fields. */
  private static buildComboMap(
    state: KeyBindingsState,
  ): Map<string, InputAction> {
    const boundEntries = Object.entries(state).filter(
      ([, combo]) => combo !== "",
    ) as Array<[InputAction, string]>;

    return new Map(boundEntries.map(([action, combo]) => [combo, action]));
  }

  /** Label shown on a field's rebind button, e.g. `"ViewFront: Numpad1"`. */
  private static formatLabel(field: InputAction, combo: string): string {
    return `${field}: ${combo || "(unbound)"}`;
  }

  /** Turns a `keydown`/`keyup` event into its composite combo string (`"Ctrl+Numpad1"`, `"KeyW"`, ...). */
  private static resolveCombo(event: KeyboardEvent): string {
    if (event.ctrlKey) return `Ctrl+${event.code}`;
    if (event.shiftKey) return `Shift+${event.code}`;

    return event.code;
  }

  constructor() {
    if (KeyBindings.instance) {
      console.warn(
        "KeyBindings instance already exists, returning existing instance",
      );
      return KeyBindings.instance;
    }
    KeyBindings.instance = this;

    this.comboToAction = KeyBindings.buildComboMap(
      KeyBindings.CONFIG.defaultBindings,
    );

    const { signal } = this.abortController;
    window.addEventListener("keydown", this.onKeyDown, { signal });
    window.addEventListener("keyup", this.onKeyUp, { signal });

    this.setupGui();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.rebindingField) {
      event.preventDefault();
      this.applyRebind(this.rebindingField, KeyBindings.resolveCombo(event));
      return;
    }

    const action = this.comboToAction.get(KeyBindings.resolveCombo(event));
    if (action === undefined) return;

    event.preventDefault();
    // ? Guards against OS key-repeat re-firing a one-shot action (e.g. toggling projection)
    // ? over and over while the key stays physically held down.
    if (this.heldActions.has(action)) return;

    this.heldActions.add(action);
    this.listeners.get(action)?.();
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    const action = this.comboToAction.get(KeyBindings.resolveCombo(event));
    if (action === undefined) return;

    this.heldActions.delete(action);
  };

  /** Registers `listener` to fire once each time `action`'s bound combo goes from released to pressed. */
  public on(action: InputAction, listener: ActionListener): void {
    this.listeners.set(action, listener);
  }

  /** Unregisters whatever listener is currently bound to `action`. */
  public off(action: InputAction): void {
    this.listeners.delete(action);
  }

  /** True while `action`'s bound combo is currently held down. */
  public isHeld(action: InputAction): boolean {
    return this.heldActions.has(action);
  }

  /** Detaches the `keydown`/`keyup` listeners and disposes the debug GUI registry, if any. */
  public destroy(): void {
    this.abortController.abort();
    this.guiRegistry?.dispose();
    KeyBindings.instance = null;
  }

  private get debug() {
    return Experience.instance?.debug;
  }

  /** Builds the "Key Bindings" debug folder, one rebind button per `InputAction`, when debug mode is on. */
  private setupGui(): void {
    const { debug } = this;
    if (!debug?.isActive) return;

    const { guiKey, defaultBindings } = KeyBindings.CONFIG;
    const registry = new GUIStateRegistry<KeyBindingsState>(
      guiKey,
      defaultBindings,
    );
    this.guiRegistry = registry;
    this.comboToAction = KeyBindings.buildComboMap(registry.state);

    const bindingsFolder = debug.gui.addFolder("Key Bindings");
    bindingsFolder.close();

    const fields = Object.keys(defaultBindings) as InputAction[];
    for (const field of fields) {
      this.addRebindControl(bindingsFolder, registry, field);
    }
  }

  /** Adds `field`'s rebind button to `folder` and keeps its label/lookup in sync with the registry. */
  private addRebindControl(
    folder: GUI,
    registry: GUIStateRegistry<KeyBindingsState>,
    field: InputAction,
  ): void {
    const control = { rebind: () => this.startRebind(field, controller) };
    const controller = folder
      .add(control, "rebind")
      .name(KeyBindings.formatLabel(field, registry.state[field]));

    registry.bind(field, (combo) => {
      this.comboToAction = KeyBindings.buildComboMap(registry.state);
      controller.name(KeyBindings.formatLabel(field, combo));
    });
  }

  /** Arms `field` to capture the next keydown as its new combo, flipping the button's label to prompt for it. */
  private startRebind(field: InputAction, controller: Controller): void {
    this.rebindingField = field;
    controller.name(`${field}: press a key...`);
  }

  /** Commits `combo` as `field`'s new binding, clearing it from any other field that held it. */
  private applyRebind(field: InputAction, combo: string): void {
    this.rebindingField = null;
    if (!this.guiRegistry) return;

    const { state } = this.guiRegistry;
    const fields = Object.keys(state) as InputAction[];

    const conflictingField = fields.find(
      (otherField) => otherField !== field && state[otherField] === combo,
    );

    // ? Taking a combo from another action clears that action's binding instead of letting two
    // ? actions silently point at the same key, where only one would ever actually fire.
    if (conflictingField) {
      console.warn(
        `"${combo}" was bound to ${conflictingField}, unbinding it to bind ${field}.`,
      );
      this.guiRegistry.state[conflictingField] = "";
    }

    this.guiRegistry.state[field] = combo;
  }
}

export default KeyBindings;
