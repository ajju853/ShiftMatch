import React from 'react';

/** Params passed between shell screens (detail screens etc.). */
export type NavParams = Record<string, string | undefined>;

export interface ScreenNavigation {
  navigate: (screen: string, params?: NavParams) => void;
  goBack: () => void;
  canGoBack: boolean;
}

export interface ScreenProps {
  navigation: ScreenNavigation;
  params: NavParams;
}

export type ScreenComponent = React.FC<ScreenProps>;

export interface Destination {
  key: string;
  label: string;
  icon: string;
  iconFocused: string;
  component: ScreenComponent;
  /** Show in the phone bottom bar (max 5 + More). Sidebar shows all. */
  primary?: boolean;
  badge?: 'notifications' | 'chat';
}

export type AuthStackParamList = {
  Login: undefined;
  OTP: { phone: string; devOtp?: string | null };
  RoleSelection: { phone: string; code: string };
};
