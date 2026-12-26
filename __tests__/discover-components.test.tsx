/**
 * Discover card + match celebration rendering with gesture/reanimated mocks.
 * Verifies real-API fields on the card (pay, distance, verified, match %,
 * spots, skills), stamp labels, menu affordance and celebration actions.
 */
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('react-native', () => {
  const ReactActual = require('react');
  const host = (name: string) =>
    function HostComponent(props: Record<string, unknown>) {
      return ReactActual.createElement(name, props, props.children as React.ReactNode);
    };
  class AnimatedValue {
    setValue() {}
    interpolate() {
      return 0;
    }
  }
  const anim = () => ({ start: (cb?: () => void) => cb && cb() });
  return {
    View: host('View'),
    Text: host('Text'),
    Pressable: host('Pressable'),
    ScrollView: host('ScrollView'),
    Image: host('Image'),
    TextInput: host('TextInput'),
    ActivityIndicator: host('ActivityIndicator'),
    Modal: host('Modal'),
    RefreshControl: host('RefreshControl'),
    KeyboardAvoidingView: host('KeyboardAvoidingView'),
    Switch: host('Switch'),
    StyleSheet: {
      create: (styles: Record<string, unknown>) => styles,
      flatten: (style: unknown) => style,
      hairlineWidth: 1,
    },
    Platform: { OS: 'web', select: (o: Record<string, unknown>) => o.web ?? o.default },
    Dimensions: {
      get: () => ({ width: 390, height: 844 }),
      addEventListener: () => ({ remove: () => undefined }),
    },
    useWindowDimensions: () => ({ width: 390, height: 844 }),
    AccessibilityInfo: {
      isReduceMotionEnabled: () => Promise.resolve(false),
      addEventListener: () => ({ remove: () => undefined }),
    },
    Vibration: { vibrate: () => undefined },
    Animated: {
      Value: AnimatedValue,
      ValueXY: class {
        x = new AnimatedValue();
        y = new AnimatedValue();
        setValue() {}
      },
      View: host('AnimatedView'),
      timing: anim,
      spring: anim,
      loop: () => ({ start: () => undefined, stop: () => undefined }),
      sequence: anim,
      parallel: anim,
    },
    Easing: { linear: (x: number) => x },
  };
});

jest.mock('react-native-vector-icons/Ionicons', () => {
  const ReactActual = require('react');
  return function Ionicons(props: Record<string, unknown>) {
    return ReactActual.createElement('Ionicons', props);
  };
});

jest.mock('react-native-gesture-handler', () => {
  const ReactActual = require('react');
  const chain = () => {
    const g: Record<string, unknown> = {};
    ['enabled', 'activeOffsetX', 'activeOffsetY', 'maxDistance', 'onUpdate', 'onEnd'].forEach(
      m => {
        g[m] = () => g;
      },
    );
    return g;
  };
  return {
    Gesture: { Pan: chain, Tap: chain, Race: (...gs: unknown[]) => gs[0] },
    GestureDetector: (props: Record<string, unknown>) =>
      ReactActual.createElement('GestureDetector', props, props.children as React.ReactNode),
    GestureHandlerRootView: (props: Record<string, unknown>) =>
      ReactActual.createElement('View', props, props.children as React.ReactNode),
  };
});

jest.mock('react-native-reanimated', () => {
  const ReactActual = require('react');
  return {
    __esModule: true,
    default: {
      View: (props: Record<string, unknown>) =>
        ReactActual.createElement('AnimatedView', props, props.children as React.ReactNode),
    },
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withSpring: (v: unknown) => v,
    withTiming: (v: unknown, _cfg: unknown, cb?: (f: boolean) => void) => {
      cb?.(true);
      return v;
    },
    runOnJS: (fn: (...args: unknown[]) => unknown) => fn,
    interpolate: (_v: number, _i: number[], o: number[]) => o[0],
    Extrapolation: { CLAMP: 'clamp' },
  };
});

import { MatchCelebration } from '../src/components/domain/MatchCelebration';
import { SwipeCard } from '../src/components/swipe/SwipeCard';
import { Shift } from '../src/types/api';

const shift: Shift = {
  id: 's1',
  employer_id: 'e1',
  employer_business_name: 'Pune Events Co',
  employer_name: 'Owner',
  employer_photo_url: null,
  employer_is_verified: true,
  title: 'Mall brand promoter',
  category: 'promoter',
  description: 'Weekend activation, training milegi.',
  date: '2027-01-02',
  start_time: '10:00:00',
  end_time: '18:00:00',
  city: 'Pune',
  area: 'Baner',
  lat: null,
  lng: null,
  pay_inr: 1500,
  slots: 4,
  slots_filled: 1,
  required_skills: ['promoter', 'english'],
  language: 'hindi',
  status: 'open',
  timezone: 'Asia/Kolkata',
  cancellation_reason: null,
  late_cancellation: false,
  score: 87,
  score_breakdown: [],
  distance_km: 3.2,
  created_at: '2026-12-26T00:00:00Z',
};

const render = (element: React.ReactElement) => {
  let renderer: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  return renderer!;
};

describe('SwipeCard (premium Discover)', () => {
  it('shows employer, verified, pay, distance, match %, spots, skills, stamps', () => {
    const progress = { value: 0 } as never;
    const renderer = render(
      <SwipeCard
        shift={shift}
        width={358}
        height={504}
        depth={0}
        progress={progress}
        onSwipe={() => undefined}
        onPress={() => undefined}
        onMenu={() => undefined}
      />,
    );
    const text = JSON.stringify(renderer.toJSON());
    expect(text).toContain('Pune Events Co');
    expect(text).toContain('Verified employer');
    expect(text).toContain('Mall brand promoter');
    expect(text).toContain('₹1,500');
    expect(text).toContain('~3.2 km');
    expect(text).toContain('Baner');
    expect(text).toContain('% match');
    expect(text).toContain('87 percent match');
    expect(text).toContain('3 spots baki');
    expect(text).toContain('promoter');
    expect(text).toContain('LIKE');
    expect(text).toContain('PASS');
    expect(text).toContain('SUPER LIKE');
    expect(text).toContain('report ya block');
  });

  it('omits distance when API returns null (no fake distance)', () => {
    const progress = { value: 0 } as never;
    const renderer = render(
      <SwipeCard
        shift={{ ...shift, distance_km: null }}
        width={358}
        height={504}
        depth={0}
        progress={progress}
        onSwipe={() => undefined}
      />,
    );
    const text = JSON.stringify(renderer.toJSON());
    expect(text).not.toContain('km ·');
    expect(text).toContain('Baner, Pune');
  });
});

describe('MatchCelebration', () => {
  it('shows both names, shift summary and Chat / keep-discovering actions', () => {
    const renderer = render(
      <MatchCelebration
        visible
        title="Match ho gaya!"
        subtitle="Employer ne accept kar liya hai."
        leftName="Aarav Patil"
        rightName="Pune Events Co"
        shiftTitle="Mall brand promoter"
        shiftMeta="Sat, 2 Jan · Baner · ₹1,500"
        primaryLabel="Chat karo"
        onPrimary={() => undefined}
        secondaryLabel="Aur shifts dekho"
        onSecondary={() => undefined}
      />,
    );
    const text = JSON.stringify(renderer.toJSON());
    expect(text).toContain('Match ho gaya!');
    expect(text).toContain('Aarav Patil');
    expect(text).toContain('Pune Events Co');
    expect(text).toContain('Mall brand promoter');
    expect(text).toContain('Chat karo');
    expect(text).toContain('Aur shifts dekho');
  });
});
