/**
 * Phase 11 frontend QA: accessibility semantics of interactive primitives
 * (roles/labels/state, status not colour-alone, modal labelling) and the
 * API client's error-envelope parsing incl. the new 502 provider kind.
 * Recorded limits: host-mock rendering only -- no real screen reader,
 * no Android TalkBack, no browser axe run in this environment.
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


jest.mock('../src/services/storage', () => ({
  getToken: jest.fn(async () => null),
  saveTokens: jest.fn(async () => undefined),
  clearTokens: jest.fn(async () => undefined),
  clearAll: jest.fn(async () => undefined),
}));
jest.mock('../src/constants/config', () => ({
  API_CONFIG: { BASE_URL: 'http://localhost:8000', TIMEOUT: 5000 },
}));

import { Text } from 'react-native';
import { StatusBadge } from '../src/components/ui/Badge';
import { Button, IconButton } from '../src/components/ui/Button';
import { Dialog } from '../src/components/ui/Dialog';
import { Chip, SegmentedControl, Select } from '../src/components/ui/Select';
import { SearchInput, TextField } from '../src/components/ui/TextField';
import {
  ApiError,
  kindForStatus,
  parseErrorEnvelope,
  toPage,
} from '../src/api/client';
import { MATCH_STATUS } from '../src/utils/status';

const render = (element: React.ReactElement) => {
  let renderer: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  return renderer!;
};

const pressables = (r: TestRenderer.ReactTestRenderer) =>
  r.root.findAllByType('Pressable' as never);

describe('a11y: interactive primitives expose role + label + state', () => {
  it('every pressable in a composite form is labelled', () => {
    const r = render(
      <>
        <Button label="Apply karo" onPress={() => undefined} />
        <IconButton
          icon="notifications-outline"
          accessibilityLabel="Notifications"
          badgeCount={2}
          onPress={() => undefined}
        />
        <Chip label="Promoter" selected onPress={() => undefined} />
        <SegmentedControl
          accessibilityLabel="Role chuno"
          options={[
            { value: 'worker', label: 'Worker' },
            { value: 'employer', label: 'Employer' },
          ]}
          value="worker"
          onChange={() => undefined}
        />
      </>,
    );
    const all = pressables(r);
    expect(all.length).toBeGreaterThanOrEqual(5);
    for (const p of all) {
      expect(p.props.accessibilityLabel).toBeTruthy();
      expect(p.props.accessibilityRole).toBeTruthy();
    }
  });

  it('selected chip/tab state is exposed, not colour alone', () => {
    const r = render(<Chip label="Promoter" selected onPress={() => undefined} />);
    expect(pressables(r)[0].props.accessibilityState.selected).toBe(true);
    const tabs = render(
      <SegmentedControl
        accessibilityLabel="Role"
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
        value="b"
        onChange={() => undefined}
      />,
    );
    const states = pressables(tabs).map(p => p.props.accessibilityState?.selected);
    expect(states).toEqual([false, true]);
  });

  it('text field is labelled and error is announced', () => {
    const r = render(
      <TextField
        label="Phone number"
        value="123"
        onChangeText={() => undefined}
        error="Sahi 10-digit number daalo"
      />,
    );
    const input = r.root.findByType('TextInput' as never);
    expect(input.props.accessibilityLabel).toBe('Phone number');
    expect(JSON.stringify(r.toJSON())).toContain('Sahi 10-digit number daalo');
    const live = r.root.findAll(
      node => node.props?.accessibilityLiveRegion === 'polite',
    );
    expect(live.length).toBeGreaterThan(0);
  });

  it('search input has search role and a labelled clear action', () => {
    const r = render(
      <SearchInput
        placeholder="Area search karo"
        accessibilityLabel="Shift search karo"
        value="baner"
        onChangeText={() => undefined}
      />,
    );
    const input = r.root.findByType('TextInput' as never);
    expect(input.props.accessibilityRole).toBe('search');
    const clear = pressables(r).find(
      p => p.props.accessibilityLabel === 'Search saaf karo',
    );
    expect(clear).toBeTruthy();
  });

  it('select announces current value; options are radios', () => {
    const r = render(
      <Select
        label="Category"
        value="promoter"
        options={[
          { value: 'promoter', label: 'Promoter' },
          { value: 'cafe', label: 'Cafe' },
        ]}
        onChange={() => undefined}
      />,
    );
    expect(pressables(r)[0].props.accessibilityLabel).toContain('Promoter');
    act(() => pressables(r)[0].props.onPress());
    const radios = pressables(r).filter(
      p => p.props.accessibilityRole === 'radio',
    );
    expect(radios.length).toBe(2);
    expect(radios[0].props.accessibilityState.selected).toBe(true);
  });

  it('dialog is modal-labelled with header and close action', () => {
    const onClose = jest.fn();
    const r = render(
      <Dialog visible title="Shift cancel karo?" onClose={onClose}>
        <Text>Pakka?</Text>
      </Dialog>,
    );
    const modal = r.root.findAll(
      node => node.props?.accessibilityViewIsModal === true,
    );
    expect(modal.length).toBeGreaterThanOrEqual(1);
    expect(modal[0].props.accessibilityLabel).toBe('Shift cancel karo?');
    const header = r.root.findAll(
      node => node.props?.accessibilityRole === 'header',
    );
    expect(header.length).toBeGreaterThan(0);
    const close = pressables(r).find(
      p => p.props.accessibilityLabel === 'Band karo',
    );
    act(() => close!.props.onPress());
    expect(onClose).toHaveBeenCalled();
  });

  it('every match status has a text label (not colour alone)', () => {
    for (const meta of Object.values(MATCH_STATUS)) {
      const r = render(<StatusBadge meta={meta} />);
      expect(JSON.stringify(r.toJSON())).toContain(meta.label);
      expect(meta.label.length).toBeGreaterThan(2);
    }
  });
});

describe('api client: error envelope + kinds (Phase 11 codes)', () => {
  it('parses the standard envelope with code and details', () => {
    const parsed = parseErrorEnvelope(
      {
        error: {
          code: 'SHIFT_CAPACITY_FULL',
          message: 'Only 0 slot(s) left',
          details: { slots: 2, slots_filled: 2, requested: 1 },
        },
        detail: 'Only 0 slot(s) left',
      },
      409,
    );
    expect(parsed.code).toBe('SHIFT_CAPACITY_FULL');
    expect(parsed.details).toEqual({ slots: 2, slots_filled: 2, requested: 1 });
    expect(new ApiError(parsed.message, 409, parsed.code).kind).toBe('conflict');
  });

  it('maps statuses to UI kinds incl. 502 provider-unavailable', () => {
    expect(kindForStatus(null)).toBe('offline');
    expect(kindForStatus(401)).toBe('session_expired');
    expect(kindForStatus(403)).toBe('forbidden');
    expect(kindForStatus(404)).toBe('not_found');
    expect(kindForStatus(409)).toBe('conflict');
    expect(kindForStatus(422)).toBe('validation');
    expect(kindForStatus(429)).toBe('rate_limited');
    expect(kindForStatus(500)).toBe('server');
    expect(kindForStatus(502, 'PROVIDER_UNAVAILABLE')).toBe('server');
  });

  it('falls back safely on malformed error bodies', () => {
    for (const body of [null, undefined, {}, 'oops', { error: {} }, []]) {
      const parsed = parseErrorEnvelope(body, 500);
      expect(parsed.message).toBeTruthy();
      expect(parsed.code).toBeNull();
    }
    expect(parseErrorEnvelope(null, null).message).toContain('Internet');
  });

  it('toPage uses X-Total-Count and tolerates a bad header', () => {
    expect(
      toPage({ data: [1, 2], headers: { 'x-total-count': '57' } } as never),
    ).toEqual({ items: [1, 2], total: 57 });
    expect(
      toPage({ data: [1], headers: { 'x-total-count': 'junk' } } as never)
        .total,
    ).toBe(1);
    expect(toPage({ data: [], headers: {} } as never).total).toBe(0);
  });
});
