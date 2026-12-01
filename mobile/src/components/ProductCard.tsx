import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveMediaUrl } from '../api/client';
import { useThemeColors } from '../stores';
import type { ProductItem } from '../types/api';

interface ProductCardProps {
  product: ProductItem;
  variant?: 'grid' | 'row';
  wishlisted?: boolean;
  onPress: () => void;
  onToggleWishlist?: () => void;
  onQuickAdd?: () => void;
}

export function ProductCard({
  product,
  variant = 'grid',
  wishlisted = false,
  onPress,
  onToggleWishlist,
  onQuickAdd,
}: ProductCardProps) {
  const colors = useThemeColors();
  const primaryImage =
    product.images?.find((img) => img.isPrimary)?.url || product.images?.[0]?.url;
  const imageUri = resolveMediaUrl(primaryImage);
  const displayPrice = Number(product.variants?.[0]?.price ?? product.basePrice ?? 0);
  const compareAt = Number(product.variants?.[0]?.compareAtPrice ?? product.compareAtPrice ?? 0);
  const hasDiscount = compareAt > displayPrice && displayPrice > 0;
  const discountPct = hasDiscount ? Math.round(((compareAt - displayPrice) / compareAt) * 100) : 0;
  const rating = Number(product.ratingAvg ?? 0);
  const ratingCount = product.ratingCount ?? 0;

  if (variant === 'row') {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        style={[styles.rowCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <View style={[styles.rowImageBox, { backgroundColor: colors.surfaceMuted }]}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.rowImage} resizeMode="cover" />
          ) : (
            <Ionicons name="cube-outline" size={26} color={colors.muted} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.text }]}>
            {product.name}
          </Text>
          <View style={styles.priceLine}>
            <Text style={[styles.rowPrice, { color: colors.text }]}>
              ${displayPrice.toFixed(2)}
            </Text>
            {hasDiscount ? (
              <Text style={[styles.strikePrice, { color: colors.muted }]}>
                ${compareAt.toFixed(2)}
              </Text>
            ) : null}
          </View>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color="#f59e0b" />
            <Text style={[styles.ratingText, { color: colors.muted }]}>
              {rating > 0 ? `${rating.toFixed(1)} (${ratingCount})` : 'New arrival'}
            </Text>
          </View>
        </View>
        {onQuickAdd ? (
          <TouchableOpacity
            accessibilityLabel={`Quick add ${product.name}`}
            activeOpacity={0.8}
            onPress={onQuickAdd}
            style={[styles.quickAddBtn, { backgroundColor: colors.accent }]}
          >
            <Ionicons name="cart" size={18} color={colors.accentText} />
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      style={[styles.gridCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={[styles.gridImageBox, { backgroundColor: colors.surfaceMuted }]}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.gridImage} resizeMode="cover" />
        ) : (
          <Ionicons name="bag-outline" size={38} color={colors.muted} />
        )}
        {hasDiscount ? (
          <View style={[styles.discountBadge, { backgroundColor: colors.accent }]}>
            <Text style={styles.discountText}>-{discountPct}%</Text>
          </View>
        ) : null}
        {onToggleWishlist ? (
          <TouchableOpacity
            accessibilityLabel={`Toggle wishlist for ${product.name}`}
            activeOpacity={0.8}
            onPress={onToggleWishlist}
            style={[
              styles.heartBtn,
              {
                backgroundColor: colors.isDark ? 'rgba(21,20,36,0.88)' : 'rgba(255,255,255,0.94)',
              },
            ]}
          >
            <Ionicons
              name={wishlisted ? 'heart' : 'heart-outline'}
              size={16}
              color={wishlisted ? colors.danger : colors.text}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.gridBody}>
        <Text numberOfLines={1} style={[styles.gridTitle, { color: colors.text }]}>
          {product.name}
        </Text>
        <View style={styles.priceLine}>
          <Text style={[styles.gridPrice, { color: colors.text }]}>${displayPrice.toFixed(2)}</Text>
          {hasDiscount ? (
            <Text style={[styles.strikePrice, { color: colors.muted }]}>
              ${compareAt.toFixed(2)}
            </Text>
          ) : null}
        </View>
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={13} color="#f59e0b" />
          <Text style={[styles.ratingText, { color: colors.muted }]}>
            {rating > 0 ? `${rating.toFixed(1)} (${ratingCount})` : 'Featured'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  gridCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  gridImageBox: {
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  discountBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  discountText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  heartBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridBody: {
    padding: 12,
    gap: 4,
  },
  gridTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  gridPrice: {
    fontSize: 15,
    fontWeight: '800',
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  strikePrice: {
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '500',
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  rowImageBox: {
    width: 68,
    height: 68,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  rowImage: {
    width: '100%',
    height: '100%',
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowPrice: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  quickAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
