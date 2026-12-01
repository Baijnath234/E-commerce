import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { mobileApi, resolveMediaUrl } from '../api/client';
import { ProductCard } from '../components/ProductCard';
import { useWishlistSync } from '../hooks/useWishlist';
import { useMobileAuthStore, useMobileCartStore, useThemeColors } from '../stores';
import type {
  BrandSummary,
  CategorySummary,
  NotificationEntry,
  ProductItem,
  ProductVariant,
  StorefrontPublished,
} from '../types/api';

type NavProp = {
  navigate: (screen: string, params?: Record<string, unknown>) => void;
  goBack?: () => void;
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CATEGORY_PASTELS = ['#dbeafe', '#ffedd5', '#dcfce7', '#fce7f3', '#ede9fe', '#fef3c7'];

function getCategoryIcon(nameOrSlug: string): keyof typeof Ionicons.glyphMap {
  const key = nameOrSlug.toLowerCase();
  if (key.includes('electr') || key.includes('audio') || key.includes('tech'))
    return 'laptop-outline';
  if (key.includes('fashion') || key.includes('apparel') || key.includes('cloth'))
    return 'shirt-outline';
  if (key.includes('home') || key.includes('living')) return 'home-outline';
  if (key.includes('beauty') || key.includes('care')) return 'sparkles-outline';
  if (key.includes('sport') || key.includes('fit')) return 'basketball-outline';
  if (key.includes('accessor') || key.includes('watch')) return 'watch-outline';
  return 'grid-outline';
}

function getSwatchColor(colorName: string): string {
  const lower = colorName.toLowerCase();
  if (lower.includes('black') || lower.includes('obsidian') || lower.includes('graphite'))
    return '#18181b';
  if (lower.includes('white') || lower.includes('pearl') || lower.includes('ivory'))
    return '#f3f4f6';
  if (lower.includes('blue') || lower.includes('navy') || lower.includes('cobalt'))
    return '#3b82f6';
  if (lower.includes('silver') || lower.includes('titanium') || lower.includes('gray'))
    return '#94a3b8';
  if (lower.includes('purple') || lower.includes('violet')) return '#7c3aed';
  if (lower.includes('red') || lower.includes('crimson')) return '#ef4444';
  if (lower.includes('green') || lower.includes('emerald')) return '#10b981';
  if (lower.includes('gold') || lower.includes('amber')) return '#d97706';
  return '#6b7280';
}

export function HomeScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const user = useMobileAuthStore((s) => s.user);
  const accessToken = useMobileAuthStore((s) => s.accessToken);
  const { isWishlisted, toggleWishlist } = useWishlistSync();
  const [bannerIndex, setBannerIndex] = useState(0);

  const { data: storefront } = useQuery<StorefrontPublished>({
    queryKey: ['mobile', 'storefront-published'],
    queryFn: () => mobileApi.get('/storefront/published').then((r) => r.data),
  });

  const { data: categoriesData } = useQuery<{ items: CategorySummary[] }>({
    queryKey: ['mobile', 'categories'],
    queryFn: () =>
      mobileApi
        .get('/categories', { params: { limit: 12, activeOnly: 'true' } })
        .then((r) => r.data),
  });

  const {
    data: productsData,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<{ items: ProductItem[] }>({
    queryKey: ['mobile', 'home-products'],
    queryFn: () =>
      mobileApi
        .get('/products', { params: { limit: 10, sortBy: 'salesCount', sortOrder: 'DESC' } })
        .then((r) => r.data),
  });

  const { data: notificationsData } = useQuery<{ items: NotificationEntry[] }>({
    queryKey: ['mobile', 'notifications'],
    queryFn: () => mobileApi.get('/notifications', { params: { limit: 20 } }).then((r) => r.data),
    enabled: Boolean(accessToken),
  });

  const unreadCount = useMemo(
    () => (notificationsData?.items || []).filter((n) => !n.isRead).length,
    [notificationsData],
  );

  const banners = useMemo(() => {
    const heroSections = (storefront?.sections || []).filter(
      (sec) =>
        sec.isVisible && (sec.type === 'hero' || sec.type === 'banner' || sec.type === 'promo'),
    );
    if (heroSections.length > 0) {
      return heroSections.map((s) => ({
        id: s.id,
        eyebrow: s.subtitle || 'Special Offer',
        headline: s.title || 'Up to 70% OFF',
      }));
    }
    return [
      { id: 'offer-1', eyebrow: 'Special Offer', headline: 'New Season Essentials' },
      { id: 'offer-2', eyebrow: 'Limited Drops', headline: 'Curated Tech & Gear' },
    ];
  }, [storefront]);

  const categories = categoriesData?.items || [];
  const products = productsData?.items || [];
  const greetingName = user?.firstName || 'Guest';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
          />
        }
        contentContainerStyle={styles.homeScroll}
      >
        {/* Top Greeting Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greetingTitle, { color: colors.text }]}>
              Hello, {greetingName}
            </Text>
            <Text style={[styles.greetingSub, { color: colors.muted }]}>
              Great to see you again!
            </Text>
          </View>
          <TouchableOpacity
            accessibilityLabel="Notifications"
            activeOpacity={0.8}
            onPress={() => navigation.navigate('Notifications')}
            style={[
              styles.bellBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="notifications-outline" size={21} color={colors.text} />
            {unreadCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* Search Trigger Pill */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => navigation.navigate('Search')}
          style={[
            styles.searchBarBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={colors.muted} />
          <Text style={[styles.searchPlaceholder, { color: colors.muted }]}>
            Search products...
          </Text>
        </TouchableOpacity>

        {/* Promo Banner Carousel */}
        <View style={styles.bannerSection}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / (SCREEN_WIDTH - 32));
              setBannerIndex(idx);
            }}
          >
            {banners.map((banner) => (
              <LinearGradient
                key={banner.id}
                colors={['#3b1c8c', '#632ce5', '#8b5cf6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.promoCard, { width: SCREEN_WIDTH - 32 }]}
              >
                <View style={styles.promoContent}>
                  <Text style={styles.promoEyebrow}>{banner.eyebrow}</Text>
                  <Text numberOfLines={2} style={styles.promoTitle}>
                    {banner.headline}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate('Categories')}
                    style={styles.promoCta}
                  >
                    <Text style={styles.promoCtaText}>Shop Now</Text>
                    <Ionicons name="arrow-forward" size={14} color="#111827" />
                  </TouchableOpacity>
                </View>
                <View style={styles.promoIconCircle}>
                  <Ionicons name="headset" size={56} color="rgba(255,255,255,0.88)" />
                </View>
              </LinearGradient>
            ))}
          </ScrollView>
          {banners.length > 1 ? (
            <View style={styles.dotsRow}>
              {banners.map((b, idx) => (
                <View
                  key={b.id}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: idx === bannerIndex ? colors.accent : colors.border,
                      width: idx === bannerIndex ? 16 : 6,
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}
        </View>

        {/* Circular Category Row */}
        {categories.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryScroll}
          >
            {categories.map((cat, idx) => {
              const bgTint = CATEGORY_PASTELS[idx % CATEGORY_PASTELS.length];
              const catImg = resolveMediaUrl(cat.imageUrl);
              return (
                <TouchableOpacity
                  key={cat.id}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('Categories', { categoryId: cat.id })}
                  style={styles.categoryItem}
                >
                  <View style={[styles.categoryCircle, { backgroundColor: bgTint }]}>
                    {catImg ? (
                      <Image source={{ uri: catImg }} style={styles.categoryCircleImg} />
                    ) : (
                      <Ionicons
                        name={getCategoryIcon(cat.slug || cat.name)}
                        size={22}
                        color="#1f2937"
                      />
                    )}
                  </View>
                  <Text numberOfLines={1} style={[styles.categoryLabel, { color: colors.text }]}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Trending Products Grid */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Trending Products</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => navigation.navigate('Categories')}
            style={styles.seeAllBtn}
          >
            <Text style={[styles.seeAllText, { color: colors.accent }]}>See All</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.accent} />
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <ActivityIndicator color={colors.accent} style={{ marginVertical: 28 }} />
        ) : products.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="storefront-outline" size={30} color={colors.muted} />
            <Text style={{ color: colors.muted, marginTop: 8 }}>No products published yet.</Text>
          </View>
        ) : (
          <View style={styles.gridWrap}>
            {products.map((product) => (
              <View key={product.id} style={styles.gridCol}>
                <ProductCard
                  product={product}
                  wishlisted={isWishlisted(product.id)}
                  onToggleWishlist={() => toggleWishlist(product.id)}
                  onPress={() => navigation.navigate('ProductDetail', { slug: product.slug })}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export function CategoriesScreen({
  navigation,
  route,
}: {
  navigation: NavProp;
  route?: { params?: { categoryId?: string; brandId?: string } };
}) {
  const colors = useThemeColors();
  const { isWishlisted, toggleWishlist } = useWishlistSync();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(
    route?.params?.categoryId,
  );
  const [sortBy, setSortBy] = useState<'createdAt' | 'price'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');

  const { data: categoriesData } = useQuery<{ items: CategorySummary[] }>({
    queryKey: ['mobile', 'categories'],
    queryFn: () =>
      mobileApi
        .get('/categories', { params: { limit: 20, activeOnly: 'true' } })
        .then((r) => r.data),
  });

  const {
    data: productsData,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<{ items: ProductItem[] }>({
    queryKey: ['mobile', 'catalog', selectedCategoryId, route?.params?.brandId, sortBy, sortOrder],
    queryFn: () =>
      mobileApi
        .get('/products', {
          params: {
            categoryId: selectedCategoryId || undefined,
            brandId: route?.params?.brandId || undefined,
            sortBy,
            sortOrder,
            limit: 30,
          },
        })
        .then((r) => r.data),
  });

  const categories = categoriesData?.items || [];
  const products = productsData?.items || [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View style={styles.screenHeader}>
        <Text style={[styles.screenTitle, { color: colors.text }]}>Categories</Text>
        <TouchableOpacity
          accessibilityLabel="Search catalog"
          onPress={() => navigation.navigate('Search')}
          style={[
            styles.iconCircleBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsRow}
        >
          <TouchableOpacity
            onPress={() => setSelectedCategoryId(undefined)}
            style={[
              styles.pillChip,
              {
                backgroundColor: !selectedCategoryId ? colors.accent : colors.surface,
                borderColor: !selectedCategoryId ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={{
                color: !selectedCategoryId ? colors.accentText : colors.text,
                fontWeight: '600',
              }}
            >
              All
            </Text>
          </TouchableOpacity>
          {categories.map((c) => {
            const active = selectedCategoryId === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => setSelectedCategoryId(c.id)}
                style={[
                  styles.pillChip,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={{ color: active ? colors.accentText : colors.text, fontWeight: '600' }}
                >
                  {c.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.sortRow}>
          <TouchableOpacity
            onPress={() => {
              setSortBy('createdAt');
              setSortOrder('DESC');
            }}
            style={[
              styles.sortChip,
              {
                backgroundColor: sortBy === 'createdAt' ? colors.accentSoft : colors.surface,
                borderColor: sortBy === 'createdAt' ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={{
                color: sortBy === 'createdAt' ? colors.accent : colors.muted,
                fontSize: 12,
                fontWeight: '600',
              }}
            >
              Newest
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setSortBy('price');
              setSortOrder('ASC');
            }}
            style={[
              styles.sortChip,
              {
                backgroundColor:
                  sortBy === 'price' && sortOrder === 'ASC' ? colors.accentSoft : colors.surface,
                borderColor:
                  sortBy === 'price' && sortOrder === 'ASC' ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={{
                color: sortBy === 'price' && sortOrder === 'ASC' ? colors.accent : colors.muted,
                fontSize: 12,
                fontWeight: '600',
              }}
            >
              Price: Low to High
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setSortBy('price');
              setSortOrder('DESC');
            }}
            style={[
              styles.sortChip,
              {
                backgroundColor:
                  sortBy === 'price' && sortOrder === 'DESC' ? colors.accentSoft : colors.surface,
                borderColor:
                  sortBy === 'price' && sortOrder === 'DESC' ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={{
                color: sortBy === 'price' && sortOrder === 'DESC' ? colors.accent : colors.muted,
                fontSize: 12,
                fontWeight: '600',
              }}
            >
              Price: High to Low
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          data={products}
          numColumns={2}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
            />
          }
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.muted }}>No products match this filter.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={{ flex: 1 }}>
              <ProductCard
                product={item}
                wishlisted={isWishlisted(item.id)}
                onToggleWishlist={() => toggleWishlist(item.id)}
                onPress={() => navigation.navigate('ProductDetail', { slug: item.slug })}
              />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

export const CatalogScreen = CategoriesScreen;

export function SearchScreen({ navigation }: { navigation: NavProp }) {
  const colors = useThemeColors();
  const addItem = useMobileCartStore((s) => s.addItem);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'All' | 'Products' | 'Categories' | 'Brands'>('All');
  const [addedBanner, setAddedBanner] = useState('');

  const { data: productsData, isLoading: productsLoading } = useQuery<{ items: ProductItem[] }>({
    queryKey: ['mobile', 'search-products', search],
    queryFn: () =>
      mobileApi
        .get('/products', { params: { search: search.trim() || undefined, limit: 20 } })
        .then((r) => r.data),
  });

  const { data: categoriesData } = useQuery<{ items: CategorySummary[] }>({
    queryKey: ['mobile', 'categories'],
    queryFn: () => mobileApi.get('/categories', { params: { limit: 20 } }).then((r) => r.data),
  });

  const { data: brandsData } = useQuery<{ items: BrandSummary[] }>({
    queryKey: ['mobile', 'brands'],
    queryFn: () => mobileApi.get('/brands', { params: { limit: 20 } }).then((r) => r.data),
  });

  const queryLower = search.trim().toLowerCase();
  const products = productsData?.items || [];
  const filteredCategories = (categoriesData?.items || []).filter((c) =>
    !queryLower ? true : c.name.toLowerCase().includes(queryLower),
  );
  const filteredBrands = (brandsData?.items || []).filter((b) =>
    !queryLower ? true : b.name.toLowerCase().includes(queryLower),
  );

  const popularQueries = useMemo(() => {
    const names = [
      ...(categoriesData?.items || []).slice(0, 3).map((c) => c.name),
      ...(brandsData?.items || []).slice(0, 3).map((b) => b.name),
    ];
    return Array.from(new Set(names));
  }, [categoriesData, brandsData]);

  const quickAddProduct = (p: ProductItem) => {
    const firstVariant = p.variants?.[0];
    if (!firstVariant) {
      navigation.navigate('ProductDetail', { slug: p.slug });
      return;
    }
    const primaryImg = p.images?.find((img) => img.isPrimary)?.url || p.images?.[0]?.url;
    addItem({
      variantId: firstVariant.id,
      productId: p.id,
      productName: p.name,
      variantName: firstVariant.name,
      price: Number(firstVariant.price),
      quantity: 1,
      imageUrl: primaryImg ?? null,
    });
    setAddedBanner(`Added "${p.name}" to cart`);
    setTimeout(() => setAddedBanner(''), 2000);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      {/* Search Bar Header */}
      <View style={styles.searchHeaderRow}>
        <TouchableOpacity
          accessibilityLabel="Back"
          onPress={() => navigation.goBack?.()}
          style={styles.backIconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View
          style={[
            styles.searchInputWrap,
            { backgroundColor: colors.surface, borderColor: colors.accent },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={colors.muted} />
          <TextInput
            autoFocus
            placeholder="Search products, categories, brands..."
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            style={[styles.searchTextInput, { color: colors.text }]}
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch('')} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={[styles.tabsRow, { borderBottomColor: colors.border }]}>
        {(['All', 'Products', 'Categories', 'Brands'] as const).map((tab) => {
          const active = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tabBtn,
                active && { borderBottomColor: colors.accent, borderBottomWidth: 2 },
              ]}
            >
              <Text
                style={{
                  color: active ? colors.accent : colors.muted,
                  fontWeight: active ? '700' : '500',
                  fontSize: 14,
                }}
              >
                {tab}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {addedBanner ? (
        <View style={[styles.toastBar, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>
            {addedBanner}
          </Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {(activeTab === 'All' || activeTab === 'Products') && (
          <View>
            {productsLoading ? (
              <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} />
            ) : products.length === 0 ? (
              <Text style={{ color: colors.muted, marginVertical: 12 }}>
                No matching products found.
              </Text>
            ) : (
              products.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  variant="row"
                  onPress={() => navigation.navigate('ProductDetail', { slug: item.slug })}
                  onQuickAdd={() => quickAddProduct(item)}
                />
              ))
            )}
          </View>
        )}

        {(activeTab === 'Categories' ||
          (activeTab === 'All' && filteredCategories.length > 0 && queryLower.length > 0)) && (
          <View style={{ marginTop: 8 }}>
            <Text style={[styles.subSectionHeading, { color: colors.text }]}>Categories</Text>
            <View style={styles.chipWrap}>
              {filteredCategories.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => navigation.navigate('Categories', { categoryId: c.id })}
                  style={[
                    styles.tagChip,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name={getCategoryIcon(c.name)} size={14} color={colors.accent} />
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {(activeTab === 'Brands' ||
          (activeTab === 'All' && filteredBrands.length > 0 && queryLower.length > 0)) && (
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.subSectionHeading, { color: colors.text }]}>Brands</Text>
            <View style={styles.chipWrap}>
              {filteredBrands.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  onPress={() => navigation.navigate('Categories', { brandId: b.id })}
                  style={[
                    styles.tagChip,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="pricetag-outline" size={14} color={colors.accent} />
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>
                    {b.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {popularQueries.length > 0 ? (
          <View style={{ marginTop: 18 }}>
            <Text style={[styles.subSectionHeading, { color: colors.text }]}>Popular Searches</Text>
            <View style={styles.chipWrap}>
              {popularQueries.map((term) => (
                <TouchableOpacity
                  key={term}
                  onPress={() => setSearch(term)}
                  style={[styles.popularChip, { backgroundColor: colors.surfaceMuted }]}
                >
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '500' }}>
                    {term}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

export function ProductDetailScreen({
  route,
  navigation,
}: {
  route: { params: { slug: string } };
  navigation: NavProp;
}) {
  const colors = useThemeColors();
  const addItem = useMobileCartStore((s) => s.addItem);
  const { isWishlisted, toggleWishlist } = useWishlistSync();
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [imageIndex, setImageIndex] = useState(0);
  const [added, setAdded] = useState(false);

  const { data: product, isLoading } = useQuery<ProductItem>({
    queryKey: ['mobile', 'product', route.params.slug],
    queryFn: () => mobileApi.get(`/products/slug/${route.params.slug}`).then((r) => r.data),
  });

  const variants = useMemo(() => product?.variants || [], [product]);
  const selectedVariant: ProductVariant | undefined = useMemo(() => {
    if (selectedVariantId) {
      return variants.find((v) => v.id === selectedVariantId) || variants[0];
    }
    return variants[0];
  }, [variants, selectedVariantId]);

  const distinctColors = useMemo(() => {
    const list: string[] = [];
    for (const v of variants) {
      if (v.color && !list.includes(v.color)) list.push(v.color);
    }
    return list;
  }, [variants]);

  if (isLoading || !product) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: colors.bg,
        }}
      >
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const images = product.images?.length ? product.images : [];
  const price = Number(selectedVariant?.price ?? product.basePrice ?? 0);
  const compareAt = Number(selectedVariant?.compareAtPrice ?? product.compareAtPrice ?? 0);
  const hasDiscount = compareAt > price && price > 0;
  const discountPct = hasDiscount ? Math.round(((compareAt - price) / compareAt) * 100) : 0;
  const availableStock = selectedVariant?.inventory
    ? selectedVariant.inventory.quantityOnHand - selectedVariant.inventory.quantityReserved
    : null;
  const rating = Number(product.ratingAvg ?? 0);
  const saved = isWishlisted(product.id);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${product.name} — $${price.toFixed(2)}`,
      });
    } catch {
      // Ignore share cancel
    }
  };

  const handleAddToCart = () => {
    if (!selectedVariant) return;
    const primaryImage =
      product.images?.find((img) => img.isPrimary)?.url || product.images?.[0]?.url;
    addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      productName: product.name,
      variantName: selectedVariant.name,
      price,
      quantity: 1,
      imageUrl: primaryImage ?? null,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      {/* Floating Header */}
      <View style={styles.detailHeader}>
        <TouchableOpacity
          accessibilityLabel="Back"
          onPress={() => navigation.goBack?.()}
          style={[
            styles.floatingBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity
            accessibilityLabel="Wishlist"
            onPress={() => toggleWishlist(product.id)}
            style={[
              styles.floatingBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons
              name={saved ? 'heart' : 'heart-outline'}
              size={20}
              color={saved ? colors.danger : colors.text}
            />
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityLabel="Share"
            onPress={handleShare}
            style={[
              styles.floatingBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="share-outline" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        {/* Swipeable Gallery */}
        <View style={[styles.galleryWrap, { backgroundColor: colors.surfaceMuted }]}>
          {images.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                setImageIndex(Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH));
              }}
            >
              {images.map((img) => {
                const uri = resolveMediaUrl(img.url);
                return (
                  <View key={img.id} style={[styles.gallerySlide, { width: SCREEN_WIDTH }]}>
                    {uri ? (
                      <Image source={{ uri }} style={styles.detailImage} resizeMode="contain" />
                    ) : (
                      <Ionicons name="cube-outline" size={64} color={colors.muted} />
                    )}
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <View style={[styles.gallerySlide, { width: SCREEN_WIDTH }]}>
              <Ionicons name="cube-outline" size={72} color={colors.muted} />
            </View>
          )}
          {images.length > 1 ? (
            <View style={styles.dotsRow}>
              {images.map((img, idx) => (
                <View
                  key={img.id}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: idx === imageIndex ? colors.accent : colors.border,
                      width: idx === imageIndex ? 16 : 6,
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={{ padding: 18 }}>
          <View style={styles.detailTitleRow}>
            <Text style={[styles.detailTitle, { color: colors.text, flex: 1 }]}>
              {product.name}
            </Text>
            {hasDiscount ? (
              <View style={[styles.discountPill, { backgroundColor: colors.accent }]}>
                <Text style={styles.discountPillText}>-{discountPct}%</Text>
              </View>
            ) : null}
          </View>

          <View style={[styles.ratingRow, { marginTop: 8 }]}>
            <Ionicons name="star" size={15} color="#f59e0b" />
            <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '500' }}>
              {rating > 0
                ? `${rating.toFixed(1)} (${product.ratingCount || 0} reviews)`
                : availableStock !== null
                  ? `${Math.max(0, availableStock)} in stock`
                  : 'Verified product'}
            </Text>
          </View>

          <View style={styles.detailPriceRow}>
            <Text style={[styles.detailPrice, { color: colors.text }]}>${price.toFixed(2)}</Text>
            {hasDiscount ? (
              <Text style={[styles.detailStrike, { color: colors.muted }]}>
                ${compareAt.toFixed(2)}
              </Text>
            ) : null}
          </View>

          <Text style={[styles.detailDesc, { color: colors.muted }]}>
            {product.description || product.shortDescription}
          </Text>

          {/* Color Selector */}
          {distinctColors.length > 0 ? (
            <View style={{ marginTop: 18 }}>
              <Text style={[styles.optionLabel, { color: colors.text }]}>Color</Text>
              <View style={styles.swatchRow}>
                {distinctColors.map((col) => {
                  const matchingVariant = variants.find((v) => v.color === col);
                  const active = selectedVariant?.color === col;
                  return (
                    <TouchableOpacity
                      key={col}
                      onPress={() => matchingVariant && setSelectedVariantId(matchingVariant.id)}
                      style={[
                        styles.swatchOuter,
                        { borderColor: active ? colors.accent : 'transparent' },
                      ]}
                    >
                      <View
                        style={[
                          styles.swatchDot,
                          { backgroundColor: getSwatchColor(col), borderColor: colors.border },
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Variant / Size / Option Selector */}
          {variants.length > 0 ? (
            <View style={{ marginTop: 18 }}>
              <Text style={[styles.optionLabel, { color: colors.text }]}>
                {variants[0].size ? 'Size / Option' : 'Variant'}
              </Text>
              <View style={styles.variantPillsRow}>
                {variants.map((v) => {
                  const active = v.id === selectedVariant?.id;
                  return (
                    <TouchableOpacity
                      key={v.id}
                      onPress={() => setSelectedVariantId(v.id)}
                      style={[
                        styles.variantPill,
                        {
                          backgroundColor: active ? colors.accentSoft : colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? colors.accent : colors.text,
                          fontWeight: active ? '700' : '500',
                          fontSize: 13,
                        }}
                      >
                        {v.size || v.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Bottom Sticky Add to Cart Bar */}
      <View
        style={[
          styles.stickyFooter,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
        <TouchableOpacity
          disabled={!selectedVariant || (availableStock !== null && availableStock <= 0)}
          activeOpacity={0.88}
          onPress={handleAddToCart}
          style={[
            styles.addToCartBtn,
            {
              backgroundColor:
                availableStock !== null && availableStock <= 0 ? colors.muted : colors.accent,
            },
          ]}
        >
          <Text style={styles.addToCartText}>
            {availableStock !== null && availableStock <= 0
              ? 'Out of Stock'
              : added
                ? 'Added to Cart ✓'
                : 'Add to Cart'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityLabel="Toggle Wishlist"
          activeOpacity={0.8}
          onPress={() => toggleWishlist(product.id)}
          style={[
            styles.stickyWishBtn,
            { backgroundColor: colors.accentSoft, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name={saved ? 'heart' : 'heart-outline'}
            size={22}
            color={saved ? colors.danger : colors.accent}
          />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  homeScroll: { padding: 16, paddingBottom: 28 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  greetingTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  greetingSub: { fontSize: 13, marginTop: 2 },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  searchBarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  searchPlaceholder: { fontSize: 14 },
  bannerSection: { marginBottom: 18 },
  promoCard: {
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 148,
  },
  promoContent: { flex: 1, paddingRight: 10 },
  promoEyebrow: { color: '#e9d5ff', fontSize: 13, fontWeight: '600' },
  promoTitle: { color: '#ffffff', fontSize: 23, fontWeight: '800', marginTop: 4, marginBottom: 14 },
  promoCta: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  promoCtaText: { color: '#111827', fontWeight: '700', fontSize: 13 },
  promoIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  dot: { height: 6, borderRadius: 3 },
  categoryScroll: { gap: 16, paddingBottom: 18 },
  categoryItem: { alignItems: 'center', width: 64 },
  categoryCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  categoryCircleImg: { width: '100%', height: '100%' },
  categoryLabel: { fontSize: 12, fontWeight: '600', marginTop: 6, textAlign: 'center' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800' },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  seeAllText: { fontSize: 13, fontWeight: '700' },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridCol: { width: '48%' },
  emptyBox: { borderWidth: 1, borderRadius: 16, padding: 28, alignItems: 'center' },
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  screenTitle: { fontSize: 22, fontWeight: '800' },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillsRow: { paddingHorizontal: 16, gap: 8, paddingBottom: 10 },
  pillChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  sortRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  sortChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  searchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backIconBtn: { padding: 4 },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 44,
  },
  searchTextInput: { flex: 1, fontSize: 15 },
  tabsRow: { flexDirection: 'row', borderBottomWidth: 1, paddingHorizontal: 16 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  toastBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
  },
  subSectionHeading: { fontSize: 15, fontWeight: '700', marginBottom: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  popularChip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  floatingBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryWrap: { paddingBottom: 14 },
  gallerySlide: { height: 270, alignItems: 'center', justifyContent: 'center' },
  detailImage: { width: '90%', height: '90%' },
  detailTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  detailTitle: { fontSize: 22, fontWeight: '800' },
  discountPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  discountPillText: { color: '#ffffff', fontWeight: '800', fontSize: 12 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 12 },
  detailPrice: { fontSize: 26, fontWeight: '800' },
  detailStrike: { fontSize: 16, textDecorationLine: 'line-through' },
  detailDesc: { fontSize: 14, lineHeight: 22, marginTop: 12 },
  optionLabel: { fontSize: 15, fontWeight: '700', marginBottom: 10 },
  swatchRow: { flexDirection: 'row', gap: 12 },
  swatchOuter: { padding: 3, borderRadius: 18, borderWidth: 2 },
  swatchDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1 },
  variantPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  variantPill: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  addToCartBtn: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addToCartText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  stickyWishBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
