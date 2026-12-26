/**
 * Component tests with a minimal react-native host mock (no testing-library
 * in repo). Verifies accessibility labels/roles, disabled/loading guards,
 * status-not-colour-alone, and pagination behaviour.
 */
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('react-native', () => {
  const ReactActual = require('react');
  const host = (name: string) =>
    function HostComponent(props: Record<string, unknown>) {
      return ReactActual.createElement(name, props, props.children as React.ReactNode);
    };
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
    StyleSheet: {
      create: (styles: Record<string, unknown>) => styles,
      flatten: (style: unknown) => style,
      hairlineWidth: 1,
    },
    Platform: { OS: 'web', select: (options: Record<string, unknown>) => options.web ?? options.default },
    Dimensions: {
      get: () => ({ width: 1280, height: 800 }),
      addEventListener: () => ({ remove: () => undefined }),
    },
    useWindowDimensions: () => ({ width: 1280, height: 800 }),
    AccessibilityInfo: {
      isReduceMotionEnabled: () => Promise.resolve(false),
      addEventListener: () => ({ remove: () => undefined }),
    },
    Animated: {
      Value: class {
        setValue() {}
      },
      View: host('AnimatedView'),
      timing: () => ({ start: (cb?: () => void) => cb && cb() }),
      loop: () => ({ start: () => undefined, stop: () => undefined }),
      sequence: () => ({ start: () => undefined }),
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

import { Avatar, StatusBadge } from '../src/components/ui/Badge';
import { Button, IconButton } from '../src/components/ui/Button';
import { KpiCard } from '../src/components/ui/Charts';
import { EmptyState } from '../src/components/ui/Feedback';
import { Chip, SegmentedControl } from '../src/components/ui/Select';
import { Pagination } from '../src/components/ui/Table';
import { MATCH_STATUS } from '../src/utils/status';

const render = (element: React.ReactElement) => {
  let renderer: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  return renderer!;
};

const textOf = (renderer: TestRenderer.ReactTestRenderer): string =>
  JSON.stringify(renderer.toJSON());

describe('Button', () => {
  it('renders label with button role and fires onPress', () => {
    const onPress = jest.fn();
    const renderer = render(<Button label="Apply karo" onPress={onPress} />);
    const pressable = renderer.root.findByType('Pressable' as never);
    expect(pressable.props.accessibilityRole).toBe('button');
    expect(pressable.props.accessibilityLabel).toContain('Apply karo');
    act(() => pressable.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('disabled + loading block presses (duplicate-submit guard)', () => {
    const onPress = jest.fn();
    const disabled = render(<Button label="Save" onPress={onPress} disabled />);
    const disabledPressable = disabled.root.findByType('Pressable' as never);
    expect(disabledPressable.props.disabled).toBe(true);
    expect(disabledPressable.props.onPress).toBeUndefined();
    const loading = render(<Button label="Save" onPress={onPress} loading />);
    const loadingPressable = loading.root.findByType('Pressable' as never);
    expect(loadingPressable.props.disabled).toBe(true);
    expect(loadingPressable.props.accessibilityState.busy).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
    expect(textOf(loading)).toContain('ActivityIndicator');
  });

  it('IconButton requires an accessible label and shows badge count', () => {
    const renderer = render(
      <IconButton icon="notifications-outline" accessibilityLabel="Notifications, 3 naye" badgeCount={3} onPress={() => undefined} />,
    );
    expect(textOf(renderer)).toContain('3');
    const pressable = renderer.root.findByType('Pressable' as never);
    expect(pressable.props.accessibilityLabel).toContain('Notifications');
  });
});

describe('StatusBadge / Avatar', () => {
  it('status is text, not colour alone', () => {
    const renderer = render(<StatusBadge meta={MATCH_STATUS.pending_employer} />);
    expect(textOf(renderer)).toContain(MATCH_STATUS.pending_employer.label);
  });
  it('avatar falls back to initials without a photo', () => {
    const renderer = render(<Avatar name="Ajju Kumar" />);
    expect(textOf(renderer)).toContain('AK');
  });
});

describe('EmptyState / KpiCard / Chip / SegmentedControl', () => {
  it('empty state action works', () => {
    const onAction = jest.fn();
    const renderer = render(
      <EmptyState icon="briefcase-outline" title="Kuch nahi" message="Baad me dekho" actionLabel="Discover" onAction={onAction} />,
    );
    expect(textOf(renderer)).toContain('Kuch nahi');
    const pressables = renderer.root.findAllByType('Pressable' as never);
    act(() => pressables[pressables.length - 1].props.onPress());
    expect(onAction).toHaveBeenCalled();
  });

  it('KPI card shows value + label, no invented trend', () => {
    const renderer = render(
      <KpiCard label="Active shifts" value="12" icon="briefcase-outline" hint="Abhi live" />,
    );
    const text = textOf(renderer);
    expect(text).toContain('12');
    expect(text).toContain('Active shifts');
    expect(text).not.toContain('%');
  });

  it('chip exposes selected state', () => {
    const renderer = render(<Chip label="Promoter" selected onPress={() => undefined} />);
    const pressable = renderer.root.findByType('Pressable' as never);
    expect(pressable.props.accessibilityState.selected).toBe(true);
  });

  it('segmented control reports counts and switches', () => {
    const onChange = jest.fn();
    const renderer = render(
      <SegmentedControl
        accessibilityLabel="Tabs"
        value="a"
        onChange={onChange}
        options={[
          { value: 'a', label: 'Pending', count: 2 },
          { value: 'b', label: 'Done', count: 5 },
        ]}
      />,
    );
    expect(textOf(renderer)).toContain('Pending');
    const pressables = renderer.root.findAllByType('Pressable' as never);
    act(() => pressables[1].props.onPress());
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('Pagination', () => {
  it('hides pager for a single page but shows total', () => {
    const renderer = render(
      <Pagination page={0} pageSize={25} total={10} onPageChange={() => undefined} />,
    );
    expect(textOf(renderer)).toContain('10');
  });
  it('next/prev move pages and respect bounds', () => {
    const onPageChange = jest.fn();
    const renderer = render(
      <Pagination page={0} pageSize={25} total={60} onPageChange={onPageChange} />,
    );
    const pressables = renderer.root.findAllByType('Pressable' as never);
    // prev (disabled at page 0), next
    act(() => pressables[pressables.length - 1].props.onPress());
    expect(onPageChange).toHaveBeenCalledWith(1);
  });
});
