import * as mockReact from 'react';
import { Text as mockText, View as mockView } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('expo-notifications', () => ({
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]' })),
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: ({ name }: { name: string }) => mockReact.createElement(mockText, null, name),
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({
    children,
    ...rest
  }: {
    children?: mockReact.ReactNode;
    [key: string]: unknown;
  }) => mockReact.createElement(mockView, rest, children),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children?: mockReact.ReactNode }) =>
    mockReact.createElement(mockView, null, children),
  SafeAreaView: ({
    children,
    ...rest
  }: {
    children?: mockReact.ReactNode;
    [key: string]: unknown;
  }) => mockReact.createElement(mockView, rest, children),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
