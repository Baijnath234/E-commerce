import React, { useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { mobileApi } from '../api/client';
import { useMobileAuthStore } from '../stores';
import type { StorefrontPublished } from '../types/api';

export function SplashScreen({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onReady, 550);
    return () => clearTimeout(timer);
  }, [onReady]);

  return (
    <LinearGradient colors={['#150c2e', '#090714', '#05040a']} style={styles.container}>
      <LinearGradient colors={['#8b5cf6', '#632ce5']} style={styles.logoBadge}>
        <Ionicons name="bag-handle" size={32} color="#ffffff" />
      </LinearGradient>
      <Text style={styles.brand}>Aether</Text>
      <Text style={styles.tagline}>Shop Smarter. Live Better.</Text>
    </LinearGradient>
  );
}

export function OnboardingScreen({ onSignIn }: { onSignIn?: () => void }) {
  const completeOnboarding = useMobileAuthStore((s) => s.completeOnboarding);

  const { data: storefront } = useQuery<StorefrontPublished>({
    queryKey: ['mobile', 'storefront-published'],
    queryFn: () => mobileApi.get('/storefront/published').then((r) => r.data),
    retry: 1,
  });

  const siteName = storefront?.branding?.siteName || 'Aether';
  const tagline = storefront?.branding?.tagline || 'Shop Smarter.\nLive Better.';

  const handleSignIn = () => {
    completeOnboarding();
    onSignIn?.();
  };

  return (
    <LinearGradient colors={['#170d36', '#0c081a', '#06050d']} style={styles.container}>
      {/* Ambient studio violet orbs matching the dark welcome aesthetic */}
      <View style={styles.orbTop} pointerEvents="none" />
      <View style={styles.orbCenter} pointerEvents="none" />
      <View style={styles.orbBottom} pointerEvents="none" />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.heroCenter}>
          <LinearGradient colors={['#8b5cf6', '#632ce5']} style={styles.logoBadge}>
            <Ionicons name="bag-handle" size={30} color="#ffffff" />
          </LinearGradient>

          <Text style={styles.brand}>{siteName}</Text>
          <Text style={styles.tagline}>{tagline}</Text>

          {/* Stylized showcase card visual */}
          <View style={styles.visualRingOuter}>
            <LinearGradient
              colors={['rgba(124, 77, 255, 0.32)', 'rgba(99, 44, 229, 0.08)']}
              style={styles.visualRingInner}
            >
              <Ionicons name="headset" size={94} color="#c4b5fd" />
            </LinearGradient>
          </View>
        </View>

        <View style={styles.bottomActions}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={completeOnboarding}
            style={styles.ctaWrapper}
          >
            <LinearGradient
              colors={['#8b5cf6', '#632ce5']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.ctaBtn}
            >
              <Text style={styles.ctaText}>Get Started</Text>
              <Ionicons name="arrow-forward" size={18} color="#ffffff" />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.75} onPress={handleSignIn} style={styles.signInBtn}>
            <Text style={styles.signInText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingVertical: 20,
  },
  orbTop: {
    position: 'absolute',
    top: -90,
    left: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(124, 77, 255, 0.16)',
  },
  orbCenter: {
    position: 'absolute',
    top: '32%',
    right: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(99, 44, 229, 0.18)',
  },
  orbBottom: {
    position: 'absolute',
    bottom: 60,
    left: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
  },
  heroCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 24,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    shadowColor: '#7c4dff',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
  },
  brand: {
    fontSize: 34,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 16,
    color: '#c4b5fd',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 24,
    fontWeight: '500',
  },
  visualRingOuter: {
    marginTop: 34,
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(17, 12, 34, 0.55)',
  },
  visualRingInner: {
    width: 174,
    height: 174,
    borderRadius: 87,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomActions: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: 12,
    gap: 16,
  },
  ctaWrapper: {
    width: '100%',
    borderRadius: 999,
    shadowColor: '#7c4dff',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
  },
  ctaBtn: {
    height: 56,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  signInBtn: {
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  signInText: {
    color: '#e5e7eb',
    fontSize: 15,
    fontWeight: '600',
  },
});
