/** Haptics stub: no haptics library is installed, so these are honest no-ops.
 *  Kept as a seam so a real implementation can drop in without call-site changes. */
export const Haptics = {
  notificationAsync: async (_type?: number): Promise<void> => undefined,
  impactAsync: async (_style?: number): Promise<void> => undefined,
  NotificationFeedbackType: { Success: 1, Warning: 2, Error: 3 },
  ImpactFeedbackStyle: { Light: 1, Medium: 2, Heavy: 3 },
};
