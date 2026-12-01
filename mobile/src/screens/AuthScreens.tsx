import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import axios from 'axios';
import { MOBILE_API_BASE_URL, mobileApi } from '../api/client';
import { useMobileAuthStore, useThemeColors } from '../stores';

type AuthNavProp = {
  navigate: (name: string) => void;
  goBack?: () => void;
  canGoBack?: () => boolean;
  reset?: (state: { index: number; routes: Array<{ name: string }> }) => void;
};

function formatAuthError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return `Cannot reach API at ${MOBILE_API_BASE_URL}. Ensure your phone can reach port 4000 (same Wi-Fi, adb reverse, or API tunnel).`;
    }
    const apiMsg = (err.response.data as { error?: { message?: string | string[] } })?.error
      ?.message;
    if (Array.isArray(apiMsg)) return apiMsg.join(', ');
    if (typeof apiMsg === 'string') return apiMsg;
  }
  return fallback;
}

function finishAuthNavigation(navigation: AuthNavProp) {
  if (navigation.canGoBack?.()) {
    navigation.goBack?.();
  } else if (navigation.reset) {
    navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
  } else {
    navigation.navigate('MainTabs');
  }
}

const loginSchema = yup.object({
  email: yup.string().email().required('Email is required'),
  password: yup.string().min(6).required('Password is required'),
});

export function LoginScreen({ navigation }: { navigation: AuthNavProp }) {
  const colors = useThemeColors();
  const setSession = useMobileAuthStore((s) => s.setSession);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: { email: string; password: string }) => {
    setErrorMsg(null);
    try {
      const res = await mobileApi.post('/auth/login', values);
      setSession(res.data);
      finishAuthNavigation(navigation);
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'Invalid email or password'));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View style={styles.topRow}>
          <TouchableOpacity
            accessibilityLabel="Back"
            onPress={() => finishAuthNavigation(navigation)}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <LinearGradient colors={['#8b5cf6', '#632ce5']} style={styles.logoBadge}>
            <Ionicons name="bag-handle" size={26} color="#ffffff" />
          </LinearGradient>

          <Text style={[styles.heading, { color: colors.text }]}>Welcome Back</Text>
          <Text style={{ color: colors.muted, marginBottom: 22, fontSize: 14 }}>
            Sign in to sync your orders, addresses, and wishlist.
          </Text>

          {errorMsg ? (
            <View style={[styles.errorBox, { borderColor: colors.danger }]}>
              <Text style={[styles.error, { color: colors.danger }]}>{errorMsg}</Text>
            </View>
          ) : null}

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value } }) => (
              <TextInput
                placeholder="Email"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={value}
                onChangeText={onChange}
                style={[
                  styles.input,
                  {
                    borderColor: colors.border,
                    color: colors.text,
                    backgroundColor: colors.surface,
                  },
                ]}
              />
            )}
          />
          {errors.email && (
            <Text style={[styles.fieldErr, { color: colors.danger }]}>{errors.email.message}</Text>
          )}

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, value } }) => (
              <TextInput
                placeholder="Password"
                placeholderTextColor={colors.muted}
                secureTextEntry
                value={value}
                onChangeText={onChange}
                style={[
                  styles.input,
                  {
                    borderColor: colors.border,
                    color: colors.text,
                    backgroundColor: colors.surface,
                  },
                ]}
              />
            )}
          />
          {errors.password && (
            <Text style={[styles.fieldErr, { color: colors.danger }]}>
              {errors.password.message}
            </Text>
          )}

          <TouchableOpacity
            disabled={isSubmitting}
            style={[styles.btn, { backgroundColor: colors.accent }]}
            onPress={() => {
              void handleSubmit(onSubmit)();
            }}
          >
            <Text style={[styles.btnText, { color: colors.accentText }]}>
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Register')}
            style={styles.switchLink}
          >
            <Text style={{ color: colors.muted }}>
              New here?{' '}
              <Text style={{ color: colors.accent, fontWeight: '700' }}>Create an account</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const registerSchema = yup.object({
  firstName: yup.string().required('First name is required'),
  lastName: yup.string().required('Last name is required'),
  email: yup.string().email().required('Email is required'),
  password: yup.string().min(8).required('Min 8 characters'),
});

export function RegisterScreen({ navigation }: { navigation: AuthNavProp }) {
  const colors = useThemeColors();
  const setSession = useMobileAuthStore((s) => s.setSession);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(registerSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '' },
  });

  const onSubmit = async (values: yup.InferType<typeof registerSchema>) => {
    setErrorMsg(null);
    try {
      const res = await mobileApi.post('/auth/register', values);
      setSession(res.data);
      finishAuthNavigation(navigation);
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'Registration failed. Please try again.'));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View style={styles.topRow}>
          <TouchableOpacity
            accessibilityLabel="Back"
            onPress={() => navigation.goBack?.()}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={[styles.heading, { color: colors.text }]}>Create Account</Text>
          <Text style={{ color: colors.muted, marginBottom: 20, fontSize: 14 }}>
            Join to track orders and manage saved addresses.
          </Text>

          {errorMsg ? (
            <View style={[styles.errorBox, { borderColor: colors.danger }]}>
              <Text style={[styles.error, { color: colors.danger }]}>{errorMsg}</Text>
            </View>
          ) : null}

          {(
            [
              ['firstName', 'First Name'],
              ['lastName', 'Last Name'],
              ['email', 'Email Address'],
              ['password', 'Password (min 8 chars)'],
            ] as const
          ).map(([field, label]) => (
            <React.Fragment key={field}>
              <Controller
                control={control}
                name={field}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    placeholder={label}
                    placeholderTextColor={colors.muted}
                    secureTextEntry={field === 'password'}
                    autoCapitalize={field === 'email' ? 'none' : 'words'}
                    keyboardType={field === 'email' ? 'email-address' : 'default'}
                    value={value}
                    onChangeText={onChange}
                    style={[
                      styles.input,
                      {
                        borderColor: colors.border,
                        color: colors.text,
                        backgroundColor: colors.surface,
                      },
                    ]}
                  />
                )}
              />
              {errors[field] && (
                <Text style={[styles.fieldErr, { color: colors.danger }]}>
                  {errors[field]?.message}
                </Text>
              )}
            </React.Fragment>
          ))}

          <TouchableOpacity
            disabled={isSubmitting}
            style={[styles.btn, { backgroundColor: colors.accent }]}
            onPress={() => {
              void handleSubmit(onSubmit)();
            }}
          >
            <Text style={[styles.btnText, { color: colors.accentText }]}>
              {isSubmitting ? 'Creating account...' : 'Create Account'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.goBack?.()} style={styles.switchLink}>
            <Text style={{ color: colors.accent, fontWeight: '700' }}>Back to Sign In</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topRow: { paddingHorizontal: 16, paddingTop: 8 },
  backBtn: { width: 38, height: 38, justifyContent: 'center' },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 32 },
  logoBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  heading: { fontSize: 28, fontWeight: '800', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 50,
    marginBottom: 12,
    fontSize: 15,
  },
  btn: {
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  btnText: { fontWeight: '700', fontSize: 16 },
  errorBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  error: { fontSize: 13, fontWeight: '600' },
  fieldErr: { fontSize: 12, marginTop: -8, marginBottom: 10 },
  switchLink: { marginTop: 18, alignItems: 'center' },
});
