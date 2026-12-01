import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { apiClient, axiosInstance } from '@/api/client';
import type { Address, Order } from '@/api/types';
import { isAdminUser, useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { Badge, Button, Input } from '@/ui-kit';

const loginSchema = yup.object({
  email: yup.string().email('Enter a valid email').required('Email is required'),
  password: yup.string().min(6, 'Minimum 6 characters').required('Password is required'),
});

export function LoginPage() {
  const setSession = useAuthStore((s) => s.setSession);
  const pushToast = useToastStore((s) => s.push);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: yupResolver(loginSchema) });

  const onSubmit = async (values: { email: string; password: string }) => {
    try {
      const res = await apiClient.auth.login.$post({ body: values });
      setSession({ accessToken: res.accessToken, refreshToken: res.refreshToken, user: res.user });
      pushToast({ title: `Welcome back, ${res.user.firstName}`, variant: 'success' });
      navigate({ to: isAdminUser(res.user) ? '/admin' : '/' });
    } catch {
      pushToast({ title: 'Invalid email or password', variant: 'error' });
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-bold">Sign in</h1>
        <p className="mt-1 text-sm text-slate-500">
          Access your orders, wishlist, and saved addresses.
        </p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
          <Input
            label="Password"
            type="password"
            {...register('password')}
            error={errors.password?.message}
          />
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Sign in
          </Button>
        </form>
        <div className="mt-4 flex justify-between text-xs text-slate-500">
          <Link to="/forgot-password" className="hover:underline">
            Forgot password?
          </Link>
          <Link to="/register" className="text-sky-600 hover:underline">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}

const registerSchema = yup.object({
  firstName: yup.string().required('First name is required'),
  lastName: yup.string().required('Last name is required'),
  email: yup.string().email('Enter a valid email').required('Email is required'),
  password: yup
    .string()
    .min(8, 'Password must be at least 8 characters')
    .required('Password is required'),
});

export function RegisterPage() {
  const setSession = useAuthStore((s) => s.setSession);
  const pushToast = useToastStore((s) => s.push);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: yupResolver(registerSchema) });

  const onSubmit = async (values: yup.InferType<typeof registerSchema>) => {
    try {
      const res = await apiClient.auth.register.$post({ body: values });
      setSession({ accessToken: res.accessToken, refreshToken: res.refreshToken, user: res.user });
      pushToast({ title: 'Account created', variant: 'success' });
      navigate({ to: '/' });
    } catch {
      pushToast({ title: 'Registration failed — email may already exist', variant: 'error' });
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-bold">Create Account</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="First Name"
              {...register('firstName')}
              error={errors.firstName?.message}
            />
            <Input label="Last Name" {...register('lastName')} error={errors.lastName?.message} />
          </div>
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
          <Input
            label="Password"
            type="password"
            {...register('password')}
            error={errors.password?.message}
          />
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Create Account
          </Button>
        </form>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await axiosInstance.post('/auth/forgot-password', { email });
    setSent(true);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-bold">Reset Password</h1>
        {sent ? (
          <p className="mt-4 text-sm text-emerald-600">
            If an account exists for {email}, reset instructions have been sent.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full">
              Send Reset Link
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export function AccountPage() {
  const searchParams = useSearch({ strict: false }) as { tab?: string };
  const initialTab =
    searchParams?.tab === 'notifications' ||
    searchParams?.tab === 'addresses' ||
    searchParams?.tab === 'wishlist' ||
    searchParams?.tab === 'profile'
      ? searchParams.tab
      : 'orders';
  const { user, setUser } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'orders' | 'addresses' | 'wishlist' | 'notifications' | 'profile'>(
    initialTab,
  );
  useEffect(() => {
    if (
      searchParams?.tab === 'notifications' ||
      searchParams?.tab === 'addresses' ||
      searchParams?.tab === 'wishlist' ||
      searchParams?.tab === 'profile' ||
      searchParams?.tab === 'orders'
    ) {
      setTab(searchParams.tab);
    }
  }, [searchParams?.tab]);
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [addrForm, setAddrForm] = useState({
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    countryCode: 'US',
  });

  const { data: ordersData } = useQuery({
    queryKey: ['orders', 'my'],
    queryFn: () => apiClient.orders.my.$get({ query: { limit: 20 } }),
    enabled: Boolean(user),
  });

  const { data: addresses } = useQuery<Address[]>({
    queryKey: ['addresses'],
    queryFn: () => axiosInstance.get('/users/me/addresses').then((r) => r.data),
    enabled: Boolean(user),
  });

  const { data: wishlist } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => axiosInstance.get('/wishlist').then((r) => r.data),
    enabled: Boolean(user),
  });

  const { data: notificationsData } = useQuery<{
    items?: Array<{
      id: string;
      title: string;
      message: string;
      isRead: boolean;
      createdAt: string;
    }>;
  }>({
    queryKey: ['notifications'],
    queryFn: () =>
      axiosInstance.get('/notifications', { params: { limit: 30 } }).then((r) => r.data),
    enabled: Boolean(user),
  });

  const markNotifRead = useMutation({
    mutationFn: (id: string) => axiosInstance.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllNotifRead = useMutation({
    mutationFn: () => axiosInstance.patch('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const addAddressMutation = useMutation({
    mutationFn: () => axiosInstance.post('/users/me/addresses', addrForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setAddrForm({
        fullName: '',
        phone: '',
        line1: '',
        city: '',
        state: '',
        postalCode: '',
        countryCode: 'US',
      });
      pushToast({ title: 'Address saved', variant: 'success' });
    },
  });

  const returnMutation = useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) =>
      axiosInstance.post(`/orders/${orderId}/return`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders', 'my'] });
      pushToast({ title: 'Return requested', variant: 'success' });
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: () => axiosInstance.patch('/users/me', { firstName, lastName }).then((r) => r.data),
    onSuccess: (updated) => {
      if (user) setUser({ ...user, firstName: updated.firstName, lastName: updated.lastName });
      pushToast({ title: 'Profile updated', variant: 'success' });
    },
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="mb-4">Please sign in to view your account.</p>
        <Link to="/login">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My Account</h1>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['orders', 'addresses', 'wishlist', 'notifications', 'profile'] as const).map((t) => (
            <Button
              key={t}
              size="sm"
              variant={tab === t ? 'primary' : 'outline'}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {(ordersData?.items || []).map((order: Order) => (
            <div
              key={order.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{order.orderNumber}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(order.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="info">{order.status}</Badge>
                  <Badge tone={order.paymentStatus === 'paid' ? 'success' : 'warning'}>
                    {order.paymentStatus}
                  </Badge>
                  <span className="font-bold">${order.grandTotal}</span>
                </div>
              </div>
              {order.shipments && order.shipments.length > 0 && (
                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950">
                  Carrier: {order.shipments[0].carrier} · Tracking:{' '}
                  {order.shipments[0].trackingNumber || 'Pending'} ({order.shipments[0].status})
                </div>
              )}
              {order.status === 'delivered' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() =>
                    returnMutation.mutate({
                      orderId: order.id,
                      reason: 'Customer requested return',
                    })
                  }
                >
                  Request Return / Refund
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {(addresses || []).map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="font-semibold">
                  {a.fullName} ({a.phone})
                </p>
                <p>
                  {a.line1}, {a.city}, {a.state} {a.postalCode}, {a.countryCode}
                </p>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addAddressMutation.mutate();
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="font-semibold">Add Address</h3>
            <Input
              label="Full Name"
              required
              value={addrForm.fullName}
              onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
            />
            <Input
              label="Phone"
              required
              value={addrForm.phone}
              onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
            />
            <Input
              label="Street"
              required
              value={addrForm.line1}
              onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
            />
            <div className="grid grid-cols-3 gap-2">
              <Input
                label="City"
                required
                value={addrForm.city}
                onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
              />
              <Input
                label="State"
                required
                value={addrForm.state}
                onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
              />
              <Input
                label="Postal"
                required
                value={addrForm.postalCode}
                onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
              />
            </div>
            <Button type="submit" loading={addAddressMutation.isPending}>
              Save Address
            </Button>
          </form>
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(wishlist?.items || []).map(
            (wi: {
              id: string;
              product: { id: string; name: string; slug: string; basePrice: string };
            }) => (
              <div
                key={wi.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <Link
                  to="/products/$slug"
                  params={{ slug: wi.product.slug }}
                  className="font-semibold hover:underline"
                >
                  {wi.product.name}
                </Link>
                <p className="text-sm text-slate-500 mt-1">${wi.product.basePrice}</p>
              </div>
            ),
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Notifications</h2>
            {(notificationsData?.items || []).some((n) => !n.isRead) && (
              <Button size="sm" variant="outline" onClick={() => markAllNotifRead.mutate()}>
                Mark all read
              </Button>
            )}
          </div>
          {(notificationsData?.items || []).length === 0 ? (
            <p className="text-sm text-slate-500">You have no notifications yet.</p>
          ) : (
            <div className="space-y-2.5">
              {(notificationsData?.items || []).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.isRead) markNotifRead.mutate(n.id);
                  }}
                  className={`w-full rounded-xl border p-4 text-left transition cursor-pointer ${
                    n.isRead
                      ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      : 'border-[#632ce5]/40 bg-[#f8f5ff] dark:border-[#7c4dff]/40 dark:bg-[#1e1836]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm">{n.title}</p>
                    {!n.isRead && <Badge tone="info">Unread</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{n.message}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateProfileMutation.mutate();
          }}
          className="max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <Input
            label="First Name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <Input label="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          <Button type="submit" loading={updateProfileMutation.isPending}>
            Save Profile
          </Button>
        </form>
      )}
    </div>
  );
}
