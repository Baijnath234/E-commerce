import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { mobileApi, resolveMediaUrl } from '../api/client';
import { ProductCard } from '../components/ProductCard';
import { useWishlistSync } from '../hooks/useWishlist';
import { useMobileAuthStore, useMobileThemeStore, useThemeColors } from '../stores';
import type { NotificationEntry, OrderSummary, ProductItem, UserAddress } from '../types/api';

type NavProp = {
  navigate: (screen: string, params?: Record<string, unknown>) => void;
  goBack?: () => void;
};

function getOrderStatusStyle(status: string): {
  label: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
} {
  const s = status.toUpperCase();
  if (s === 'DELIVERED') {
    return { label: 'Delivered', color: '#10b981', icon: 'checkmark-circle' };
  }
  if (s === 'SHIPPED') {
    return { label: 'Shipped', color: '#3b82f6', icon: 'airplane' };
  }
  if (s === 'CANCELLED' || s === 'REFUNDED') {
    return { label: 'Cancelled', color: '#6b7280', icon: 'close-circle' };
  }
  return {
    label: s === 'PAID' || s === 'CONFIRMED' ? 'Processing' : status,
    color: '#f59e0b',
    icon: 'time',
  };
}

export function OrdersScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const accessToken = useMobileAuthStore((s) => s.accessToken);
  const [filter, setFilter] = useState<'All' | 'Processing' | 'Shipped' | 'Delivered'>('All');

  const { data, isLoading, refetch, isRefetching } = useQuery<{ items: OrderSummary[] }>({
    queryKey: ['mobile', 'orders'],
    queryFn: () => mobileApi.get('/orders/my', { params: { limit: 30 } }).then((r) => r.data),
    enabled: Boolean(accessToken),
  });

  const filteredOrders = useMemo(() => {
    const all = data?.items || [];
    if (filter === 'All') return all;
    return all.filter((o) => {
      const s = o.status.toUpperCase();
      if (filter === 'Processing') {
        return s === 'PENDING' || s === 'CONFIRMED' || s === 'PAID' || s === 'PROCESSING';
      }
      return s === filter.toUpperCase();
    });
  }, [data, filter]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View style={styles.screenHeader}>
        <Text style={[styles.screenTitle, { color: colors.text }]}>My Orders</Text>
      </View>

      {!accessToken ? (
        <View style={styles.emptyWrap}>
          <View style={[styles.emptyIconCircle, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="receipt-outline" size={34} color={colors.accent} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Sign in to view orders</Text>
          <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 6 }}>
            Track shipments, invoices, and past purchases from your account.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Login')}
            style={[styles.pillCta, { backgroundColor: colors.accent, marginTop: 18 }]}
          >
            <Text style={styles.pillCtaText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 52 }}
            contentContainerStyle={styles.filterPillsRow}
          >
            {(['All', 'Processing', 'Shipped', 'Delivered'] as const).map((tab) => {
              const active = filter === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setFilter(tab)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#ffffff' : colors.text,
                      fontWeight: '600',
                      fontSize: 13,
                    }}
                  >
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => {
                  void refetch();
                }}
              />
            }
            contentContainerStyle={{ padding: 16, gap: 12 }}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.accent} style={{ marginTop: 28 }} />
            ) : filteredOrders.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons name="bag-outline" size={32} color={colors.muted} />
                <Text style={{ color: colors.muted, marginTop: 8 }}>No orders found.</Text>
              </View>
            ) : (
              filteredOrders.map((order) => {
                const badge = getOrderStatusStyle(order.status);
                const firstImg = resolveMediaUrl(order.items?.[0]?.imageUrl);
                const dateStr = new Date(order.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <TouchableOpacity
                    key={order.id}
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
                    style={[
                      styles.orderCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <View style={[styles.orderThumbBox, { backgroundColor: colors.surfaceMuted }]}>
                      {firstImg ? (
                        <Image source={{ uri: firstImg }} style={styles.orderThumb} />
                      ) : (
                        <Ionicons name="cube-outline" size={24} color={colors.muted} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.statusRow}>
                        <Ionicons name={badge.icon} size={13} color={badge.color} />
                        <Text style={{ color: badge.color, fontSize: 12, fontWeight: '700' }}>
                          {badge.label}
                        </Text>
                      </View>
                      <Text
                        style={{
                          color: colors.text,
                          fontWeight: '800',
                          fontSize: 15,
                          marginTop: 2,
                        }}
                      >
                        Order #{order.orderNumber}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 3 }}>
                        {dateStr} · ${Number(order.grandTotal).toFixed(2)}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

export function OrderDetailScreen({
  route,
  navigation,
}: {
  route: { params: { orderId: string } };
  navigation: NavProp;
}) {
  const colors = useThemeColors();
  const { data: order, isLoading } = useQuery<OrderSummary>({
    queryKey: ['mobile', 'order-detail', route.params.orderId],
    queryFn: () => mobileApi.get(`/orders/${route.params.orderId}`).then((r) => r.data),
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={styles.topBackHeader}>
        <TouchableOpacity onPress={() => navigation.goBack?.()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerCenterTitle, { color: colors.text }]}>Order Details</Text>
        <View style={{ width: 28 }} />
      </View>

      {isLoading || !order ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 36 }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
              Order #{order.orderNumber}
            </Text>
            <Text style={{ color: colors.muted, marginTop: 4 }}>
              Status: {order.status} · Payment: {order.paymentStatus}
            </Text>
          </View>

          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.cardHeading, { color: colors.text }]}>Items</Text>
            {(order.items || []).map((item) => (
              <View key={item.id} style={styles.detailLine}>
                <Text style={{ color: colors.text, flex: 1 }}>
                  {item.quantity}x {item.productName}
                  {item.variantName ? ` (${item.variantName})` : ''}
                </Text>
                <Text style={{ color: colors.text, fontWeight: '700' }}>
                  ${Number(item.lineTotal).toFixed(2)}
                </Text>
              </View>
            ))}
          </View>

          {order.shipments?.length ? (
            <View
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text style={[styles.cardHeading, { color: colors.text }]}>Shipment Tracking</Text>
              {order.shipments.map((s) => (
                <Text key={s.id} style={{ color: colors.muted, marginTop: 4 }}>
                  {s.carrier} · {s.status}
                  {s.trackingNumber ? ` · #${s.trackingNumber}` : ''}
                </Text>
              ))}
            </View>
          ) : null}

          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.cardHeading, { color: colors.text }]}>Totals</Text>
            <View style={styles.detailLine}>
              <Text style={{ color: colors.muted }}>Subtotal</Text>
              <Text style={{ color: colors.text }}>${Number(order.subtotal).toFixed(2)}</Text>
            </View>
            {Number(order.discountTotal) > 0 ? (
              <View style={styles.detailLine}>
                <Text style={{ color: colors.muted }}>Discount</Text>
                <Text style={{ color: colors.success }}>
                  -${Number(order.discountTotal).toFixed(2)}
                </Text>
              </View>
            ) : null}
            <View style={styles.detailLine}>
              <Text style={{ color: colors.muted }}>Shipping</Text>
              <Text style={{ color: colors.text }}>${Number(order.shippingTotal).toFixed(2)}</Text>
            </View>
            <View style={styles.detailLine}>
              <Text style={{ color: colors.muted }}>Tax</Text>
              <Text style={{ color: colors.text }}>${Number(order.taxTotal).toFixed(2)}</Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.detailLine}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>
                Grand Total
              </Text>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>
                ${Number(order.grandTotal).toFixed(2)}
              </Text>
            </View>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export function ProfileScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const { user, accessToken, clearSession } = useMobileAuthStore();
  const { mode, setMode } = useMobileThemeStore();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { data: ordersData } = useQuery<{ items: OrderSummary[] }>({
    queryKey: ['mobile', 'orders'],
    queryFn: () => mobileApi.get('/orders/my').then((r) => r.data),
    enabled: Boolean(accessToken),
  });

  const { data: notificationsData } = useQuery<{ items: NotificationEntry[] }>({
    queryKey: ['mobile', 'notifications'],
    queryFn: () => mobileApi.get('/notifications').then((r) => r.data),
    enabled: Boolean(accessToken),
  });

  const unreadNotifications = useMemo(
    () => (notificationsData?.items || []).filter((n) => !n.isRead).length,
    [notificationsData],
  );

  const initials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase()
    : 'G';
  const avatarUri = resolveMediaUrl(user?.avatarUrl);

  const menuRows: Array<{
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    badge?: number;
    onPress: () => void;
  }> = [
    {
      label: 'My Orders',
      icon: 'bag-handle-outline',
      onPress: () => navigation.navigate('Orders'),
    },
    {
      label: 'My Addresses',
      icon: 'location-outline',
      onPress: () => navigation.navigate('Addresses'),
    },
    { label: 'My Wishlist', icon: 'heart-outline', onPress: () => navigation.navigate('Wishlist') },
    {
      label: 'Notifications',
      icon: 'notifications-outline',
      badge: unreadNotifications,
      onPress: () => navigation.navigate('Notifications'),
    },
    { label: 'Settings', icon: 'settings-outline', onPress: () => setSettingsOpen(true) },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        {/* Settings Gear Top Right */}
        <View style={styles.profileTopBar}>
          <View style={{ width: 40 }} />
          <TouchableOpacity
            accessibilityLabel="Settings"
            onPress={() => setSettingsOpen(true)}
            style={[
              styles.gearBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="settings-outline" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Centered Avatar & Name */}
        <View style={styles.avatarHeader}>
          <View
            style={[
              styles.avatarCircle,
              { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            ]}
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
            ) : (
              <Text style={[styles.avatarInitials, { color: colors.accent }]}>{initials}</Text>
            )}
          </View>
          <Text style={[styles.profileName, { color: colors.text }]}>
            {user ? `${user.firstName} ${user.lastName}` : 'Guest Shopper'}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>
            {user?.email || 'Sign in to sync orders & saved addresses'}
          </Text>
        </View>

        {/* Purple Membership / Rewards Banner Card */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() =>
            !accessToken ? navigation.navigate('Login') : navigation.navigate('Orders')
          }
        >
          <LinearGradient
            colors={['#8b5cf6', '#632ce5']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.memberCard}
          >
            <View style={styles.memberIconCircle}>
              <Ionicons name="ribbon" size={22} color="#fbbf24" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.memberTitle}>
                {accessToken ? 'Aether Member' : 'Join Aether'}
              </Text>
              <Text style={styles.memberSub}>
                {accessToken
                  ? `${ordersData?.items?.length || 0} orders completed`
                  : 'Sign in for order tracking & wishlist sync'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#ffffff" />
          </LinearGradient>
        </TouchableOpacity>

        {/* Menu List */}
        <View
          style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          {menuRows.map((row, idx) => (
            <TouchableOpacity
              key={row.label}
              onPress={row.onPress}
              style={[
                styles.menuRow,
                idx < menuRows.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name={row.icon} size={18} color={colors.accent} />
              </View>
              <Text style={[styles.menuLabel, { color: colors.text }]}>{row.label}</Text>
              {row.badge && row.badge > 0 ? (
                <View style={styles.menuBadge}>
                  <Text style={styles.menuBadgeText}>{row.badge}</Text>
                </View>
              ) : null}
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </TouchableOpacity>
          ))}
        </View>

        {accessToken ? (
          <TouchableOpacity
            style={[
              styles.signOutBtn,
              { borderColor: colors.danger, backgroundColor: colors.surface },
            ]}
            onPress={clearSession}
          >
            <Ionicons name="log-out-outline" size={18} color={colors.danger} />
            <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 15 }}>Sign Out</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.pillCta, { backgroundColor: colors.accent, marginTop: 18 }]}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.pillCtaText}>Sign In / Create Account</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Theme Settings Modal */}
      <Modal
        visible={settingsOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                Appearance
              </Text>
              <TouchableOpacity onPress={() => setSettingsOpen(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 14 }}>
              Choose your preferred app theme.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['light', 'dark', 'system'] as const).map((m) => {
                const active = mode === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setMode(m)}
                    style={[
                      styles.themeChip,
                      {
                        backgroundColor: active ? colors.accent : colors.bg,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? '#ffffff' : colors.text,
                        fontWeight: '700',
                        textTransform: 'capitalize',
                      }}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export const AccountScreen = ProfileScreen;

export function WishlistScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const accessToken = useMobileAuthStore((s) => s.accessToken);
  const { wishlistItems, productIds, isWishlisted, toggleWishlist } = useWishlistSync();

  const { data: fallbackProducts } = useQuery<{ items: ProductItem[] }>({
    queryKey: ['mobile', 'home-products'],
    queryFn: () => mobileApi.get('/products', { params: { limit: 20 } }).then((r) => r.data),
    enabled: !accessToken && productIds.length > 0,
  });

  const productsToShow: ProductItem[] = useMemo(() => {
    if (accessToken) {
      return wishlistItems
        .map((w) => w.product as ProductItem | undefined)
        .filter((p): p is ProductItem => Boolean(p));
    }
    return (fallbackProducts?.items || []).filter((p) => productIds.includes(p.id));
  }, [accessToken, wishlistItems, fallbackProducts, productIds]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={styles.topBackHeader}>
        <TouchableOpacity onPress={() => navigation.goBack?.()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerCenterTitle, { color: colors.text }]}>My Wishlist</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {productsToShow.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="heart-outline" size={34} color={colors.muted} />
            <Text style={{ color: colors.muted, marginTop: 8 }}>No saved products yet.</Text>
          </View>
        ) : (
          <View style={styles.gridWrap}>
            {productsToShow.map((p) => (
              <View key={p.id} style={{ width: '48%' }}>
                <ProductCard
                  product={p}
                  wishlisted={isWishlisted(p.id)}
                  onToggleWishlist={() => toggleWishlist(p.id)}
                  onPress={() => navigation.navigate('ProductDetail', { slug: p.slug })}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export function AddressesScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const accessToken = useMobileAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: addresses, isLoading } = useQuery<UserAddress[]>({
    queryKey: ['mobile', 'addresses'],
    queryFn: () => mobileApi.get('/users/me/addresses').then((r) => r.data),
    enabled: Boolean(accessToken),
  });

  const handleAdd = async () => {
    setSaving(true);
    try {
      await mobileApi.post('/users/me/addresses', {
        label: label || 'Home',
        fullName,
        phone,
        line1,
        city,
        state: stateCode,
        postalCode,
        countryCode: 'US',
      });
      await queryClient.invalidateQueries({ queryKey: ['mobile', 'addresses'] });
      setModalOpen(false);
      setLabel('');
      setFullName('');
      setPhone('');
      setLine1('');
      setCity('');
      setStateCode('');
      setPostalCode('');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await mobileApi.delete(`/users/me/addresses/${id}`);
    await queryClient.invalidateQueries({ queryKey: ['mobile', 'addresses'] });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={styles.topBackHeader}>
        <TouchableOpacity onPress={() => navigation.goBack?.()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerCenterTitle, { color: colors.text }]}>My Addresses</Text>
        {accessToken ? (
          <TouchableOpacity onPress={() => setModalOpen(true)}>
            <Ionicons name="add-circle" size={24} color={colors.accent} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      {!accessToken ? (
        <View style={styles.emptyWrap}>
          <Text style={{ color: colors.muted }}>Sign in to manage saved shipping addresses.</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Login')}
            style={[styles.pillCta, { backgroundColor: colors.accent, marginTop: 14 }]}
          >
            <Text style={styles.pillCtaText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
          {isLoading ? (
            <ActivityIndicator color={colors.accent} />
          ) : (addresses || []).length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.muted }}>No saved addresses yet.</Text>
            </View>
          ) : (
            (addresses || []).map((addr) => (
              <View
                key={addr.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.addrTopRow}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>
                    {addr.label || 'Address'} · {addr.fullName}
                  </Text>
                  <TouchableOpacity onPress={() => handleDelete(addr.id)}>
                    <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
                <Text style={{ color: colors.muted, marginTop: 4 }}>
                  {addr.line1}, {addr.city}, {addr.state} {addr.postalCode}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                  {addr.phone}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal
        visible={modalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                New Address
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            {[
              ['Label (Home, Work)', label, setLabel],
              ['Full Name', fullName, setFullName],
              ['Phone', phone, setPhone],
              ['Street Line 1', line1, setLine1],
              ['City', city, setCity],
              ['State', stateCode, setStateCode],
              ['Postal Code', postalCode, setPostalCode],
            ].map(([ph, val, setter]) => (
              <TextInput
                key={ph as string}
                placeholder={ph as string}
                placeholderTextColor={colors.muted}
                value={val as string}
                onChangeText={setter as (t: string) => void}
                style={[
                  styles.modalInput,
                  { backgroundColor: colors.bg, color: colors.text, borderColor: colors.border },
                ]}
              />
            ))}
            <TouchableOpacity
              disabled={saving}
              onPress={handleAdd}
              style={[styles.pillCta, { backgroundColor: colors.accent, marginTop: 8 }]}
            >
              <Text style={styles.pillCtaText}>{saving ? 'Saving...' : 'Save Address'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export function NotificationsScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const accessToken = useMobileAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ items: NotificationEntry[] }>({
    queryKey: ['mobile', 'notifications'],
    queryFn: () => mobileApi.get('/notifications').then((r) => r.data),
    enabled: Boolean(accessToken),
  });

  const markRead = async (id: string) => {
    await mobileApi.patch(`/notifications/${id}/read`);
    await queryClient.invalidateQueries({ queryKey: ['mobile', 'notifications'] });
  };

  const markAllRead = async () => {
    await mobileApi.patch('/notifications/read-all');
    await queryClient.invalidateQueries({ queryKey: ['mobile', 'notifications'] });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={styles.topBackHeader}>
        <TouchableOpacity onPress={() => navigation.goBack?.()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerCenterTitle, { color: colors.text }]}>Notifications</Text>
        {accessToken ? (
          <TouchableOpacity onPress={markAllRead}>
            <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12 }}>Read All</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 42 }} />
        )}
      </View>

      {!accessToken ? (
        <View style={styles.emptyWrap}>
          <Text style={{ color: colors.muted }}>Sign in to receive order and shipment alerts.</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Login')}
            style={[styles.pillCta, { backgroundColor: colors.accent, marginTop: 14 }]}
          >
            <Text style={styles.pillCtaText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {isLoading ? (
            <ActivityIndicator color={colors.accent} />
          ) : (data?.items || []).length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.muted }}>You are all caught up.</Text>
            </View>
          ) : (
            (data?.items || []).map((n) => (
              <TouchableOpacity
                key={n.id}
                onPress={() => markRead(n.id)}
                style={[
                  styles.card,
                  {
                    backgroundColor: n.isRead ? colors.surface : colors.accentSoft,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>{n.title}</Text>
                <Text style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>{n.message}</Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screenHeader: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
  screenTitle: { fontSize: 22, fontWeight: '800' },
  topBackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerCenterTitle: { fontSize: 18, fontWeight: '800' },
  filterPillsRow: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  filterPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  orderThumbBox: {
    width: 58,
    height: 58,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  orderThumb: { width: '100%', height: '100%' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14 },
  cardHeading: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  detailLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  divider: { height: 1, marginVertical: 6 },
  profileTopBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gearBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHeader: { alignItems: 'center', marginTop: 4, marginBottom: 18 },
  avatarCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 10,
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitials: { fontSize: 28, fontWeight: '800' },
  profileName: { fontSize: 20, fontWeight: '800' },
  memberCard: {
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },
  memberIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberTitle: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  memberSub: { color: '#ede9fe', fontSize: 12, marginTop: 2 },
  menuCard: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: '600' },
  menuBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  menuBadgeText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 18,
  },
  pillCta: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  pillCtaText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
  emptyBox: { borderWidth: 1, borderRadius: 16, padding: 28, alignItems: 'center' },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  addrTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { borderRadius: 20, borderWidth: 1, padding: 20 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  themeChip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 10,
  },
});
