import type { VirtualCursorHandle } from "../types";
import DomVirtualCursor from "./DomVirtualCursor";

/**
 * Routes the drag's cursor calls to one cursor: an attached one (e.g. a React component) if any, else the
 * built-in one, created on first use. With the built-in disabled and nothing attached, calls do nothing.
 */
class CursorSwitch {
  private attachedHandle: VirtualCursorHandle | null = null;
  private builtIn: DomVirtualCursor | null = null;

  // ? `{ src }` swaps the built-in image, `false` turns the built-in off.
  constructor(private readonly builtInOption: boolean | { src: string }) {}

  /** Uses `handle` instead of the built-in cursor from now on. */
  public attach(handle: VirtualCursorHandle): void {
    this.builtIn?.destroy();
    this.builtIn = null;
    this.attachedHandle = handle;
  }

  public show(x: number, y: number): void {
    this.getTarget()?.show(x, y);
  }

  public hide(): void {
    (this.attachedHandle ?? this.builtIn)?.hide();
  }

  public setPosition(x: number, y: number): void {
    this.getTarget()?.setPosition(x, y);
  }

  public destroy(): void {
    this.builtIn?.destroy();
    this.builtIn = null;
    this.attachedHandle = null;
  }

  private getTarget(): VirtualCursorHandle | null {
    if (this.attachedHandle) return this.attachedHandle;
    const { builtInOption } = this;
    if (!builtInOption) return null;

    this.builtIn ??= new DomVirtualCursor(
      builtInOption === true ? undefined : builtInOption.src,
    );
    return this.builtIn;
  }
}

export default CursorSwitch;
