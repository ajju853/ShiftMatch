import { useWindowDimensions } from 'react-native';
import { breakpoints } from '../constants/theme';

export interface Responsive {
  width: number;
  height: number;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean;
}

/** Breakpoint hook (theme tokens): phone <768, tablet 768–1023, desktop ≥1024. */
export const useResponsive = (): Responsive => {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    isPhone: width < breakpoints.tablet,
    isTablet: width >= breakpoints.tablet && width < breakpoints.desktop,
    isDesktop: width >= breakpoints.desktop,
    isWide: width >= breakpoints.wide,
  };
};
