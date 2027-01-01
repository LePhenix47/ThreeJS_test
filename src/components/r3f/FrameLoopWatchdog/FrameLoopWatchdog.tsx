import { useEffect } from "react";

import { addAfterEffect, addEffect, useThree } from "@react-three/fiber";
import { useErrorBoundary } from "react-error-boundary";

/*
  ? R3F schedules the next frame before running the useFrame callbacks, so a callback that throws
  ? throws again on every frame. R3F runs its global effects before and after each frame, and a
  ? throw skips the "after" ones: a frame that starts while the previous one never finished means
  ? that one threw. Then this stops the loop and shows the error boundary.
  ? R3F's loop itself stays untouched: frameloop, invalidate() and the clock work as documented.
*/
function FrameLoopWatchdog() {
  const setFrameloop = useThree(({ setFrameloop }) => setFrameloop);
  const { showBoundary } = useErrorBoundary();

  useEffect(() => {
    let hasUnfinishedFrame: boolean = false;

    const unsubscribeBefore = addEffect(() => {
      if (hasUnfinishedFrame) {
        setFrameloop("never");
        showBoundary(new Error("A frame threw, the frame loop is stopped. The original error is logged above."));
        return;
      }

      hasUnfinishedFrame = true;
    });

    const unsubscribeAfter = addAfterEffect(() => {
      hasUnfinishedFrame = false;
    });

    return () => {
      unsubscribeBefore();
      unsubscribeAfter();
    };
  }, [setFrameloop, showBoundary]);

  return null;
}

export default FrameLoopWatchdog;
