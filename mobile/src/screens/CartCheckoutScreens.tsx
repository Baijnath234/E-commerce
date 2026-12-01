import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { mobileApi, resolveMediaUrl } from '../api/client';
import { useMobileAuthStore, useMobileCartStore, useThemeColors } from '../stores';
import type { ShippingMethod, UserAddress } from '../types/api';

type NavProp = {
  navigate: (screen: string, params?: Record<string, unknown>) => void;
  goBack?: () => void;
};

export function CartScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const { items, couponCode, updateQty, removeItem, setCouponCode, clear } = useMobileCartStore();
  const [couponInput, setCouponInput] = useState(couponCode || '');
  const [couponMsg, setCouponMsg] = useState('');

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const estimatedShipping = subtotal === 0 || subtotal >= 100 ? 0 : 9.99;
  const total = subtotal + estimatedShipping;

  const handleApplyCoupon = () => {
    const trimmed = couponInput.trim().toUpperCase();
    if (!trimmed) {
      setCouponCode(null);
      setCouponMsg('');
      return;
    }
    setCouponCode(trimmed);
    setCouponMsg(`Promo code "${trimmed}" will be applied at checkout.`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View style={styles.headerBar}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Your Cart</Text>
        {items.length > 0 ? (
          <TouchableOpacity onPress={clear}>
            <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 14 }}>Clear All</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.variantId}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 }}
        ListEmptyComponent={
          <View style={styles.emptyCartWrap}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="cart-outline" size={38} color={colors.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Your cart is empty</Text>
            <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 6 }}>
              Explore trending electronics and essentials to fill your bag.
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Home')}
              style={[
                styles.primaryBtn,
                { backgroundColor: colors.accent, marginTop: 18, paddingHorizontal: 28 },
              ]}
            >
              <Text style={styles.primaryBtnText}>Start Shopping</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => {
          const thumbUri = resolveMediaUrl(item.imageUrl);
          return (
            <View
              style={[
                styles.cartRow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.cartThumbBox, { backgroundColor: colors.surfaceMuted }]}>
                {thumbUri ? (
                  <Image source={{ uri: thumbUri }} style={styles.cartThumb} resizeMode="cover" />
                ) : (
                  <Ionicons name="cube-outline" size={26} color={colors.muted} />
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={[styles.cartTitle, { color: colors.text }]}>
                  {item.productName}
                </Text>
                <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                  {item.variantName}
                </Text>
                <Text style={[styles.cartPrice, { color: colors.text }]}>
                  ${(item.price * item.quantity).toFixed(2)}
                </Text>

                <View style={styles.cartActionsRow}>
                  <View
                    style={[
                      styles.stepper,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                    ]}
                  >
                    <TouchableOpacity
                      accessibilityLabel={`Decrease quantity for ${item.productName}`}
                      onPress={() => updateQty(item.variantId, item.quantity - 1)}
                      style={styles.stepperBtn}
                    >
                      <Ionicons name="remove" size={16} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.stepperQty, { color: colors.text }]}>{item.quantity}</Text>
                    <TouchableOpacity
                      accessibilityLabel={`Increase quantity for ${item.productName}`}
                      onPress={() => updateQty(item.variantId, item.quantity + 1)}
                      style={styles.stepperBtn}
                    >
                      <Ionicons name="add" size={16} color={colors.text} />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    accessibilityLabel={`Remove ${item.productName}`}
                    onPress={() => removeItem(item.variantId)}
                    style={styles.trashBtn}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          items.length > 0 ? (
            <View style={{ marginTop: 6 }}>
              {/* Promo / Coupon Box */}
              <View
                style={[
                  styles.couponCard,
                  { backgroundColor: colors.accentSoft, borderColor: colors.border },
                ]}
              >
                <View style={styles.couponTopRow}>
                  <Ionicons name="gift-outline" size={18} color={colors.accent} />
                  <Text style={{ color: colors.text, fontWeight: '700', flex: 1 }}>
                    {couponCode ? `Applied: ${couponCode}` : 'Have a promo code?'}
                  </Text>
                  {couponCode ? (
                    <TouchableOpacity
                      onPress={() => {
                        setCouponCode(null);
                        setCouponInput('');
                        setCouponMsg('');
                      }}
                    >
                      <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 12 }}>
                        Remove
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                <View style={styles.couponInputRow}>
                  <TextInput
                    placeholder="Enter coupon code"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="characters"
                    value={couponInput}
                    onChangeText={setCouponInput}
                    style={[
                      styles.couponInput,
                      {
                        backgroundColor: colors.surface,
                        color: colors.text,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    onPress={handleApplyCoupon}
                    style={[styles.applyBtn, { backgroundColor: colors.accent }]}
                  >
                    <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 13 }}>Apply</Text>
                  </TouchableOpacity>
                </View>
                {couponMsg ? (
                  <Text style={{ color: colors.accent, fontSize: 12, marginTop: 6 }}>
                    {couponMsg}
                  </Text>
                ) : null}
              </View>

              {/* Price Summary */}
              <View
                style={[
                  styles.summaryCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.summaryLine}>
                  <Text style={{ color: colors.muted, fontSize: 14 }}>Subtotal</Text>
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
                    ${subtotal.toFixed(2)}
                  </Text>
                </View>
                <View style={styles.summaryLine}>
                  <Text style={{ color: colors.muted, fontSize: 14 }}>Estimated Shipping</Text>
                  <Text
                    style={{
                      color: estimatedShipping === 0 ? colors.success : colors.text,
                      fontWeight: '600',
                      fontSize: 14,
                    }}
                  >
                    {estimatedShipping === 0 ? 'Free' : `$${estimatedShipping.toFixed(2)}`}
                  </Text>
                </View>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.summaryLine}>
                  <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800' }}>Total</Text>
                  <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                    ${total.toFixed(2)}
                  </Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.88}
                  onPress={() => navigation.navigate('Checkout')}
                  style={[styles.checkoutBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={styles.primaryBtnText}>Proceed to Checkout</Text>
                  <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                </TouchableOpacity>
              </View>
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

export function CheckoutScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const queryClient = useQueryClient();
  const { items, couponCode, clear } = useMobileCartStore();
  const { accessToken, user } = useMobileAuthStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [addressModalOpen, setAddressModalOpen] = useState(false);

  const [fullName, setFullName] = useState(user ? `${user.firstName} ${user.lastName}`.trim() : '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [countryCode, setCountryCode] = useState('US');

  const [selectedShippingId, setSelectedShippingId] = useState<string | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'express'>('card');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string | null>(null);

  const { data: savedAddresses } = useQuery<UserAddress[]>({
    queryKey: ['mobile', 'addresses'],
    queryFn: () => mobileApi.get('/users/me/addresses').then((r) => r.data),
    enabled: Boolean(accessToken),
  });

  const { data: shippingMethods, isLoading: shippingLoading } = useQuery<ShippingMethod[]>({
    queryKey: ['mobile', 'shipping-methods'],
    queryFn: () => mobileApi.get('/shipping/methods').then((r) => r.data),
  });

  useEffect(() => {
    if (savedAddresses?.length && !line1) {
      const def = savedAddresses.find((a) => a.isDefaultShipping) || savedAddresses[0];
      setFullName(def.fullName);
      setPhone(def.phone);
      setLine1(def.line1);
      setCity(def.city);
      setStateCode(def.state);
      setPostalCode(def.postalCode);
      setCountryCode(def.countryCode || 'US');
    }
  }, [savedAddresses, line1]);

  useEffect(() => {
    if (shippingMethods?.length && !selectedShippingId) {
      setSelectedShippingId(shippingMethods[0].id);
    }
  }, [shippingMethods, selectedShippingId]);

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const activeShippingMethod = useMemo(
    () => (shippingMethods || []).find((m) => m.id === selectedShippingId),
    [shippingMethods, selectedShippingId],
  );
  const shippingFee = useMemo(() => {
    if (!activeShippingMethod) return subtotal >= 100 || subtotal === 0 ? 0 : 9.99;
    const threshold = Number(activeShippingMethod.freeShippingThreshold ?? 0);
    if (threshold > 0 && subtotal >= threshold) return 0;
    return Number(activeShippingMethod.rate || 0);
  }, [activeShippingMethod, subtotal]);

  const estimatedTotal = subtotal + shippingFee;
  const addressComplete = Boolean(
    fullName.trim() &&
    phone.trim() &&
    line1.trim() &&
    city.trim() &&
    stateCode.trim() &&
    postalCode.trim(),
  );

  const goNextFromShipping = () => {
    setErrorMsg('');
    if (!addressComplete) {
      setAddressModalOpen(true);
      setErrorMsg('Please complete your shipping address before continuing.');
      return;
    }
    setStep(2);
  };

  const placeOrder = async () => {
    setErrorMsg('');
    setStatusMsg('');
    if (!accessToken) {
      setErrorMsg('Please sign in to place your order.');
      return;
    }
    if (!addressComplete) {
      setStep(1);
      setAddressModalOpen(true);
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `mob_${Date.now()}`;
      const orderRes = await mobileApi.post(
        '/orders',
        {
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
          shippingAddress: {
            fullName: fullName.trim(),
            phone: phone.trim(),
            line1: line1.trim(),
            city: city.trim(),
            state: stateCode.trim(),
            postalCode: postalCode.trim(),
            countryCode: countryCode.trim() || 'US',
          },
          shippingMethodId: selectedShippingId,
          couponCode: couponCode || undefined,
          idempotencyKey,
        },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      );

      await mobileApi.post('/payments/intent', {
        orderId: orderRes.data.id,
        provider: 'stripe',
      });

      clear();
      setPlacedOrderNumber(orderRes.data.orderNumber);
      setStatusMsg(`Order ${orderRes.data.orderNumber} placed!`);
      await queryClient.invalidateQueries({ queryKey: ['mobile', 'orders'] });
    } catch {
      setErrorMsg('Checkout failed. Check shipping fields, coupon code, and stock.');
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrderNumber) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <View style={styles.successWrap}>
          <View style={[styles.successCircle, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="checkmark-circle" size={62} color={colors.success} />
          </View>
          <Text style={[styles.successHeading, { color: colors.text }]}>Order Confirmed</Text>
          <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 8 }}>
            {statusMsg} You can track shipment updates anytime in My Orders.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'Orders' })}
            style={[
              styles.checkoutBtn,
              { backgroundColor: colors.accent, width: '100%', marginTop: 24 },
            ]}
          >
            <Text style={styles.primaryBtnText}>View My Orders</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'Home' })}
            style={{ marginTop: 14, padding: 8 }}
          >
            <Text style={{ color: colors.accent, fontWeight: '700' }}>Continue Shopping</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      {/* Custom Header */}
      <View style={styles.checkoutHeader}>
        <TouchableOpacity onPress={() => navigation.goBack?.()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.checkoutTitle, { color: colors.text }]}>Checkout</Text>
        <View style={{ width: 30 }} />
      </View>

      {/* 3-Step Stepper */}
      <View style={styles.stepperBar}>
        {[
          { num: 1 as const, label: 'Shipping' },
          { num: 2 as const, label: 'Payment' },
          { num: 3 as const, label: 'Review' },
        ].map((item, idx) => {
          const active = step >= item.num;
          return (
            <React.Fragment key={item.num}>
              <TouchableOpacity
                onPress={() => {
                  if (item.num < step) setStep(item.num);
                }}
                style={styles.stepItem}
              >
                <View
                  style={[
                    styles.stepCircle,
                    { backgroundColor: active ? colors.accent : colors.border },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#ffffff' : colors.muted,
                      fontWeight: '700',
                      fontSize: 12,
                    }}
                  >
                    {item.num}
                  </Text>
                </View>
                <Text
                  style={{
                    color: active ? colors.accent : colors.muted,
                    fontWeight: active ? '700' : '500',
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
              {idx < 2 ? (
                <View
                  style={[
                    styles.stepLine,
                    { backgroundColor: step > item.num ? colors.accent : colors.border },
                  ]}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {!accessToken ? (
          <View
            style={[
              styles.authNotice,
              { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                Sign in to complete checkout
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                Your cart items are saved locally while you sign in.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('Login')}
              style={[styles.applyBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 13 }}>Sign In</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {errorMsg ? (
          <Text style={{ color: colors.danger, marginBottom: 12, fontWeight: '600' }}>
            {errorMsg}
          </Text>
        ) : null}

        {step === 1 && (
          <View style={{ gap: 16 }}>
            {/* Shipping Address Card */}
            <View>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionLabel, { color: colors.text }]}>Shipping Address</Text>
                <TouchableOpacity onPress={() => setAddressModalOpen(true)}>
                  <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 13 }}>
                    Edit
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                onPress={() => setAddressModalOpen(true)}
                style={[
                  styles.sectionCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.addressRow}>
                  <View style={[styles.pinCircle, { backgroundColor: colors.accentSoft }]}>
                    <Ionicons name="location-outline" size={20} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                      {fullName || 'Add Shipping Address'}
                    </Text>
                    <Text
                      style={{ color: colors.muted, fontSize: 13, marginTop: 3, lineHeight: 18 }}
                    >
                      {addressComplete
                        ? `${line1}, ${city}, ${stateCode} ${postalCode}, ${countryCode}`
                        : 'Tap Edit to enter delivery street, city, and postal code.'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            </View>

            {/* Delivery Method */}
            <View>
              <Text style={[styles.sectionLabel, { color: colors.text, marginBottom: 8 }]}>
                Delivery Method
              </Text>
              {shippingLoading ? (
                <ActivityIndicator color={colors.accent} />
              ) : (shippingMethods || []).length === 0 ? (
                <View
                  style={[
                    styles.sectionCard,
                    { backgroundColor: colors.surface, borderColor: colors.accent },
                  ]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Standard Delivery</Text>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                    3–5 business days · {subtotal >= 100 ? 'Free' : '$9.99'}
                  </Text>
                </View>
              ) : (
                (shippingMethods || []).map((method) => {
                  const selected = method.id === selectedShippingId;
                  const threshold = Number(method.freeShippingThreshold ?? 0);
                  const isFree =
                    Number(method.rate) === 0 || (threshold > 0 && subtotal >= threshold);
                  const eta =
                    method.estimatedDaysMin && method.estimatedDaysMax
                      ? `${method.estimatedDaysMin}–${method.estimatedDaysMax} business days`
                      : method.carrier;

                  return (
                    <TouchableOpacity
                      key={method.id}
                      onPress={() => setSelectedShippingId(method.id)}
                      style={[
                        styles.radioCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: selected ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.radioOuter,
                          { borderColor: selected ? colors.accent : colors.muted },
                        ]}
                      >
                        {selected ? (
                          <View style={[styles.radioInner, { backgroundColor: colors.accent }]} />
                        ) : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                          {method.name}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                          {eta}
                        </Text>
                      </View>
                      <Text
                        style={{
                          color: isFree ? colors.success : colors.text,
                          fontWeight: '700',
                          fontSize: 14,
                        }}
                      >
                        {isFree ? 'Free' : `$${Number(method.rate).toFixed(2)}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={goNextFromShipping}
              style={[styles.checkoutBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.primaryBtnText}>Continue to Payment</Text>
              <Ionicons name="arrow-forward" size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: 14 }}>
            <Text style={[styles.sectionLabel, { color: colors.text }]}>Payment Method</Text>

            <TouchableOpacity
              onPress={() => setPaymentMethod('card')}
              style={[
                styles.radioCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: paymentMethod === 'card' ? colors.accent : colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.radioOuter,
                  { borderColor: paymentMethod === 'card' ? colors.accent : colors.muted },
                ]}
              >
                {paymentMethod === 'card' ? (
                  <View style={[styles.radioInner, { backgroundColor: colors.accent }]} />
                ) : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                  Credit / Debit Card
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                  Secured Stripe payment intent
                </Text>
              </View>
              <Ionicons name="card-outline" size={22} color={colors.accent} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setPaymentMethod('express')}
              style={[
                styles.radioCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: paymentMethod === 'express' ? colors.accent : colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.radioOuter,
                  { borderColor: paymentMethod === 'express' ? colors.accent : colors.muted },
                ]}
              >
                {paymentMethod === 'express' ? (
                  <View style={[styles.radioInner, { backgroundColor: colors.accent }]} />
                ) : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                  Digital Wallet
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                  Instant checkout intent
                </Text>
              </View>
              <Ionicons name="wallet-outline" size={22} color={colors.accent} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => setStep(3)}
              style={[styles.checkoutBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.primaryBtnText}>Review Order</Text>
              <Ionicons name="arrow-forward" size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>
        )}

        {step === 3 && (
          <View style={{ gap: 14 }}>
            <Text style={[styles.sectionLabel, { color: colors.text }]}>Order Summary</Text>
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {items.map((item) => (
                <View key={item.variantId} style={styles.reviewItemRow}>
                  <Text
                    numberOfLines={1}
                    style={{ color: colors.text, flex: 1, fontWeight: '500' }}
                  >
                    {item.quantity}x {item.productName} ({item.variantName})
                  </Text>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>
                    ${(item.price * item.quantity).toFixed(2)}
                  </Text>
                </View>
              ))}
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.summaryLine}>
                <Text style={{ color: colors.muted }}>Shipping</Text>
                <Text
                  style={{
                    color: shippingFee === 0 ? colors.success : colors.text,
                    fontWeight: '600',
                  }}
                >
                  {shippingFee === 0 ? 'Free' : `$${shippingFee.toFixed(2)}`}
                </Text>
              </View>
              {couponCode ? (
                <View style={styles.summaryLine}>
                  <Text style={{ color: colors.muted }}>Promo Code</Text>
                  <Text style={{ color: colors.accent, fontWeight: '700' }}>{couponCode}</Text>
                </View>
              ) : null}
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.summaryLine}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>
                  Estimated Total
                </Text>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>
                  ${estimatedTotal.toFixed(2)}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              disabled={submitting || items.length === 0}
              activeOpacity={0.88}
              onPress={placeOrder}
              style={[styles.checkoutBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Placing Order...' : 'Place Order'}
              </Text>
              {!submitting ? <Ionicons name="shield-checkmark" size={18} color="#ffffff" /> : null}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Edit Address Modal */}
      <Modal
        visible={addressModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setAddressModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                Shipping Address
              </Text>
              <TouchableOpacity onPress={() => setAddressModalOpen(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {(savedAddresses || []).length > 0 ? (
                <View style={{ marginBottom: 14 }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>
                    Saved Addresses
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {(savedAddresses || []).map((addr) => (
                      <TouchableOpacity
                        key={addr.id}
                        onPress={() => {
                          setFullName(addr.fullName);
                          setPhone(addr.phone);
                          setLine1(addr.line1);
                          setCity(addr.city);
                          setStateCode(addr.state);
                          setPostalCode(addr.postalCode);
                          setCountryCode(addr.countryCode || 'US');
                        }}
                        style={[
                          styles.savedAddrChip,
                          { backgroundColor: colors.accentSoft, borderColor: colors.accent },
                        ]}
                      >
                        <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12 }}>
                          {addr.label || addr.city}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {[
                ['Full Name', fullName, setFullName],
                ['Phone Number', phone, setPhone],
                ['Street Address', line1, setLine1],
                ['City', city, setCity],
                ['State / Province', stateCode, setStateCode],
                ['Postal Code', postalCode, setPostalCode],
                ['Country Code (e.g. US)', countryCode, setCountryCode],
              ].map(([label, val, setter]) => (
                <TextInput
                  key={label as string}
                  placeholder={label as string}
                  placeholderTextColor={colors.muted}
                  value={val as string}
                  onChangeText={setter as (t: string) => void}
                  style={[
                    styles.modalInput,
                    {
                      backgroundColor: colors.bg,
                      color: colors.text,
                      borderColor: colors.border,
                    },
                  ]}
                />
              ))}

              <TouchableOpacity
                onPress={() => setAddressModalOpen(false)}
                style={[styles.checkoutBtn, { backgroundColor: colors.accent, marginTop: 8 }]}
              >
                <Text style={styles.primaryBtnText}>Save Address</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
  },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  emptyCartWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
  cartRow: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  cartThumbBox: {
    width: 80,
    height: 80,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cartThumb: { width: '100%', height: '100%' },
  cartTitle: { fontSize: 15, fontWeight: '700' },
  cartPrice: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  cartActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 6,
    height: 32,
  },
  stepperBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  stepperQty: { minWidth: 22, textAlign: 'center', fontWeight: '700', fontSize: 13 },
  trashBtn: { padding: 6 },
  couponCard: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 14 },
  couponTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  couponInputRow: { flexDirection: 'row', gap: 8 },
  couponInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    fontSize: 13,
  },
  applyBtn: {
    borderRadius: 10,
    paddingHorizontal: 16,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { height: 1, marginVertical: 4 },
  checkoutBtn: {
    height: 52,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  primaryBtn: { height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  checkoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  checkoutTitle: { fontSize: 19, fontWeight: '800' },
  stepperBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  stepItem: { alignItems: 'center' },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { flex: 1, height: 2, marginHorizontal: 8, marginBottom: 18 },
  authNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionLabel: { fontSize: 16, fontWeight: '800' },
  sectionCard: { borderWidth: 1, borderRadius: 16, padding: 14 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pinCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: { width: 10, height: 10, borderRadius: 5 },
  reviewItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 4,
  },
  successWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  successCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successHeading: { fontSize: 24, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  savedAddrChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 10,
  },
});
