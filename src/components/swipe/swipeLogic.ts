import { MatchStatus, SwipeAction } from '../../types/api';

/**
 * Pure swipe-deck physics decisions (unit-tested in __tests__/swipe.test.ts).
 * Functions carry the reanimated 'worklet' directive so the gesture handler
 * can call them on the UI thread; in Jest the directive is a harmless string.
 */

export const SWIPE = {
  /** Horizontal drag (px) that commits like/pass on release. */
  thresholdX: 104,
  /** Upward drag (px) that commits super-like. */
  thresholdY: 92,
  /** Fling velocity (px/s) that commits even from a short drag. */
  flingVelocityX: 820,
  flingVelocityY: 880,
  /** A fling still needs this much travel so a jittery tap never commits. */
  flingMinTravel: 26,
  /** Stamp fully visible by this drag distance. */
  stampFullAt: 92,
  maxRotationDeg: 13,
} as const;

export type DeckAction = SwipeAction;

/**
 * Decide the committed action from drag + release velocity, or null to
 * spring back. Vertical super-like wins only when the drag is dominantly
 * upward, so a diagonal like never becomes a super-like by accident.
 */
export const decideSwipe = (
  dx: number,
  dy: number,
  velocityX: number,
  velocityY: number,
): DeckAction | null => {
  'worklet';
  const absX = Math.abs(dx);
  const upTravel = -dy;
  const dominantlyUp = upTravel > absX * 0.9;
  if (dominantlyUp && (upTravel >= SWIPE.thresholdY || (velocityY <= -SWIPE.flingVelocityY && upTravel >= SWIPE.flingMinTravel))) {
    return 'super_like';
  }
  if (dx >= SWIPE.thresholdX || (velocityX >= SWIPE.flingVelocityX && dx >= SWIPE.flingMinTravel)) {
    return 'like';
  }
  if (dx <= -SWIPE.thresholdX || (velocityX <= -SWIPE.flingVelocityX && dx <= -SWIPE.flingMinTravel)) {
    return 'pass';
  }
  return null;
};

/** 0..1 stamp visibility for each action at the current drag offset. */
export const stampOpacity = (action: DeckAction, dx: number, dy: number): number => {
  'worklet';
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  if (action === 'like') {
    return clamp01(dx / SWIPE.stampFullAt);
  }
  if (action === 'pass') {
    return clamp01(-dx / SWIPE.stampFullAt);
  }
  // Super stamp fades in on upward drag, out when dragged sideways.
  return clamp01(-dy / SWIPE.stampFullAt) * clamp01(1 - Math.abs(dx) / 220);
};

/** Card rotation follows horizontal drag, clamped (deg). */
export const rotationDeg = (dx: number, cardWidth: number): number => {
  'worklet';
  const ratio = cardWidth > 0 ? dx / (cardWidth / 2) : 0;
  return Math.max(-SWIPE.maxRotationDeg, Math.min(SWIPE.maxRotationDeg, ratio * SWIPE.maxRotationDeg));
};

/** 0..1 how far the top card has left, driving the stack peek scale-up. */
export const dragProgress = (dx: number, dy: number): number => {
  'worklet';
  const dist = Math.sqrt(dx * dx + dy * dy);
  return Math.max(0, Math.min(1, dist / SWIPE.thresholdX));
};

/** Resting transform for a card at stack depth, eased by top-card progress. */
export const stackTransform = (
  depth: number,
  progress: number,
): { scale: number; translateY: number; opacity: number } => {
  'worklet';
  if (depth <= 0) {
    return { scale: 1, translateY: 0, opacity: 1 };
  }
  const restScale = 1 - depth * 0.045;
  const restY = depth * 16;
  const p = Math.max(0, Math.min(1, progress));
  return {
    scale: restScale + (1 - depth * 0.045 + 0.045 - restScale) * p * (depth === 1 ? 1 : 0.5),
    translateY: restY * (1 - p * (depth === 1 ? 1 : 0.5)),
    opacity: depth >= 3 ? 0 : 1 - depth * 0.12 + p * 0.12,
  };
};

export type UndoPlan =
  /** Pass: no application exists; bringing the card back is enough. The
   *  recorded pass stays server-side until the worker acts again (like
   *  re-applies, pass re-passes) — documented, never faked as erased. */
  | 'local'
  /** Like/super-like still pending: undo = swipe 'pass', which withdraws
   *  the pending/standby application (backend GAP-003). */
  | 'withdraw'
  /** Employer already accepted (matched/confirmed/…): cannot undo. */
  | 'blocked';

export const planUndo = (lastAction: DeckAction, matchStatus: MatchStatus | null): UndoPlan => {
  if (lastAction === 'pass') {
    return 'local';
  }
  if (matchStatus === null || matchStatus === 'pending_employer' || matchStatus === 'standby') {
    return 'withdraw';
  }
  return 'blocked';
};

/** Web keyboard: arrows swipe, U/Z undo, Enter/Space opens detail. */
export const keyboardAction = (
  key: string,
): DeckAction | 'undo' | 'detail' | null => {
  switch (key) {
    case 'ArrowRight':
      return 'like';
    case 'ArrowLeft':
      return 'pass';
    case 'ArrowUp':
      return 'super_like';
    case 'u':
    case 'U':
    case 'z':
    case 'Z':
      return 'undo';
    case 'Enter':
      return 'detail';
    default:
      return null;
  }
};

/**
 * BH-39 feed pagination: merge the next offset page into the loaded deck.
 * Server order is stable (score, date, created_at, id), but a shift swiped
 * or posted between pages can shift offsets — dedupe by id so a card never
 * appears twice in the deck.
 */
export const mergeFeedPage = <T extends { id: string }>(
  existing: T[],
  page: T[],
): T[] => {
  const seen = new Set(existing.map(s => s.id));
  return [...existing, ...page.filter(s => !seen.has(s.id))];
};

/** Deck ke aakhri cards par next page pehle se load kar lo (BH-39). */
export const shouldLoadMore = (
  index: number,
  loadedCount: number,
  total: number,
): boolean => loadedCount < total && index >= loadedCount - 5;
