import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { Trash2 } from 'lucide-react';
import { apiClient, axiosInstance } from '@/api/client';
import type { ShippingMethod } from '@/api/types';
import { useAuthStore } from '@/stores/auth.store';
import { useCartStore } from '@/stores/cart.store';
import { useToastStore } from '@/stores/toast.store';
import { Button, EmptyState, Input, Select } from '@/ui-kit';

export function CartPage() {
  const [couponInput, setCouponInput] = useState('');
  const { user } = useAuthStore();
  const { guestItems, updateGuestQty, removeGuestItem } = useCartStore();
  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();

  const { data: serverCart, isLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: () => apiClient.cart.$get(),
    enabled: Boolean(user),
  });

  const updateQtyMutation = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      axiosInstance.patch(`/cart/items/${itemId}`, { quantity }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
    onError: () => pushToast({ title: 'Unable to update quantity', variant: 'error' }),
  });

  const removeMutation = useMutation({
    mutationFn: (itemId: string) => axiosInstance.delete(`/cart/items/${itemId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });

  const applyCouponMutation = useMutation({
    mutationFn: (code: string) => axiosInstance.post('/cart/coupon', { code }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      pushToast({ title: 'Coupon applied', variant: 'success' });
    },
    onError: () => pushToast({ title: 'Invalid or ineligible coupon', variant: 'error' }),
  });

  const removeCouponMutation = useMutation({
    mutationFn: () => axiosInstance.delete('/cart/coupon'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });

  const guestSubtotal = useMemo(
    () => guestItems.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [guestItems],
  );
  const guestTax = Number((guestSubtotal * 0.08).toFixed(2));
  const guestShipping = guestSubtotal >= 100 || guestSubtotal === 0 ? 0 : 9.99;

  const isEmpty = user ? (serverCart?.items || []).length === 0 : guestItems.length === 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight mb-8">Shopping Cart</h1>
      {!isLoading && isEmpty ? (
        <EmptyState
          title="Your shopping cart is empty"
          description="Explore our catalog to add physical products to your order."
          action={
            <Link to="/products">
              <Button>Browse Products</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {user
              ? (serverCart?.items || []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <p className="font-semibold">{item.variant.product?.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.variant.name} · SKU: {item.variant.sku}
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        ${Number(item.variant.price).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min={1}
                        aria-label={`Quantity for ${item.variant.name}`}
                        value={item.quantity}
                        onChange={(e) =>
                          updateQtyMutation.mutate({
                            itemId: item.id,
                            quantity: Math.max(1, Number(e.target.value)),
                          })
                        }
                        className="h-9 w-16 rounded-lg border border-slate-300 text-center text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() => removeMutation.mutate(item.id)}
                        className="text-rose-500 hover:text-rose-600 p-1.5"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              : guestItems.map((item) => (
                  <div
                    key={item.variantId}
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <p className="font-semibold">{item.productName}</p>
                      <p className="text-xs text-slate-500">
                        {item.variantName} · SKU: {item.sku}
                      </p>
                      <p className="mt-1 text-sm font-medium">${item.price.toFixed(2)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => updateGuestQty(item.variantId, Number(e.target.value))}
                        className="h-9 w-16 rounded-lg border border-slate-300 text-center text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => removeGuestItem(item.variantId)}
                        className="text-rose-500 hover:text-rose-600 p-1.5"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
          </div>

          <aside className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 h-fit dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-semibold">Order Summary</h2>
            {user && (
              <div className="flex gap-2">
                <Input
                  placeholder="Coupon code (e.g. WELCOME15)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                />
                <Button
                  variant="outline"
                  onClick={() => applyCouponMutation.mutate(couponInput)}
                  disabled={!couponInput.trim()}
                >
                  Apply
                </Button>
              </div>
            )}
            {user && serverCart?.couponCode && (
              <div className="flex items-center justify-between text-xs text-emerald-600">
                <span>Coupon: {serverCart.couponCode}</span>
                <button className="underline" onClick={() => removeCouponMutation.mutate()}>
                  Remove
                </button>
              </div>
            )}
            <div className="space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span>${(user ? serverCart?.subtotal || 0 : guestSubtotal).toFixed(2)}</span>
              </div>
              {user && (serverCart?.discountTotal || 0) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span>-${serverCart!.discountTotal.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Estimated Tax (8%)</span>
                <span>${(user ? serverCart?.estimatedTax || 0 : guestTax).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Estimated Shipping</span>
                <span>
                  ${(user ? serverCart?.estimatedShipping || 0 : guestShipping).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold dark:border-slate-800">
                <span>Total</span>
                <span>
                  $
                  {(user
                    ? serverCart?.grandTotal || 0
                    : guestSubtotal + guestTax + guestShipping
                  ).toFixed(2)}
                </span>
              </div>
            </div>
            <Link to="/checkout" className="block">
              <Button className="w-full" size="lg">
                Proceed to Checkout
              </Button>
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}

const checkoutSchema = yup.object({
  fullName: yup.string().required('Full name is required'),
  phone: yup.string().required('Phone number is required'),
  line1: yup.string().required('Street address is required'),
  line2: yup.string().optional(),
  city: yup.string().required('City is required'),
  state: yup.string().required('State/Province is required'),
  postalCode: yup.string().required('Postal code is required'),
  countryCode: yup.string().length(2, '2-letter country code').required('Country is required'),
  sameBilling: yup.boolean().default(true),
  billingLine1: yup.string().when('sameBilling', {
    is: false,
    then: (s) => s.required('Billing address is required'),
    otherwise: (s) => s.optional(),
  }),
  shippingMethodId: yup.string().optional(),
  couponCode: yup.string().optional(),
  notes: yup.string().optional(),
});

type CheckoutFormValues = yup.InferType<typeof checkoutSchema>;

export function CheckoutPage() {
  const { user } = useAuthStore();
  const { guestItems, clearGuestCart } = useCartStore();
  const pushToast = useToastStore((s) => s.push);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [idempotencyKey] = useState(
    () => `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
  );

  const { data: shippingMethods } = useQuery<ShippingMethod[]>({
    queryKey: ['shipping-methods'],
    queryFn: () => axiosInstance.get('/shipping/methods').then((r) => r.data),
  });

  const { data: serverCart } = useQuery({
    queryKey: ['cart'],
    queryFn: () => apiClient.cart.$get(),
    enabled: Boolean(user),
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    resolver: yupResolver(checkoutSchema),
    defaultValues: {
      fullName: user ? `${user.firstName} ${user.lastName}` : '',
      countryCode: 'US',
      sameBilling: true,
    },
  });

  const sameBilling = watch('sameBilling');

  const onSubmit = async (values: CheckoutFormValues) => {
    if (!user) {
      pushToast({ title: 'Please sign in to complete checkout', variant: 'info' });
      navigate({ to: '/login' });
      return;
    }
    try {
      const shippingAddress = {
        fullName: values.fullName,
        phone: values.phone,
        line1: values.line1,
        line2: values.line2 || '',
        city: values.city,
        state: values.state,
        postalCode: values.postalCode,
        countryCode: values.countryCode.toUpperCase(),
      };
      const billingAddress = values.sameBilling
        ? shippingAddress
        : { ...shippingAddress, line1: values.billingLine1 || values.line1 };

      const order = await apiClient.orders.$post({
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          items:
            (serverCart?.items || []).length === 0 && guestItems.length > 0
              ? guestItems.map((g) => ({ variantId: g.variantId, quantity: g.quantity }))
              : undefined,
          shippingAddress,
          billingAddress,
          shippingMethodId: values.shippingMethodId || undefined,
          couponCode: values.couponCode || serverCart?.couponCode || undefined,
          notes: values.notes || undefined,
          idempotencyKey,
        },
      });

      // Initialize payment intent on the backend gateway abstraction
      await axiosInstance.post('/payments/intent', { orderId: order.id, provider: 'stripe' });
      clearGuestCart();
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      pushToast({ title: `Order ${order.orderNumber} created`, variant: 'success' });
      navigate({ to: '/account' });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Checkout failed';
      pushToast({ title: message, variant: 'error' });
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight mb-8">Secure Checkout</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold">Shipping Address</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full Name" {...register('fullName')} error={errors.fullName?.message} />
            <Input label="Phone" {...register('phone')} error={errors.phone?.message} />
          </div>
          <Input label="Address Line 1" {...register('line1')} error={errors.line1?.message} />
          <Input label="Address Line 2 (Optional)" {...register('line2')} />
          <div className="grid gap-4 sm:grid-cols-4">
            <Input label="City" {...register('city')} error={errors.city?.message} />
            <Input label="State" {...register('state')} error={errors.state?.message} />
            <Input
              label="Postal Code"
              {...register('postalCode')}
              error={errors.postalCode?.message}
            />
            <Input
              label="Country (ISO)"
              {...register('countryCode')}
              error={errors.countryCode?.message}
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('sameBilling')} />
            Billing address is the same as shipping address
          </label>
          {!sameBilling && (
            <Input
              label="Billing Street Address"
              {...register('billingLine1')}
              error={errors.billingLine1?.message}
            />
          )}

          <Select label="Delivery Method" {...register('shippingMethodId')}>
            <option value="">Default Ground Shipping</option>
            {(shippingMethods || []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.carrier}) — ${Number(m.rate).toFixed(2)} ({m.estimatedDaysMin}-
                {m.estimatedDaysMax} days)
              </option>
            ))}
          </Select>

          <Input label="Coupon Code (Optional)" {...register('couponCode')} />
          <Input label="Order Notes (Optional)" {...register('notes')} />
        </div>

        <aside className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 h-fit dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold">Order Confirmation</h2>
          <p className="text-xs text-slate-500">
            Idempotency Key: <code className="text-[11px]">{idempotencyKey}</code>
          </p>
          <div className="space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>${(serverCart?.subtotal || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Estimated Total</span>
              <span className="font-bold">${(serverCart?.grandTotal || 0).toFixed(2)}</span>
            </div>
          </div>
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Place Order & Pay
          </Button>
        </aside>
      </form>
    </div>
  );
}
