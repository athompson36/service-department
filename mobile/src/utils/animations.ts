/**
 * Animation Utilities
 * Reusable animation helpers for React Native
 */

import { Animated, Easing } from 'react-native';

/**
 * Fade in animation
 */
export function fadeIn(duration: number = 300): Animated.CompositeAnimation {
  const animValue = new Animated.Value(0);
  
  return Animated.timing(animValue, {
    toValue: 1,
    duration,
    easing: Easing.out(Easing.ease),
    useNativeDriver: true,
  });
}

/**
 * Fade out animation
 */
export function fadeOut(duration: number = 300): Animated.CompositeAnimation {
  const animValue = new Animated.Value(1);
  
  return Animated.timing(animValue, {
    toValue: 0,
    duration,
    easing: Easing.in(Easing.ease),
    useNativeDriver: true,
  });
}

/**
 * Slide in from bottom
 */
export function slideInBottom(duration: number = 300): Animated.CompositeAnimation {
  const animValue = new Animated.Value(100);
  
  return Animated.timing(animValue, {
    toValue: 0,
    duration,
    easing: Easing.out(Easing.ease),
    useNativeDriver: true,
  });
}

/**
 * Slide out to bottom
 */
export function slideOutBottom(duration: number = 300): Animated.CompositeAnimation {
  const animValue = new Animated.Value(0);
  
  return Animated.timing(animValue, {
    toValue: 100,
    duration,
    easing: Easing.in(Easing.ease),
    useNativeDriver: true,
  });
}

/**
 * Scale animation
 */
export function scale(
  from: number = 0,
  to: number = 1,
  duration: number = 300
): Animated.CompositeAnimation {
  const animValue = new Animated.Value(from);
  
  return Animated.timing(animValue, {
    toValue: to,
    duration,
    easing: Easing.out(Easing.back(1.5)),
    useNativeDriver: true,
  });
}

/**
 * Bounce animation
 */
export function bounce(duration: number = 600): Animated.CompositeAnimation {
  const animValue = new Animated.Value(0);
  
  return Animated.sequence([
    Animated.timing(animValue, {
      toValue: 1.2,
      duration: duration / 2,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }),
    Animated.timing(animValue, {
      toValue: 1,
      duration: duration / 2,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }),
  ]);
}

/**
 * Shake animation
 */
export function shake(duration: number = 500): Animated.CompositeAnimation {
  const animValue = new Animated.Value(0);
  
  return Animated.sequence([
    Animated.timing(animValue, { toValue: 10, duration: 50, useNativeDriver: true }),
    Animated.timing(animValue, { toValue: -10, duration: 50, useNativeDriver: true }),
    Animated.timing(animValue, { toValue: 10, duration: 50, useNativeDriver: true }),
    Animated.timing(animValue, { toValue: -10, duration: 50, useNativeDriver: true }),
    Animated.timing(animValue, { toValue: 0, duration: 50, useNativeDriver: true }),
  ]);
}

/**
 * Pulse animation
 */
export function pulse(duration: number = 1000): Animated.CompositeAnimation {
  const animValue = new Animated.Value(1);
  
  return Animated.loop(
    Animated.sequence([
      Animated.timing(animValue, {
        toValue: 1.1,
        duration: duration / 2,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(animValue, {
        toValue: 1,
        duration: duration / 2,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ])
  );
}

/**
 * Create animated value with initial value
 */
export function createAnimatedValue(initialValue: number = 0): Animated.Value {
  return new Animated.Value(initialValue);
}

/**
 * Stagger animation for list items
 */
export function stagger(
  items: Animated.Value[],
  delay: number = 100,
  duration: number = 300
): Animated.CompositeAnimation[] {
  return items.map((item, index) =>
    Animated.timing(item, {
      toValue: 1,
      duration,
      delay: index * delay,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    })
  );
}

