import React from 'react';

export function Screen(props) {
  return React.createElement('div', null, props.children);
}

export function ScreenContainer(props) {
  return React.createElement('div', { style: { flex: 1 } }, props.children);
}

export function NativeScreenNavigationContainer(props) {
  return React.createElement('div', null, props.children);
}

export const enableScreens = () => {};
export const screensEnabled = () => true;
export const useTransitionProgress = () => ({});

const Screens = { Screen, ScreenContainer, NativeScreenNavigationContainer, enableScreens, screensEnabled };
export default Screens;
