import type { CursorHandle } from "@components/Cursor/Cursor";

/**
 * Bridge to the React-owned `Cursor` component — `ThreeScene` attaches the real handle once
 * mounted, via `attachHandle`. `MiddleDragNavigator` calls `show`/`hide`/`setPosition` the same
 * way regardless of whether the handle has attached yet; before it has, those calls are no-ops.
 */
class VirtualCursor {
  private handle: CursorHandle | null = null;

  public attachHandle(handle: CursorHandle): void {
    this.handle = handle;
  }

  public show(x: number, y: number): void {
    this.handle?.show(x, y);
  }

  public hide(): void {
    this.handle?.hide();
  }

  public setPosition(x: number, y: number): void {
    this.handle?.setPosition(x, y);
  }

  public destroy(): void {
    this.handle = null;
  }
}

export default VirtualCursor;
