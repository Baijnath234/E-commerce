import React, { useEffect, useState } from 'react';
import { useParams } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import type { StorefrontPageRecord } from '@/api/types';
import { useToastStore } from '@/stores/toast.store';
import { Button, ErrorState, Input, Skeleton, Textarea } from '@/ui-kit';

export function DynamicContentPage({ forcedSlug }: { forcedSlug?: string }) {
  const params = useParams({ strict: false }) as { slug?: string };
  const slug = forcedSlug || params.slug || 'contact';

  const pushToast = useToastStore((s) => s.push);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const {
    data: page,
    isLoading,
    isError,
    refetch,
  } = useQuery<StorefrontPageRecord>({
    queryKey: ['storefront', 'page', slug],
    queryFn: () => apiClient.storefront.pages._slug(slug).$get(),
  });

  useEffect(() => {
    if (page) {
      document.title = page.metaTitle || page.title;
    }
  }, [page]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (isError || !page) return <ErrorState message="Page not found" onRetry={() => refetch()} />;

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    pushToast({
      title: 'Support ticket submitted',
      description: 'We respond within 1 business day.',
      variant: 'success',
    });
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold" style={{ fontFamily: 'var(--sf-font-heading, inherit)' }}>
        {page.title}
      </h1>
      <div className="whitespace-pre-line text-sm leading-relaxed opacity-85">{page.content}</div>

      {page.pageType === 'contact' && (
        <form
          onSubmit={handleSupportSubmit}
          className="rounded-2xl border border-slate-200 p-6 space-y-4 dark:border-slate-800"
          style={{ backgroundColor: 'var(--sf-surface, #ffffff)' }}
        >
          <Input
            label="Your Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Textarea
            label="Message"
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <Button type="submit">Send Message</Button>
        </form>
      )}
    </div>
  );
}

export function ContactPage() {
  return <DynamicContentPage forcedSlug="contact" />;
}

export function PrivacyPage() {
  return <DynamicContentPage forcedSlug="privacy" />;
}

export function TermsPage() {
  return <DynamicContentPage forcedSlug="terms" />;
}
