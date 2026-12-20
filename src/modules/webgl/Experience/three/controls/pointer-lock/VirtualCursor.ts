import type { CursorHandle } from "@components/Cursor/Cursor";

/**
 * Talks to the React `Cursor` component through its handle, which `ThreeScene` attaches once
 * mounted. Calls before that do nothing.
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
