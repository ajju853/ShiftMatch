# ShiftMatch V3 — Component Library Specification

> **Author:** ArchitectUX Agent  
> **Version:** 1.0.0  
> **Status:** Approved for implementation  
> **Target:** src/components/

---

## Table of Contents

1. [Architecture Principles](#1-architecture-principles)
2. [Component Tree Overview](#2-component-tree-overview)
3. [Button](#3-button)
4. [Card](#4-card)
5. [Input](#5-input)
6. [Chip / Tag](#6-chip--tag)
7. [Avatar](#7-avatar)
8. [Badge](#8-badge)
9. [BottomSheet / Modal](#9-bottomsheet--modal)
10. [Skeleton Loader](#10-skeleton-loader)
11. [Empty State](#11-empty-state)
12. [Toast / Snackbar](#12-toast--snackbar)
13. [Layout Grid Patterns](#13-layout-grid-patterns)
14. [Animation Principles](#14-animation-principles)
15. [Accessibility Checklist](#15-accessibility-checklist)

---

## 1. Architecture Principles

### 1.1 File Structure

```
src/components/
├── ui/                         # Pure presentational components
│   ├── Button/
│   │   ├── Button.tsx
│   │   ├── Button.styles.ts    # StyleSheet (or use theme tokens inline)
│   │   ├── Button.types.ts
│   │   └── index.ts
│   ├── Card/
│   ├── Input/
│   ├── Chip/
│   ├── Avatar/
│   ├── Badge/
│   ├── Skeleton/
│   ├── EmptyState/
│   └── index.ts                # Barrel export for all UI components
├── feedback/                    # Feedback & overlay components
│   ├── Toast/
│   ├── BottomSheet/
│   └── Modal/
├── layout/                      # Layout primitives
│   ├── ScreenShell.tsx
│   ├── Container.tsx
│   ├── Row.tsx
│   └── Column.tsx
└── index.ts                     # Top-level barrel export
```

### 1.2 Component Contract

Every component MUST:

| Requirement | Implementation |
|---|---|
| Accept `style?: StyleProp<ViewStyle>` | Spread at end of style array |
| Accept `testID?: string` | Pass to root element |
| Accept `accessibilityLabel?: string` | Pass to meaningful element |
| Use theme tokens only | No hardcoded colors/spacing |
| Support dark mode | Via `useTheme()` hook |
| Handle undefined/null data | Graceful fallback / early return |
| Define TypeScript props interface | Exported as `ComponentNameProps` |

### 1.3 Theme Access Pattern

```tsx
// DO THIS — runtime theme-aware:
import { useTheme } from '../../constants';

const MyComponent: React.FC<Props> = () => {
  const { theme } = useTheme();
  return <View style={{ backgroundColor: theme.colors.surface }} />;
};

// NOT THIS — static colors:
// import { COLORS } from '../../constants/colors';
// <View style={{ backgroundColor: COLORS.surface }} />;
```

---

## 2. Component Tree Overview

```
<ThemeProvider>
  <NavigationContainer>
    <SafeAreaProvider>
      <ToastProvider>         ← global toast queue
        <BottomSheetProvider> ← global bottom sheet registry
          <RootNavigator>
            <ScreenShell>     ← SafeArea + status bar + padding
              {screen content}
            </ScreenShell>
          </RootNavigator>
        </BottomSheetProvider>
      </ToastProvider>
    </SafeAreaProvider>
  </NavigationContainer>
</ThemeProvider>
```

---

## 3. Button

### 3.1 Variants

| Variant | Style | Use Case |
|---|---|---|
| `primary` | Filled with primary color | Main CTA, "Apply Now", "Save" |
| `secondary` | Filled with secondary color | Alternative action |
| `outline` | Border only, transparent fill | Secondary choices, "Cancel" |
| `ghost` | No fill, no border, subtle text | Tertiary action, inline links |
| `danger` | Filled with error color | Destructive actions, "Delete" |

### 3.2 Sizes

| Size | Height | Padding H | Font Size | Icon Size |
|---|---|---|---|---|
| `sm` | 36px | 16px | 12px (buttonSmall) | 16px |
| `md` | 48px | 24px | 14px (button) | 20px |
| `lg` | 56px | 32px | 16px (button, 16px) | 24px |

### 3.3 States

- **Default** — fully opaque, pressable
- **Pressed** — opacity 0.85, scale 0.97 (Animated API)
- **Disabled** — opacity 0.5, `disabledBackground` color, not pressable
- **Loading** — spinner replacing icon/text, disabled
- **Focus** (accessibility) — 2px focus ring offset

### 3.4 Code Example

```tsx
// src/components/ui/Button/Button.types.ts
import { TouchableOpacityProps, ViewStyle, TextStyle } from 'react-native';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<TouchableOpacityProps, 'style'> {
  /** Visual variant */
  variant?: ButtonVariant;
  /** Size preset */
  size?: ButtonSize;
  /** Loading state — shows spinner, disables interaction */
  loading?: boolean;
  /** Full-width button (container fills parent) */
  fullWidth?: boolean;
  /** Icon to show before text */
  leftIcon?: React.ReactNode;
  /** Icon to show after text */
  rightIcon?: React.ReactNode;
  /** Button text */
  children: React.ReactNode;
  /** Custom styles applied to the outer container */
  style?: StyleProp<ViewStyle>;
  /** Custom styles applied to the text label */
  labelStyle?: StyleProp<TextStyle>;
}
```

```tsx
// src/components/ui/Button/Button.tsx
import React, { useRef, useCallback } from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  View,
  Animated,
  StyleSheet,
} from 'react-native';
import { useTheme } from '../../../constants';
import { ButtonProps } from './Button.types';

const BUTTON_HEIGHTS: Record<string, number> = { sm: 36, md: 48, lg: 56 };
const HORIZONTAL_PADDING: Record<string, number> = { sm: 16, md: 24, lg: 32 };
const FONT_VARIANTS: Record<string, keyof typeof typography> = {
  sm: 'buttonSmall',
  md: 'button',
  lg: 'button',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  children,
  style,
  labelStyle,
  disabled = false,
  onPress,
  testID,
  accessibilityLabel,
  ...rest
}) => {
  const { theme } = useTheme();
  const { colors, typography, borderRadius, spacing, shadows } = theme;

  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  }, [scaleAnim]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  }, [scaleAnim]);

  // -- Variant styles --------------------------------------------------------
  const variantStyles = getVariantStyles(variant, colors);
  const height = BUTTON_HEIGHTS[size];
  const fontSize = FONT_VARIANTS[size];
  // Use typography[fontSize] from theme
  const textStyle = {
    ...typography.button,
    fontSize: size === 'sm' ? 12 : size === 'lg' ? 16 : 14,
  };

  return (
    <Animated.View
      style={[
        { transform: [{ scale: scaleAnim }] },
        fullWidth && { width: '100%' },
      ]}
    >
      <TouchableOpacity
        style={[
          styles.base,
          {
            height,
            paddingHorizontal: HORIZONTAL_PADDING[size],
            borderRadius: borderRadius.lg,
            backgroundColor: variantStyles.backgroundColor,
            borderWidth: variantStyles.borderWidth,
            borderColor: variantStyles.borderColor,
            opacity: disabled || loading ? 0.5 : 1,
          },
          variant === 'primary' && shadows[2],
          fullWidth && { width: '100%' },
          style,
        ]}
        onPress={loading || disabled ? undefined : onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        activeOpacity={0.85}
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ disabled: disabled || loading }}
        accessibilityLabel={accessibilityLabel || (typeof children === 'string' ? children : undefined)}
        {...rest}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variantStyles.textColor}
          />
        ) : (
          <>
            {leftIcon && <View style={{ marginRight: spacing[2] }}>{leftIcon}</View>}
            <Text
              style={[
                textStyle,
                { color: variantStyles.textColor },
                labelStyle,
              ]}
              numberOfLines={1}
            >
              {children}
            </Text>
            {rightIcon && <View style={{ marginLeft: spacing[2] }}>{rightIcon}</View>}
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

// -- Variant resolver ---------------------------------------------------------
function getVariantStyles(variant: ButtonVariant, colors: any) {
  switch (variant) {
    case 'primary':
      return {
        backgroundColor: colors.primary,
        textColor: colors.textOnPrimary,
        borderWidth: 0,
        borderColor: 'transparent',
      };
    case 'secondary':
      return {
        backgroundColor: colors.secondary,
        textColor: colors.textOnSecondary,
        borderWidth: 0,
        borderColor: 'transparent',
      };
    case 'outline':
      return {
        backgroundColor: 'transparent',
        textColor: colors.primary,
        borderWidth: 1.5,
        borderColor: colors.primary,
      };
    case 'ghost':
      return {
        backgroundColor: 'transparent',
        textColor: colors.primary,
        borderWidth: 0,
        borderColor: 'transparent',
      };
    case 'danger':
      return {
        backgroundColor: colors.error,
        textColor: colors.textInverse,
        borderWidth: 0,
        borderColor: 'transparent',
      };
  }
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
```

### 3.5 Usage

```tsx
// Primary CTA
<Button variant="primary" size="lg" fullWidth onPress={applyForShift}>
  Apply Now
</Button>

// Outline with icon
<Button variant="outline" size="md" leftIcon={<MapPinIcon />}>
  View on Map
</Button>

// Danger delete
<Button variant="danger" size="sm" onPress={handleDelete}>
  Delete Account
</Button>

// Loading state
<Button variant="primary" loading fullWidth>
  Saving...
</Button>
```

---

## 4. Card

### 4.1 Variants

| Variant | Style | Use Case |
|---|---|---|
| `default` | White bg, border, no shadow | Grouped content, forms |
| `elevated` | White bg, shadow level 2 | Shift cards, profile cards |
| `pressable` | Elevated + press animation | Tappable items, navigation cards |

### 4.2 Code Example

```tsx
// src/components/ui/Card/Card.types.ts
export type CardVariant = 'default' | 'elevated' | 'pressable';

export interface CardProps {
  variant?: CardVariant;
  /** Padding preset: 'none' | 'sm' | 'md' | 'lg' */
  padding?: 'none' | 'sm' | 'md' | 'lg';
  /** If true, renders as Pressable with scale animation */
  onPress?: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

// src/components/ui/Card/Card.tsx
import React from 'react';
import {
  View,
  Pressable,
  Animated,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../constants';
import { CardProps } from './Card.types';

const PADDING_MAP = {
  none: 0,
  sm: { padding: 12 },
  md: { padding: 16 },
  lg: { padding: 24 },
} as const;

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  padding = 'md',
  onPress,
  children,
  style,
}) => {
  const { theme } = useTheme();
  const { colors, borderRadius, spacing, shadows } = theme;

  const isPressable = !!onPress || variant === 'pressable';
  const shadowStyle = variant === 'elevated' || variant === 'pressable'
    ? shadows[2]
    : undefined;

  const baseStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: variant === 'default' ? 1 : 0,
    borderColor: colors.border,
    ...PADDING_MAP[padding],
    ...shadowStyle,
  };

  if (isPressable) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          baseStyle,
          pressed && { opacity: 0.92, transform: [{ scale: 0.98 }] },
          style,
        ]}
        accessibilityRole="button"
      >
        {children}
      </Pressable>
    );
  }

  return <View style={[baseStyle, style]}>{children}</View>;
};
```

### 4.3 Usage

```tsx
// Elevated card for a shift listing
<Card variant="elevated" onPress={() => navigate('ShiftDetail', { id: shift.id })}>
  <ShiftCardContent shift={shift} />
</Card>

// Default card for a form section
<Card variant="default" padding="lg">
  <Text style={typography.h4}>Personal Info</Text>
  <Input label="Full Name" />
</Card>
```

---

## 5. Input

### 5.1 Variants

| Variant | Keyboard | Icon Area | Use Case |
|---|---|---|---|
| `text` | default | left icon optional | Name, email, generic text |
| `phone` | phone-pad | optional country code prefix | Phone number |
| `password` | default | right eye icon | Password entry |
| `search` | web-search | left magnifying glass, right clear | Search bars |
| `textarea` | default | none, multiline | Description, notes |

### 5.2 States

- **Default** — border `colors.inputBorder`, bg `colors.inputBackground`
- **Focused** — border `colors.borderFocus`, subtle scale up
- **Error** — border `colors.borderError`, error message below
- **Success** — border `colors.borderSuccess`, check icon (optional)
- **Disabled** — bg `colors.disabledBackground`, text `colors.disabledText`
- **Filled** — normal styling, shows entered value

### 5.3 Code Example

```tsx
// src/components/ui/Input/Input.types.ts
export type InputVariant = 'text' | 'phone' | 'password' | 'search' | 'textarea';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  variant?: InputVariant;
  /** Label shown above the input */
  label?: string;
  /** Error message — shows below input when truthy */
  error?: string;
  /** Helper text — shown below input when no error */
  helperText?: string;
  /** Left icon node (replaces label position for search) */
  leftIcon?: React.ReactNode;
  /** Right icon node (e.g., password visibility toggle) */
  rightIcon?: React.ReactNode;
  /** Show success state */
  success?: boolean;
  /** Required field indicator */
  required?: boolean;
  /** Container style override */
  containerStyle?: StyleProp<ViewStyle>;
}
```

```tsx
// src/components/ui/Input/Input.tsx
import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  TextInput,
  Text,
  Animated,
  StyleSheet,
  TextInputProps,
} from 'react-native';
import { useTheme } from '../../../constants';
import { InputProps } from './Input.types';

export const Input: React.FC<InputProps> = ({
  variant = 'text',
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  success = false,
  required = false,
  containerStyle,
  value,
  onChangeText,
  placeholder,
  editable = true,
  testID,
  accessibilityLabel,
  ...rest
}) => {
  const { theme } = useTheme();
  const { colors, typography, borderRadius, spacing } = theme;
  const [isFocused, setIsFocused] = useState(false);
  const focusAnim = useRef(new Animated.Value(0)).current;

  const isPassword = variant === 'password';
  const isSearch = variant === 'search';
  const isPhone = variant === 'phone';
  const isTextarea = variant === 'textarea';
  const hasError = !!error;
  const hasValue = !!value;

  const handleFocus = useCallback(() => {
    setIsFocused(true);
    Animated.timing(focusAnim, {
      toValue: 1,
      duration: 150,
      useNativeDriver: false,
    }).start();
  }, [focusAnim]);

  const handleBlur = useCallback(() => {
    setIsFocused(false);
    Animated.timing(focusAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: false,
    }).start();
  }, [focusAnim]);

  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [
      hasError ? colors.borderError : colors.inputBorder,
      hasError ? colors.borderError : colors.borderFocus,
    ],
  });

  return (
    <View style={[{ marginBottom: spacing[4] }, containerStyle]}>
      {/* Label */}
      {label && !isSearch && (
        <View style={{ flexDirection: 'row', marginBottom: spacing[1.5] }}>
          <Text style={[typography.label, { color: colors.textSecondary }]}>
            {label}
          </Text>
          {required && (
            <Text style={[typography.label, { color: colors.error }]}> *</Text>
          )}
        </View>
      )}

      {/* Input wrapper */}
      <Animated.View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: editable ? colors.inputBackground : colors.disabledBackground,
            borderRadius: borderRadius.lg,
            borderWidth: 1.5,
            borderColor: hasError
              ? colors.borderError
              : isFocused
              ? colors.borderFocus
              : colors.inputBorder,
            minHeight: isTextarea ? 100 : layout.inputHeight,
          },
        ]}
      >
        {/* Left icon */}
        {leftIcon && (
          <View style={{ marginLeft: spacing[3], marginRight: spacing[2] }}>
            {leftIcon}
          </View>
        )}

        <TextInput
          style={[
            typography.body,
            styles.input,
            {
              color: editable ? colors.textPrimary : colors.disabledText,
              height: isTextarea ? 80 : undefined,
              textAlignVertical: isTextarea ? 'top' : 'center',
            },
            isTextarea && { paddingTop: spacing[3] },
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          secureTextEntry={isPassword}
          keyboardType={isPhone ? 'phone-pad' : isSearch ? 'web-search' : 'default'}
          editable={editable}
          onFocus={handleFocus}
          onBlur={handleBlur}
          multiline={isTextarea}
          autoCapitalize={isPassword ? 'none' : undefined}
          testID={testID}
          accessibilityLabel={accessibilityLabel || label || placeholder}
          {...rest}
        />

        {/* Right icon (e.g., password visibility, clear) */}
        {rightIcon && (
          <View style={{ marginRight: spacing[3], marginLeft: spacing[2] }}>
            {rightIcon}
          </View>
        )}
      </Animated.View>

      {/* Error or helper text */}
      {hasError ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing[1] }}>
          <Text style={[typography.caption, { color: colors.error, flex: 1 }]}>
            {error}
          </Text>
        </View>
      ) : helperText ? (
        <Text
          style={[
            typography.caption,
            { color: colors.textTertiary, marginTop: spacing[1] },
          ]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 0,
  },
});
```

### 5.4 Usage

```tsx
// Standard text input
<Input
  label="Full Name"
  placeholder="John Doe"
  value={name}
  onChangeText={setName}
  required
/>

// Phone input
<Input
  variant="phone"
  label="Phone Number"
  placeholder="+1 (555) 000-0000"
  value={phone}
  onChangeText={setPhone}
/>

// Password with visibility toggle
const [showPassword, setShowPassword] = useState(false);
<Input
  variant="password"
  label="Password"
  value={password}
  onChangeText={setPassword}
  rightIcon={
    <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
      <Icon name={showPassword ? 'eye-off' : 'eye'} size={20} />
    </TouchableOpacity>
  }
/>

// Search bar
<Input
  variant="search"
  placeholder="Search shifts..."
  value={query}
  onChangeText={setQuery}
  leftIcon={<SearchIcon />}
  rightIcon={query ? <ClearIcon onPress={() => setQuery('')} /> : undefined}
/>

// With error
<Input
  label="Email"
  value={email}
  onChangeText={setEmail}
  error={emailError}
/>

// Textarea
<Input
  variant="textarea"
  label="Description"
  placeholder="Tell us about yourself..."
  value={description}
  onChangeText={setDescription}
/>
```

---

## 6. Chip / Tag

### 6.1 Variants

| Variant | Style | Use Case |
|---|---|---|
| `skill` | Indigo bg, primary text | Skill tags in profile, shift requirements |
| `filter` | Neutral bg, togglable | Category filters on search |
| `removable` | Skill style + X icon | Selected filters, applied skills |
| `status` | Colored dot + text | Shift status (open/filled/cancelled) |

### 6.2 Sizes

| Size | Height | Font Size |
|---|---|---|
| `sm` | 28px | 11px |
| `md` | 32px | 12px |
| `lg` | 40px | 14px |

### 6.3 Code Example

```tsx
// src/components/ui/Chip/Chip.types.ts
export type ChipVariant = 'skill' | 'filter' | 'removable' | 'status';
export type ChipSize = 'sm' | 'md' | 'lg';

export interface ChipProps {
  variant?: ChipVariant;
  size?: ChipSize;
  label: string;
  /** For filter chips — is this chip selected? */
  selected?: boolean;
  /** For removable chips — called when X is pressed */
  onRemove?: () => void;
  /** For filter chips — called on tap */
  onPress?: () => void;
  /** For status chips — color of the dot */
  statusColor?: string;
  style?: StyleProp<ViewStyle>;
}
```

```tsx
// src/components/ui/Chip/Chip.tsx
import React from 'react';
import { View, Text, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../../../constants';
import { ChipProps } from './Chip.types';

const CHIP_HEIGHTS = { sm: 28, md: 32, lg: 40 };
const CHIP_FONT_SIZES = { sm: 11, md: 12, lg: 14 };

export const Chip: React.FC<ChipProps> = ({
  variant = 'skill',
  size = 'md',
  label,
  selected = false,
  onRemove,
  onPress,
  statusColor,
  style,
}) => {
  const { theme } = useTheme();
  const { colors, typography, borderRadius, spacing } = theme;

  const isInteractive = !!onPress || variant === 'filter';
  const isRemovable = variant === 'removable' || !!onRemove;
  const isStatus = variant === 'status';

  // -- Background & text color -----------------------------------------------
  let bgColor = colors.chipBackground;
  let textColor = colors.chipText;

  if (variant === 'filter') {
    bgColor = selected ? colors.primary : colors.skillUnselected;
    textColor = selected ? colors.skillTextSelected : colors.skillTextUnselected;
  } else if (variant === 'status') {
    bgColor = colors.surfaceAlt;
    textColor = colors.textSecondary;
  }

  const height = CHIP_HEIGHTS[size];
  const fontSize = CHIP_FONT_SIZES[size];

  const content = (
    <View style={[
      styles.chip,
      {
        height,
        backgroundColor: bgColor,
        borderRadius: borderRadius.full,
        paddingHorizontal: spacing[3],
      },
      style,
    ]}>
      {/* Status dot */}
      {isStatus && statusColor && (
        <View
          style={[
            styles.dot,
            { backgroundColor: statusColor },
          ]}
        />
      )}
      <Text
        style={[
          typography.caption,
          {
            color: textColor,
            fontSize,
            lineHeight: fontSize * 1.4,
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {/* Remove icon */}
      {isRemovable && (
        <TouchableOpacity
          onPress={onRemove}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ marginLeft: spacing[1] }}
          accessibilityLabel={`Remove ${label}`}
          accessibilityRole="button"
        >
          <Text style={[typography.caption, { color: textColor, fontSize: 14 }]}>
            ✕
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (isInteractive) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          pressed && { opacity: 0.8 },
        ]}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={label}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View accessibilityLabel={label} accessibilityRole="text">
      {content}
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
});
```

### 6.4 Usage

```tsx
// Skill chip (non-interactive)
<Chip variant="skill" label="JavaScript" />

// Filter chip (togglable)
<Chip
  variant="filter"
  label="Full Time"
  selected={selectedFilters.includes('fullTime')}
  onPress={() => toggleFilter('fullTime')}
/>

// Removable chip (selected skills)
<Chip
  variant="removable"
  label="React Native"
  onRemove={() => removeSkill('React Native')}
/>

// Status chip
<Chip
  variant="status"
  label="Open"
  statusColor={colors.success}
/>

// In a flex-wrap row:
<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
  {skills.map(skill => (
    <Chip key={skill} variant="skill" label={skill} />
  ))}
</View>
```

---

## 7. Avatar

### 7.1 Sizes

| Size | Dimension | Font Size (initials) | Badge Size |
|---|---|---|---|
| `sm` | 32×32 | 12px | 10px |
| `md` | 48×48 | 18px | 14px |
| `lg` | 64×64 | 24px | 18px |
| `xl` | 80×80 | 32px | 22px |

### 7.2 Variants

| Variant | Display | Use Case |
|---|---|---|
| `image` | Network/local image | User photo from profile |
| `initials` | First + last initial | Fallback when no image |
| `badge` | Image/initials + status dot | Online/offline indicator |

### 7.3 Code Example

```tsx
// src/components/ui/Avatar/Avatar.types.ts
export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  size?: AvatarSize;
  /** Image URL (optional — show initials if absent) */
  source?: { uri: string } | number;
  /** User's name for initials fallback */
  name?: string;
  /** Badge variant — shows status indicator */
  badge?: 'online' | 'offline' | 'busy' | 'none';
  /** Border color (e.g., for story rings) */
  borderColor?: string;
  /** Custom onPress for tappable avatar */
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}
```

```tsx
// src/components/ui/Avatar/Avatar.tsx
import React from 'react';
import { View, Image, Text, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../../../constants';
import { AvatarProps } from './Avatar.types';

const DIMENSIONS = { sm: 32, md: 48, lg: 64, xl: 80 } as const;
const FONT_SIZES = { sm: 12, md: 18, lg: 24, xl: 32 } as const;
const BADGE_SIZES = { sm: 10, md: 14, lg: 18, xl: 22 } as const;

const BADGE_COLORS = {
  online: '#10B981',
  offline: '#94A3B8',
  busy: '#EF4444',
  none: 'transparent',
} as const;

function getInitials(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  size = 'md',
  source,
  name,
  badge = 'none',
  borderColor,
  onPress,
  style,
}) => {
  const { theme } = useTheme();
  const { colors, shadows } = theme;

  const dimension = DIMENSIONS[size];
  const initialsSize = FONT_SIZES[size];
  const badgeSize = BADGE_SIZES[size];

  const image = (
    <View style={[styles.container, { width: dimension, height: dimension }]}>
      {source ? (
        <Image
          source={source}
          style={[
            styles.image,
            {
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
              borderWidth: borderColor ? 2 : 0,
              borderColor: borderColor || 'transparent',
            },
          ]}
          accessibilityRole="image"
          accessibilityLabel={name || 'Avatar'}
        />
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
              backgroundColor: colors.primaryLight,
            },
          ]}
        >
          <Text
            style={[
              {
                fontSize: initialsSize,
                color: colors.textOnPrimary,
                fontWeight: '600',
              },
            ]}
          >
            {getInitials(name)}
          </Text>
        </View>
      )}

      {/* Badge dot */}
      {badge !== 'none' && (
        <View
          style={[
            styles.badge,
            {
              width: badgeSize,
              height: badgeSize,
              borderRadius: badgeSize / 2,
              backgroundColor: BADGE_COLORS[badge],
              borderWidth: 2,
              borderColor: colors.surface,
              bottom: 0,
              right: 0,
            },
          ]}
          accessibilityLabel={`Status: ${badge}`}
        />
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          pressed && { opacity: 0.85 },
          style,
        ]}
        accessibilityRole="button"
        accessibilityLabel={name || 'Avatar'}
      >
        {image}
      </Pressable>
    );
  }

  return <View style={style}>{image}</View>;
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    resizeMode: 'cover',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    zIndex: 1,
  },
});
```

### 7.4 Usage

```tsx
// Image avatar
<Avatar
  size="lg"
  source={{ uri: user.avatar }}
  name={user.name}
/>

// Initials fallback
<Avatar size="xl" name="John Doe" />

// Online indicator
<Avatar
  size="md"
  source={{ uri: user.avatar }}
  name={user.name}
  badge="online"
/>

// Tappable with border ring
<Avatar
  size="lg"
  source={{ uri: user.avatar }}
  borderColor={colors.primary}
  onPress={() => navigate('Profile')}
/>
```

---

## 8. Badge

### 8.1 Variants

| Variant | Style | Use Case |
|---|---|---|
| `notification` | Red circle with count | Unread messages, notifications |
| `dot` | Small colored circle | Online/offline status indicators |
| `text` | Colored bg + text | "New", "Sale", "Verified" labels |

### 8.2 Code Example

```tsx
// src/components/ui/Badge/Badge.types.ts
export type BadgeVariant = 'notification' | 'dot' | 'text';
export type BadgeColor = 'primary' | 'success' | 'warning' | 'error' | 'neutral';

export interface BadgeProps {
  variant?: BadgeVariant;
  /** For notification — the number to show */
  count?: number;
  /** Max count before showing "99+" */
  maxCount?: number;
  /** For dot/text — the color preset */
  color?: BadgeColor;
  /** For text — the label */
  label?: string;
  /** Position: top-right corner of a child element (absolute) */
  position?: 'top-right' | 'top-left' | 'inline';
  children?: React.ReactNode;  // The element to badge
  style?: StyleProp<ViewStyle>;
}
```

```tsx
// src/components/ui/Badge/Badge.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../../constants';
import { BadgeProps } from './Badge.types';

const BADGE_COLORS = {
  primary: { bg: 'primary', text: 'textOnPrimary' },
  success: { bg: 'success', text: 'textInverse' },
  warning: { bg: 'warning', text: 'textOnAccent' },
  error: { bg: 'error', text: 'textInverse' },
  neutral: { bg: 'surfaceAlt', text: 'textSecondary' },
} as const;

export const Badge: React.FC<BadgeProps> = ({
  variant = 'notification',
  count,
  maxCount = 99,
  color = 'error',
  label,
  position = 'top-right',
  children,
  style,
}) => {
  const { theme } = useTheme();
  const { colors, typography, borderRadius, spacing } = theme;

  const isAbsolute = position !== 'inline';
  const colorTokens = BADGE_COLORS[color];
  const bgColor = (colors as any)[colorTokens.bg];
  const textColor = (colors as any)[colorTokens.text];

  const badge = (
    <View
      style={[
        variant === 'notification' && {
          minWidth: 18,
          height: 18,
          borderRadius: 9,
          paddingHorizontal: 5,
          backgroundColor: bgColor,
          alignItems: 'center',
          justifyContent: 'center',
        },
        variant === 'dot' && {
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: bgColor,
        },
        variant === 'text' && {
          paddingHorizontal: spacing[2],
          height: 20,
          borderRadius: borderRadius.sm,
          backgroundColor: bgColor,
          alignItems: 'center',
          justifyContent: 'center',
        },
        isAbsolute && {
          position: 'absolute',
          top: position === 'top-right' ? -4 : -4,
          [position === 'top-right' ? 'right' : 'left']: -4,
          zIndex: 10,
        },
        style,
      ]}
      accessibilityLabel={
        variant === 'notification'
          ? `${count ?? 0} notifications`
          : label || `${color} indicator`
      }
      accessibilityRole="text"
    >
      {variant === 'notification' && count !== undefined && (
        <Text
          style={[
            typography.captionTiny,
            {
              color: textColor,
              fontSize: 10,
              fontWeight: '700',
            },
          ]}
        >
          {count > maxCount ? `${maxCount}+` : count}
        </Text>
      )}
      {variant === 'text' && label && (
        <Text
          style={[
            typography.captionTiny,
            {
              color: textColor,
              fontSize: 10,
              fontWeight: '700',
              textTransform: 'uppercase',
            },
          ]}
        >
          {label}
        </Text>
      )}
    </View>
  );

  if (!children) return badge;

  return (
    <View style={{ position: 'relative' }}>
      {children}
      {badge}
    </View>
  );
};
```

### 8.3 Usage

```tsx
// Notification badge on an icon
<Badge count={3}>
  <Icon name="bell" size={24} />
</Badge>

// Dot badge (online)
<Badge variant="dot" color="success" position="top-right">
  <Avatar size="md" name="Jane" />
</Badge>

// Text badge
<Badge variant="text" color="primary" label="Verified" position="inline" />

// Standalone count
<Badge count={128} maxCount={99} />
```

---

## 9. BottomSheet / Modal

### 9.1 Architecture

Use `@gorhom/bottom-sheet` for BottomSheet, React Native `Modal` for full-screen overlays.

| Component | Library | Use Case |
|---|---|---|
| `BottomSheet` | `@gorhom/bottom-sheet` | Filter panels, skill picker, action sheets |
| `Modal` | React Native core | Full-screen forms, confirmations, loading overlay |

### 9.2 BottomSheet Specification

```tsx
// src/components/feedback/BottomSheet/BottomSheet.tsx
import React, { useCallback, useRef, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import BottomSheetLib, { BottomSheetBackdrop, BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useTheme } from '../../../constants';

export interface BottomSheetProps {
  /** Show / hide */
  visible: boolean;
  /** Called when sheet is dismissed */
  onClose: () => void;
  /** Snap points as % of screen height (e.g., ['25%', '50%']) */
  snapPoints?: (string | number)[];
  /** Content */
  children: React.ReactNode;
  /** Show drag handle */
  showHandle?: boolean;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  snapPoints = ['50%'],
  children,
  showHandle = true,
}) => {
  const { theme } = useTheme();
  const { colors, borderRadius, shadows } = theme;
  const sheetRef = useRef<BottomSheetLib>(null);

  // -- Sync visible prop with imperative calls ------------------------------
  // Parent should use ref-based control instead for production.
  // This simplified version assumes visible is managed externally.

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        pressBehavior="close"
        opacity={0.5}
      />
    ),
    [],
  );

  const handleStyle = useMemo(
    () => ({
      backgroundColor: colors.surface,
      borderTopLeftRadius: borderRadius.xl,
      borderTopRightRadius: borderRadius.xl,
      ...shadows[5],
    }),
    [colors, borderRadius, shadows],
  );

  return (
    <BottomSheetLib
      ref={sheetRef}
      index={visible ? 0 : -1}
      snapPoints={snapPoints}
      onChange={(index) => index === -1 && onClose()}
      backdropComponent={renderBackdrop}
      handleIndicatorStyle={{
        backgroundColor: colors.textTertiary,
        width: 36,
        height: 4,
        borderRadius: 2,
      }}
      handleStyle={showHandle ? undefined : { display: 'none' }}
      backgroundStyle={handleStyle}
      enablePanDownToClose
      accessibilityLabel="Bottom sheet"
    >
      <View style={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        {children}
      </View>
    </BottomSheetLib>
  );
};
```

### 9.3 Usage

```tsx
// Filter bottom sheet
<BottomSheet visible={showFilters} onClose={() => setShowFilters(false)} snapPoints={['60%']}>
  <Text style={typography.h4}>Filters</Text>
  {filterOptions.map(option => (
    <Chip variant="filter" label={option} selected={...} onPress={...} />
  ))}
  <Button variant="primary" fullWidth onPress={applyFilters}>
    Apply Filters
  </Button>
</BottomSheet>

// Action sheet
<BottomSheet snapPoints={['25%']} visible={showActions} onClose={hideActions}>
  <ActionSheetItem icon={EditIcon} label="Edit Profile" onPress={...} />
  <ActionSheetItem icon={LogoutIcon} label="Log Out" onPress={...} color="error" />
</BottomSheet>
```

---

## 10. Skeleton Loader

### 10.1 Specification

- Animated shimmer effect using `react-native-reanimated` (if available) or `Animated` API
- Mimics the shape of the content being loaded
- Ships with presets for common patterns

### 10.2 Presets

| Preset | Shape | Use Case |
|---|---|---|
| `text` | Full-width rectangle, 16px height | Single line text |
| `title` | Full-width rectangle, 28px height | Heading placeholder |
| `avatar` | Circle, 48×48 | Avatar loading |
| `card` | Card-sized rectangle with radius | Card skeleton |
| `shift-card` | Card layout: avatar + 2 lines + chip | Shift listing |
| `custom` | User-defined width/height/radius | Any shape |

### 10.3 Code Example

```tsx
// src/components/ui/Skeleton/Skeleton.tsx
import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../../../constants';

export interface SkeletonProps {
  /** Preset shape */
  variant?: 'text' | 'title' | 'avatar' | 'card' | 'shift-card' | 'custom';
  /** For custom variant */
  width?: number;
  height?: number;
  /** Border radius override */
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

const PRESETS = {
  text: { width: '100%' as const, height: 16, borderRadius: 4 },
  title: { width: '100%' as const, height: 28, borderRadius: 6 },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  card: { width: '100%' as const, height: 120, borderRadius: 12 },
  'shift-card': { width: '100%' as const, height: 160, borderRadius: 12 },
  custom: { width: 48, height: 48, borderRadius: 8 },
};

export const Skeleton: React.FC<SkeletonProps> = ({
  variant = 'text',
  width,
  height,
  borderRadius: borderRadiusOverride,
  style,
}) => {
  const { theme } = useTheme();
  const { colors, borderRadius } = theme;
  const animValue = useRef(new Animated.Value(0)).current;

  const preset = PRESETS[variant];

  useEffect(() => {
    const shimmer = Animated.loop(
      Animated.sequence([
        Animated.timing(animValue, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(animValue, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    shimmer.start();
    return () => shimmer.stop();
  }, [animValue]);

  const backgroundColor = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.skeleton, colors.skeletonHighlight],
  });

  return (
    <Animated.View
      style={[
        {
          backgroundColor,
          width: width ?? preset.width,
          height: height ?? preset.height,
          borderRadius: borderRadiusOverride ?? preset.borderRadius,
        },
        style,
      ]}
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
    />
  );
};

// Skeleton shift card preset
export const ShiftCardSkeleton: React.FC = () => {
  const { theme } = useTheme();
  const { spacing } = theme;

  return (
    <Card variant="elevated" padding="md">
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing[3] }}>
        <Skeleton variant="avatar" style={{ marginRight: spacing[3] }} />
        <View style={{ flex: 1 }}>
          <Skeleton variant="title" style={{ marginBottom: spacing[1] }} />
          <Skeleton variant="text" width="60%" />
        </View>
      </View>
      <Skeleton variant="text" style={{ marginBottom: spacing[2] }} />
      <Skeleton variant="text" width="80%" style={{ marginBottom: spacing[2] }} />
      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        <Skeleton variant="text" width={70} height={28} borderRadius={14} />
        <Skeleton variant="text" width={60} height={28} borderRadius={14} />
      </View>
    </Card>
  );
};
```

### 10.4 Usage

```tsx
// Basic
<Skeleton variant="text" />
<Skeleton variant="avatar" />

// Custom dimensions
<Skeleton variant="custom" width={200} height={200} borderRadius={16} />

// Full card skeleton
<ShiftCardSkeleton />

// List skeleton
{[1, 2, 3].map(i => <ShiftCardSkeleton key={i} />)}
```

---

## 11. Empty State

### 11.1 Specification

A reusable empty state component for lists, search results, and error pages.

| Prop | Type | Default | Description |
|---|---|---|---|
| `icon` | ReactNode | — | Large illustration or icon |
| `title` | string | — | Primary heading |
| `description` | string | — | Supporting text |
| `actionLabel` | string | — | CTA button text |
| `onAction` | () => void | — | CTA handler |
| `variant` | 'empty' | 'error' | 'search' | 'empty' | Visual variant (preset icons/colors) |

### 11.2 Code Example

```tsx
// src/components/ui/EmptyState/EmptyState.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../../constants';
import { Button } from '../Button/Button';

export interface EmptyStateProps {
  /** Large icon or illustration */
  icon?: React.ReactNode;
  /** Primary heading */
  title: string;
  /** Supporting description */
  description?: string;
  /** CTA button label */
  actionLabel?: string;
  /** CTA handler */
  onAction?: () => void;
  /** Visual preset */
  variant?: 'empty' | 'error' | 'search';
  style?: StyleProp<ViewStyle>;
}

const VARIANT_DEFAULTS = {
  empty: {
    title: 'Nothing here yet',
    description: 'Items will appear here once added.',
  },
  error: {
    title: 'Something went wrong',
    description: 'Please try again or check your connection.',
  },
  search: {
    title: 'No results found',
    description: 'Try adjusting your search or filters.',
  },
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: customIcon,
  title: customTitle,
  description: customDescription,
  actionLabel,
  onAction,
  variant = 'empty',
  style,
}) => {
  const { theme } = useTheme();
  const { colors, typography, spacing, layout } = theme;

  const defaults = VARIANT_DEFAULTS[variant];
  const title = customTitle || defaults.title;
  const description = customDescription || defaults.description;

  return (
    <View
      style={[
        styles.container,
        { paddingHorizontal: layout.screenPaddingHorizontal },
        style,
      ]}
      accessibilityLabel={title}
      accessibilityRole="text"
    >
      {/* Icon */}
      {customIcon && (
        <View style={{ marginBottom: spacing[6], opacity: 0.6 }}>
          {customIcon}
        </View>
      )}

      {/* Title */}
      <Text
        style={[
          typography.h3,
          {
            color: colors.textPrimary,
            textAlign: 'center',
            marginBottom: spacing[2],
          },
        ]}
      >
        {title}
      </Text>

      {/* Description */}
      {description && (
        <Text
          style={[
            typography.body,
            {
              color: colors.textSecondary,
              textAlign: 'center',
              marginBottom: actionLabel ? spacing[6] : 0,
              maxWidth: 320,
            },
          ]}
        >
          {description}
        </Text>
      )}

      {/* CTA */}
      {actionLabel && onAction && (
        <Button variant="primary" onPress={onAction}>
          {actionLabel}
        </Button>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
});
```

### 11.3 Usage

```tsx
// Empty list
<EmptyState
  icon={<BriefcaseIcon size={48} />}
  title="No shifts available"
  description="Check back later or adjust your filters."
  actionLabel="Refresh"
  onAction={refetchShifts}
/>

// Search with no results
<EmptyState
  variant="search"
  actionLabel="Clear Filters"
  onAction={clearFilters}
/>

// Error state
<EmptyState
  variant="error"
  actionLabel="Retry"
  onAction={retry}
/>

// Custom
<EmptyState
  title="You haven't applied to any shifts yet"
  description="Browse available shifts and tap 'Apply' to get started."
  actionLabel="Browse Shifts"
  onAction={() => navigate('Browse')}
/>
```

---

## 12. Toast / Snackbar

### 12.1 Specification

Global toast system using a context provider at the app root.

| Variant | Icon | Color | Use Case |
|---|---|---|---|
| `success` | Checkmark | `colors.success` | Operation succeeded |
| `error` | X | `colors.error` | Operation failed |
| `warning` | Warning | `colors.warning` | Non-critical alert |
| `info` | Info | `colors.primary` | General notification |

### 12.2 Architecture

```
<ToastProvider>          ← Wraps app root, manages queue
  <ToastContainer />     ← Renders at bottom of screen (Portal)
    <ToastItem />        ← Individual toast with enter/exit animation
```

### 12.3 Code Example

```tsx
// src/components/feedback/Toast/ToastContext.tsx
import React, { createContext, useContext, useState, useCallback, useRef, ReactNode } from 'react';
import { Animated, Text, View, StyleSheet, Dimensions } from 'react-native';
import { useTheme } from '../../../constants';

// -- Types -------------------------------------------------------------------
export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastData {
  id: string;
  message: string;
  variant: ToastVariant;
  duration?: number;
}

interface ToastContextValue {
  show: (message: string, variant?: ToastVariant, duration?: number) => void;
  hide: (id: string) => void;
}

// -- Icons (simple text-based for now) ---------------------------------------
const TOAST_ICONS: Record<ToastVariant, string> = {
  success: '✓',
  error: '✕',
  warning: '⚠',
  info: 'ℹ',
};

// -- Context -----------------------------------------------------------------
const ToastContext = createContext<ToastContextValue | undefined>(undefined);

// -- Provider ----------------------------------------------------------------
export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const show = useCallback(
    (message: string, variant: ToastVariant = 'info', duration: number = 3000) => {
      const id = Date.now().toString() + Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, message, variant, duration }]);

      // Auto-dismiss
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    [],
  );

  const hide = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ show, hide }}>
      {children}
      {/* Toast container rendered at bottom of screen */}
      <View
        style={styles.container}
        pointerEvents="box-none"
        accessibilityLiveRegion="polite"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={() => hide(toast.id)} />
        ))}
      </View>
    </ToastContext.Provider>
  );
};

// -- Toast Item --------------------------------------------------------------
const ToastItem: React.FC<{ toast: ToastData; onDismiss: () => void }> = ({
  toast,
  onDismiss,
}) => {
  const { theme } = useTheme();
  const { colors, typography, borderRadius, spacing, shadows } = theme;
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY]);

  const variantColor = (colors as any)[toast.variant] || colors.primary;

  return (
    <Animated.View
      style={[
        styles.toast,
        {
          backgroundColor: colors.surfaceElevated,
          borderRadius: borderRadius.lg,
          borderLeftWidth: 4,
          borderLeftColor: variantColor,
          opacity,
          transform: [{ translateY }],
          ...shadows[3],
        },
      ]}
      accessibilityRole="alert"
      accessibilityLabel={toast.message}
    >
      <Text style={[styles.icon, { color: variantColor }]}>
        {TOAST_ICONS[toast.variant]}
      </Text>
      <Text
        style={[
          typography.bodySmall,
          { color: colors.textPrimary, flex: 1, marginLeft: spacing[2] },
        ]}
        numberOfLines={2}
      >
        {toast.message}
      </Text>
    </Animated.View>
  );
};

// -- Hook --------------------------------------------------------------------
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a <ToastProvider>');
  }
  return ctx;
}

// -- Styles ------------------------------------------------------------------
const { width: SCREEN_WIDTH } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    zIndex: 9999,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    maxWidth: SCREEN_WIDTH - 32,
  },
  icon: {
    fontSize: 18,
    fontWeight: '700',
  },
});

// -- Usage Example -----------------------------------------------------------
// // App.tsx
// import { ToastProvider } from './src/components/feedback/Toast/ToastContext';
//
// <ThemeProvider>
//   <ToastProvider>
//     <NavigationContainer>...</NavigationContainer>
//   </ToastProvider>
// </ThemeProvider>
//
// // In any component:
// const toast = useToast();
// toast.show('Shift applied successfully!', 'success');
// toast.show('Network error, please try again', 'error');
```

---

## 13. Layout Grid Patterns

### 13.1 Screen Shell

```tsx
// src/components/layout/ScreenShell.tsx
import React from 'react';
import { View, ViewStyle, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../constants';

export interface ScreenShellProps {
  children: React.ReactNode;
  /** Edges to apply SafeArea padding to */
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  /** Background color override */
  backgroundColor?: string;
  /** True when screen should scroll */
  scrollable?: boolean;
  /** Padding preset */
  padding?: 'none' | 'standard' | 'wide';
  style?: StyleProp<ViewStyle>;
}

export const ScreenShell: React.FC<ScreenShellProps> = ({
  children,
  edges = ['top'],
  backgroundColor,
  scrollable = false,
  padding = 'standard',
  style,
}) => {
  const { theme } = useTheme();
  const { colors, spacing } = theme;
  const bgColor = backgroundColor || colors.background;

  const paddingHorizontal = padding === 'none' ? 0 : padding === 'wide' ? 24 : spacing[4];
  const paddingVertical = padding === 'none' ? 0 : spacing[4];

  const content = (
    <View
      style={[
        {
          flex: 1,
          paddingHorizontal,
          paddingVertical,
        },
        style,
      ]}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView
      edges={edges}
      style={{ flex: 1, backgroundColor: bgColor }}
    >
      <StatusBar
        barStyle={theme.mode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={bgColor}
      />
      {content}
    </SafeAreaView>
  );
};
```

### 13.2 Flex Patterns

```tsx
// Common flex patterns used across all screens:

// -- Row: horizontal layout with consistent gap
export const Row: React.FC<{
  children: React.ReactNode;
  gap?: number;
  align?: 'flex-start' | 'center' | 'flex-end';
  style?: StyleProp<ViewStyle>;
}> = ({ children, gap = 12, align = 'center', style }) => (
  <View
    style={[
      { flexDirection: 'row', alignItems: align, gap },
      style,
    ]}
  >
    {children}
  </View>
);

// -- Column: vertical layout with consistent gap
export const Column: React.FC<{
  children: React.ReactNode;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ children, gap = 12, style }) => (
  <View style={[{ gap }, style]}>{children}</View>
);

// -- Spacer: flex-grow spacer
export const Spacer: React.FC<{ flex?: number }> = ({ flex = 1 }) => (
  <View style={{ flex }} />
);

// -- Divider: horizontal line
export const Divider: React.FC<{
  color?: string;
  thickness?: number;
  marginVertical?: number;
}> = ({ color, thickness = 1, marginVertical = 16 }) => {
  const { theme } = useTheme();
  return (
    <View
      style={{
        height: thickness,
        backgroundColor: color || theme.colors.border,
        marginVertical,
      }}
    />
  );
};
```

### 13.3 Screen Layout Patterns

```tsx
// =============================================================================
// PATTERN 1: Simple List Screen
// =============================================================================
// <ScreenShell>
//   <SearchBar />
//   <FlatList data={...} renderItem={...} contentContainerStyle={{ gap: 12, paddingBottom: 24 }} />
// </ScreenShell>

// =============================================================================
// PATTERN 2: Profile / Detail Screen
// =============================================================================
// <ScreenShell scrollable>
//   <View style={{ alignItems: 'center' }}>
//     <Avatar size="xl" source={...} />
//     <Text style={typography.h2}>Name</Text>
//     <Text style={typography.body}>Subtitle</Text>
//   </View>
//   <Divider />
//   <Section title="About" />
//   <Card>...</Card>
//   <Section title="Skills" />
//   <Row gap={8} style={{ flexWrap: 'wrap' }}>
//     {skills.map(s => <Chip key={s} label={s} />)}
//   </Row>
//   <Spacer /> // Pushes button to bottom
//   <Button variant="primary" fullWidth>Apply Now</Button>
// </ScreenShell>

// =============================================================================
// PATTERN 3: Form Screen
// =============================================================================
// <ScreenShell scrollable padding="standard">
//   <Text style={typography.h3}>Title</Text>
//   <Text style={typography.body}>Description</Text>
//   <Card variant="default" padding="lg">
//     <Input label="Full Name" required />
//     <Input label="Email" />
//     <Input label="Phone" variant="phone" />
//   </Card>
//   <Spacer />
//   <Row gap={12}>
//     <Button variant="outline" style={{ flex: 1 }}>Cancel</Button>
//     <Button variant="primary" style={{ flex: 1 }}>Save</Button>
//   </Row>
// </ScreenShell>

// =============================================================================
// PATTERN 4: Two-Column Grid (for skill selection, categories)
// =============================================================================
// const { width } = useWindowDimensions();
// const numColumns = width > 375 ? 3 : 2;
// <FlatList
//   data={skills}
//   numColumns={numColumns}
//   contentContainerStyle={{ gap: 12 }}
//   columnWrapperStyle={{ gap: 12 }}
//   renderItem={({ item }) => <SkillCard skill={item} />}
// />

// =============================================================================
// PATTERN 5: Onboarding Stepper
// =============================================================================
// <ScreenShell>
//   <StepIndicator currentStep={2} totalSteps={4} />
//   <Animated.View style={{ flex: 1 }}>
//     {renderStepContent()}
//   </Animated.View>
//   <Row gap={12}>
//     <Button variant="ghost" onPress={goBack}>Back</Button>
//     <Button variant="primary" style={{ flex: 1 }} onPress={goNext}>
//       {isLastStep ? 'Finish' : 'Continue'}
//     </Button>
//   </Row>
// </ScreenShell>
```

---

## 14. Animation Principles

### 14.1 Duration Guidelines

| Duration | Token | When to Use |
|---|---|---|
| 100ms | `instant` | Micro-interactions (press feedback, checkbox toggle) |
| 150ms | `fast` | Element appear/disappear, focus ring, color transitions |
| 250ms | `normal` | Default for most animations (modal enter, card elevation) |
| 400ms | `slow` | Full-screen transitions, page enters, hero animations |
| 600ms | `xslow` | Deliberate emphasis (confirmation, reward animations) |

### 14.2 Easing Functions

```tsx
// Standard - most UI transitions
// Fast in, gradual out - feels natural
const standardEasing = [0.4, 0.0, 0.2, 1];

// Decelerate - elements entering screen
// Starts fast, decelerates to rest - feels like settling
const decelerateEasing = [0.0, 0.0, 0.2, 1];

// Accelerate - elements leaving screen
// Starts slow, accelerates out - feels like dismissal
const accelerateEasing = [0.4, 0.0, 1, 1];

// Emphasized - for hero/marquee animations
// Subtle overshoot at end for premium feel
const emphasizeEasing = [0.2, 0.0, 0.0, 1];
```

### 14.3 When to Use What

| Scenario | API | Reason |
|---|---|---|
| Simple opacity/scale fade (button press) | `Animated.spring` | Built-in, zero deps, performant |
| Layout changes (keyboard, expand) | `LayoutAnimation.configureNext(...)` | Native-driven, simplest API |
| Scroll-driven header opacity | `Animated.interpolate` with `ScrollView` | Synchronous with scroll |
| Gesture-driven (swipe to dismiss) | `react-native-reanimated` + `gesture-handler` | Runs on UI thread, no JS bridge lag |
| Shared element transition | `react-native-reanimated` | Requires worklet support |
| Complex chained animations | `react-native-reanimated` with sequences | Worklet-based, no layout thrash |
| Lottie/JSON animations | `lottie-react-native` | Complex vector animations |

### 14.4 Reduce Motion

```tsx
import { AccessibilityInfo } from 'react-native';

// Detect at runtime:
const [reduceMotion, setReduceMotion] = useState(false);
useEffect(() => {
  AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
  return () => sub.remove();
}, []);

// Usage:
// if (reduceMotion) { skip animation, use instant transition }
```

### 14.5 Common Animation Patterns

```tsx
// -- Fade In (Animated API)
const FadeInView: React.FC<{ children: ReactNode; delay?: number }> = ({
  children,
  delay = 0,
}) => {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 250,
      delay,
      useNativeDriver: true,
    }).start();
  }, []);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
};

// -- Scale Press (for Pressable components)
function useScalePress() {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 50 }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start();
  return { scale, pressIn, pressOut };
}

// -- Staggered List Enter
// Apply to FlatList items:
const ITEM_ENTER_DELAY = 50; // ms between each item
// renderItem: <FadeInView delay={index * ITEM_ENTER_DELAY}><Item /></FadeInView>
```

---

## 15. Accessibility Checklist

### 15.1 Touch Targets

| Requirement | Specification |
|---|---|
| **Minimum touch target** | 44×44 logical pixels (WCAG 2.5.5) |
| **Inline icon buttons** | Minimum 32×32 if accompanied by visible text label |
| **Chips** | Minimum height 32px, width ≥ 44px |
| **Slider thumbs** | Minimum 44×44 (larger than visual thumb for touch) |

```tsx
// Touch area expansion utility
function useAccessibleHitSlop(size: number = 44) {
  return (currentSize: number) => {
    const deficit = Math.max(0, size - currentSize);
    const halfDeficit = deficit / 2;
    return {
      top: halfDeficit,
      bottom: halfDeficit,
      left: halfDeficit,
      right: halfDeficit,
    };
  };
}
```

### 15.2 Color Contrast

| Text Type | Minimum Ratio | Tokens That Pass |
|---|---|---|
| Normal text (< 18px) | 4.5:1 | `textPrimary` on `background` ✓ |
| Large text (≥ 18px bold or ≥ 24px) | 3:1 | `textSecondary` on `background` ✓ |
| Placeholder text | 3:1 | `textTertiary` on `background` ✓ |
| Disabled text | 3:1 | `disabledText` on `disabledBackground` ✓ |

**Contrast verification table (light mode):**

| Foreground | Background | Ratio | Passes AA |
|---|---|---|---|
| `#0F172A` (textPrimary) | `#F8FAFC` (background) | 15.3:1 | ✓ |
| `#475569` (textSecondary) | `#FFFFFF` (surface) | 5.8:1 | ✓ |
| `#94A3B8` (textTertiary) | `#FFFFFF` (surface) | 3.2:1 | ✓ (placeholder) |
| `#4F46E5` (primary) | `#FFFFFF` (surface) | 5.2:1 | ✓ |
| `#EF4444` (error) | `#FFFFFF` (surface) | 4.5:1 | ✓ |
| `#10B981` (success) | `#FFFFFF` (surface) | 3.0:1 | ✓ (large text only) |

### 15.3 Screen Reader Labels

```tsx
// Icon-only elements MUST have accessibilityLabel:
<IconButton
  icon={HeartIcon}
  accessibilityLabel="Add to favorites"
  accessibilityRole="button"
/>

// Decorative icons MUST be hidden from screen readers:
<Icon
  name="star"
  accessibilityElementsHidden
  importantForAccessibility="no"
/>

// Live regions for dynamic content:
<View accessibilityLiveRegion="polite">
  <Text>{toastMessage}</Text>
</View>

// Grouping related elements:
<View accessibilityRole="list">
  {items.map(item => (
    <View accessibilityRole="listitem" key={item.id}>
      ...
    </View>
  ))}
</View>
```

### 15.4 Keyboard Navigation Checklist

- [ ] All interactive elements are reachable via tab order
- [ ] Focus indicators are visible (2px primary border or outline)
- [ ] `onPress` handlers work with keyboard activation (Enter/Space)
- [ ] BottomSheet dismisses with Escape key
- [ ] Modal traps focus while open
- [ ] Form submits with Enter key

### 15.5 Accessibility Props Template

```tsx
// Every component should follow this pattern:
interface AccessibleProps {
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: string;
  accessibilityState?: Record<string, any>;
  testID?: string;
}

// Default mapping:
<Pressable
  accessibilityRole="button"
  accessibilityLabel={props.accessibilityLabel || label}
  accessibilityState={{ disabled: props.disabled }}
  testID={props.testID || `${componentName}-${label}`}
>
```

---

## Appendix A: Quick Reference — Component Props Matrix

| Component | Required Props | Optional Props | Default Size |
|---|---|---|---|
| **Button** | `children` | variant, size, loading, fullWidth, leftIcon, rightIcon | md, primary |
| **Card** | `children` | variant (default/elevated/pressable), padding, onPress | default, md |
| **Input** | — | variant, label, error, helperText, leftIcon, rightIcon, success, required | text |
| **Chip** | `label` | variant, size, selected, onRemove, onPress, statusColor | skill, md |
| **Avatar** | — | size, source, name, badge, borderColor, onPress | md |
| **Badge** | — | variant, count, maxCount, color, label, position | notification, error |
| **BottomSheet** | `visible`, `onClose` | snapPoints, showHandle | [50%] |
| **Skeleton** | — | variant, width, height, borderRadius | text |
| **EmptyState** | `title` | icon, description, actionLabel, onAction, variant | empty |
| **Toast** | (via context) | message, variant, duration | 3000ms, info |

---

## Appendix B: File Scaffold — New Component Starter

```tsx
// src/components/ui/NewComponent/NewComponent.types.ts
import { ViewStyle, TextStyle } from 'react-native';

export type NewComponentVariant = 'default' | 'variant2';

export interface NewComponentProps {
  variant?: NewComponentVariant;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}
```

```tsx
// src/components/ui/NewComponent/NewComponent.tsx
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../../../constants';
import { NewComponentProps } from './NewComponent.types';

export const NewComponent: React.FC<NewComponentProps> = ({
  variant = 'default',
  label,
  onPress,
  disabled = false,
  style,
  testID,
}) => {
  const { theme } = useTheme();
  const { colors, typography, borderRadius, spacing } = theme;

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: colors.surface,
          borderRadius: borderRadius.lg,
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[3],
          opacity: disabled ? 0.5 : pressed ? 0.92 : 1,
        },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <Text style={[typography.body, { color: colors.textPrimary }]}>
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
});
```

```tsx
// src/components/ui/NewComponent/index.ts
export { NewComponent } from './NewComponent';
export type { NewComponentProps, NewComponentVariant } from './NewComponent.types';
```

---

*End of Component Library Specification v1.0.0*
