/**
 * Swipe deck physics decisions: thresholds, velocity fling, stamp opacity,
 * rotation clamp, stack peek, undo planning, keyboard mapping.
 */
import {
  decideSwipe,
  dragProgress,
  keyboardAction,
  mergeFeedPage,
  shouldLoadMore,
  planUndo,
  rotationDeg,
  stackTransform,
  stampOpacity,
  SWIPE,
} from '../src/components/swipe/swipeLogic';

describe('decideSwipe thresholds', () => {
  it('commits like/pass past horizontal threshold', () => {
    expect(decideSwipe(SWIPE.thresholdX, 0, 0, 0)).toBe('like');
    expect(decideSwipe(-SWIPE.thresholdX, 0, 0, 0)).toBe('pass');
    expect(decideSwipe(SWIPE.thresholdX + 80, 30, 0, 0)).toBe('like');
  });

  it('springs back below threshold with low velocity', () => {
    expect(decideSwipe(60, 10, 120, 0)).toBeNull();
    expect(decideSwipe(-60, -20, -200, 0)).toBeNull();
    expect(decideSwipe(0, 0, 0, 0)).toBeNull();
    expect(decideSwipe(10, -50, 0, -300)).toBeNull();
  });

  it('commits super-like on dominantly-upward drag', () => {
    expect(decideSwipe(0, -SWIPE.thresholdY, 0, 0)).toBe('super_like');
    expect(decideSwipe(30, -140, 0, 0)).toBe('super_like');
  });

  it('diagonal like never becomes super-like', () => {
    // Strong right + moderate up: horizontal wins.
    expect(decideSwipe(160, -100, 0, 0)).toBe('like');
    expect(decideSwipe(-160, -100, 0, 0)).toBe('pass');
  });

  it('downward drag never commits', () => {
    expect(decideSwipe(0, 200, 0, 900)).toBeNull();
  });
});

describe('decideSwipe velocity fling', () => {
  it('short fast fling commits', () => {
    expect(decideSwipe(40, 0, SWIPE.flingVelocityX, 0)).toBe('like');
    expect(decideSwipe(-40, 0, -SWIPE.flingVelocityX - 200, 0)).toBe('pass');
    expect(decideSwipe(0, -40, 0, -SWIPE.flingVelocityY)).toBe('super_like');
  });

  it('velocity without travel does not commit (jitter guard)', () => {
    expect(decideSwipe(10, 0, 2000, 0)).toBeNull();
    expect(decideSwipe(0, -10, 0, -2000)).toBeNull();
  });

  it('velocity opposite to travel does not commit', () => {
    expect(decideSwipe(40, 0, -1500, 0)).toBeNull();
    expect(decideSwipe(-40, 0, 1500, 0)).toBeNull();
  });
});

describe('stamps', () => {
  it('LIKE stamp fades in with right drag only', () => {
    expect(stampOpacity('like', 0, 0)).toBe(0);
    expect(stampOpacity('like', SWIPE.stampFullAt, 0)).toBe(1);
    expect(stampOpacity('like', -120, 0)).toBe(0);
    expect(stampOpacity('like', SWIPE.stampFullAt / 2, 0)).toBeCloseTo(0.5);
  });

  it('PASS stamp mirrors LIKE', () => {
    expect(stampOpacity('pass', -SWIPE.stampFullAt, 0)).toBe(1);
    expect(stampOpacity('pass', 120, 0)).toBe(0);
  });

  it('SUPER stamp needs upward drag and fades when dragged sideways', () => {
    expect(stampOpacity('super_like', 0, -SWIPE.stampFullAt)).toBe(1);
    expect(stampOpacity('super_like', 0, 60)).toBe(0);
    expect(stampOpacity('super_like', 220, -SWIPE.stampFullAt)).toBe(0);
  });
});

describe('rotation + progress + stack', () => {
  it('rotation follows drag and clamps', () => {
    expect(rotationDeg(0, 400)).toBe(0);
    expect(rotationDeg(200, 400)).toBe(SWIPE.maxRotationDeg);
    expect(rotationDeg(-400, 400)).toBe(-SWIPE.maxRotationDeg);
    expect(rotationDeg(100, 400)).toBeCloseTo(SWIPE.maxRotationDeg / 2);
  });

  it('drag progress saturates at threshold', () => {
    expect(dragProgress(0, 0)).toBe(0);
    expect(dragProgress(SWIPE.thresholdX, 0)).toBe(1);
    expect(dragProgress(500, 500)).toBe(1);
  });

  it('stack peek scales up as top card leaves', () => {
    const rest = stackTransform(1, 0);
    const lifted = stackTransform(1, 1);
    expect(rest.scale).toBeLessThan(1);
    expect(rest.translateY).toBeGreaterThan(0);
    expect(lifted.scale).toBeCloseTo(1);
    expect(lifted.translateY).toBe(0);
    expect(stackTransform(0, 0)).toEqual({ scale: 1, translateY: 0, opacity: 1 });
    expect(stackTransform(3, 0).opacity).toBe(0);
  });
});

describe('planUndo (honest undo)', () => {
  it('pass undo is local card return', () => {
    expect(planUndo('pass', null)).toBe('local');
    expect(planUndo('pass', 'withdrawn')).toBe('local');
  });

  it('pending like/super undo withdraws via pass', () => {
    expect(planUndo('like', 'pending_employer')).toBe('withdraw');
    expect(planUndo('super_like', 'pending_employer')).toBe('withdraw');
    expect(planUndo('like', 'standby')).toBe('withdraw');
    expect(planUndo('like', null)).toBe('withdraw');
  });

  it('accepted match cannot be undone', () => {
    expect(planUndo('like', 'matched')).toBe('blocked');
    expect(planUndo('super_like', 'confirmed')).toBe('blocked');
    expect(planUndo('like', 'attended')).toBe('blocked');
  });
});

describe('keyboardAction', () => {
  it('maps arrows, undo and detail', () => {
    expect(keyboardAction('ArrowRight')).toBe('like');
    expect(keyboardAction('ArrowLeft')).toBe('pass');
    expect(keyboardAction('ArrowUp')).toBe('super_like');
    expect(keyboardAction('u')).toBe('undo');
    expect(keyboardAction('Enter')).toBe('detail');
    expect(keyboardAction('ArrowDown')).toBeNull();
    expect(keyboardAction('x')).toBeNull();
  });
});

describe('BH-39 feed pagination helpers', () => {
  it('mergeFeedPage dedupes by id and preserves order', () => {
    const a = [{ id: '1' }, { id: '2' }];
    const page = [{ id: '2' }, { id: '3' }, { id: '4' }];
    expect(mergeFeedPage(a, page).map(s => s.id)).toEqual(['1', '2', '3', '4']);
    expect(mergeFeedPage(a, [])).toEqual(a);
  });

  it('shouldLoadMore fires near deck end only while pages remain', () => {
    expect(shouldLoadMore(0, 50, 120)).toBe(false);
    expect(shouldLoadMore(45, 50, 120)).toBe(true);
    expect(shouldLoadMore(49, 50, 50)).toBe(false);
    expect(shouldLoadMore(0, 0, 0)).toBe(false);
  });
});
