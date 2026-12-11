import { useEffect, useState } from 'react';
import { Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

/**
 * Motion tokens (Material 3 "emphasized"): overlays decelerate in and accelerate out, with no
 * overshoot, so a sheet stops exactly at its resting place instead of bouncing past it.
 */
export const MOTION_ENTER = { duration: 340, easing: Easing.bezier(0.05, 0.7, 0.1, 1) } as const;
export const MOTION_EXIT = { duration: 210, easing: Easing.bezier(0.3, 0, 0.8, 0.15) } as const;

/**
 * Keeps an overlay mounted while it animates out. `progress` runs 0 → 1 on open and back to 0 on
 * close; `mounted` turns false only once the exit animation has finished.
 */
export function usePresence(visible: boolean): { mounted: boolean; progress: SharedValue<number> } {
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  // Mount in the same render that opens, so the first frame is already the start of the animation.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      progress.set(withTiming(1, MOTION_ENTER));
      return;
    }
    progress.set(withTiming(0, MOTION_EXIT));
    const id = setTimeout(() => setMounted(false), MOTION_EXIT.duration + 20);
    return () => clearTimeout(id);
  }, [visible, progress]);

  return { mounted, progress };
}
