import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { RootNavigator } from './src/navigation/RootNavigator';
import { mobileApi } from './src/api/client';
import { useMobileAuthStore } from './src/stores';

const queryClient = new QueryClient();

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', marginBottom: 8 }}>
            Application Error
          </Text>
          <Text style={{ color: '#ef4444', textAlign: 'center' }}>{this.state.error.message}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const accessToken = useMobileAuthStore((s) => s.accessToken);

  useEffect(() => {
    if (!accessToken) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return;

    Notifications.requestPermissionsAsync()
      .then(({ status }) => {
        if (status === 'granted') {
          return Notifications.getExpoPushTokenAsync({ projectId }).catch(() => null);
        }
        return null;
      })
      .then((tokenObj) => {
        if (tokenObj?.data) {
          mobileApi.patch('/users/me', { pushToken: tokenObj.data }).catch(() => undefined);
        }
      })
      .catch(() => undefined);
  }, [accessToken]);

  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="auto" />
          <RootNavigator />
        </QueryClientProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}
