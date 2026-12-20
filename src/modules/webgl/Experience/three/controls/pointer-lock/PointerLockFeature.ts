import type { Destroyable } from "@/utils/types/lifecycle.type";

/**
 * Shared Pointer Lock plumbing for `MiddleDragNavigator` and `WalkController`: one lifetime
 * `pointerlockchange` listener, dispatching to `onPointerLockAcquired`/`onPointerLockReleased`
 * hooks a subclass implements, plus a `requestLock` helper for the repeated
 * `requestPointerLock().catch(...)` dance. A subclass still owns its own pending-request state —
 * every subclass's listener fires on every lock change in the document, not just the one it
 * caused, so each hook must check for itself whether the change was actually its own request.
 */
abstract class PointerLockFeature implements Destroyable {
  private readonly lifetimeAbortController = new AbortController();

  protected abstract get domElement(): HTMLElement | SVGElement | null;

  protected abstract onPointerLockAcquired(): void;
  protected abstract onPointerLockReleased(): void;

  protected get lifetimeSignal(): AbortSignal {
    return this.lifetimeAbortController.signal;
  }

  private readonly onPointerLockChange = (): void => {
    const isLocked: boolean = document.pointerLockElement === this.domElement;

    if (isLocked) {
      this.onPointerLockAcquired();
      return;
    }

    this.onPointerLockReleased();
  };

  constructor() {
    document.addEventListener("pointerlockchange", this.onPointerLockChange, {
      signal: this.lifetimeSignal,
    });
  }

  protected requestLock(onDenied: () => void): void {
    this.domElement?.requestPointerLock()?.catch(() => {
      console.warn(
        `${this.constructor.name}: pointer lock request was denied.`,
      );
      onDenied();
    });
  }

  public destroy(): void {
    this.lifetimeAbortController.abort();
  }
}

export default PointerLockFeature;
