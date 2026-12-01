import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Eye, GripVertical, Plus, Rocket, Save, Trash2 } from 'lucide-react';
import { apiClient, axiosInstance } from '@/api/client';
import type {
  Category,
  StorefrontConfigPayload,
  StorefrontPageRecord,
  StorefrontSection,
  StorefrontSectionType,
} from '@/api/types';
import { useToastStore } from '@/stores/toast.store';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  ErrorState,
  Input,
  Modal,
  Select,
  Skeleton,
  Textarea,
} from '@/ui-kit';

type TabKey = 'sections' | 'branding' | 'header' | 'footer' | 'pages';

export function AdminStorefrontPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('sections');
  const [draft, setDraft] = useState<StorefrontConfigPayload | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  // Section modal state
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<StorefrontSection | null>(null);
  const [sectionForm, setSectionForm] = useState<{
    type: StorefrontSectionType;
    title: string;
    subtitle: string;
    isVisible: boolean;
    settings: Record<string, unknown>;
  }>({
    type: 'hero',
    title: '',
    subtitle: '',
    isVisible: true,
    settings: {},
  });

  // Page modal state
  const [pageModalOpen, setPageModalOpen] = useState(false);
  const [editingPage, setEditingPage] = useState<StorefrontPageRecord | null>(null);
  const [pageForm, setPageForm] = useState({
    slug: '',
    title: '',
    content: '',
    pageType: 'standard' as 'standard' | 'contact',
    metaTitle: '',
    metaDescription: '',
    isPublished: true,
    showInFooter: true,
  });

  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();

  const {
    data: serverDraft,
    isLoading,
    isError,
    refetch,
  } = useQuery<StorefrontConfigPayload>({
    queryKey: ['admin', 'storefront', 'draft'],
    queryFn: () => axiosInstance.get('/storefront/admin/draft').then((r) => r.data),
  });

  const { data: pages, isLoading: loadingPages } = useQuery<StorefrontPageRecord[]>({
    queryKey: ['admin', 'storefront', 'pages'],
    queryFn: () => axiosInstance.get('/storefront/admin/pages').then((r) => r.data),
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiClient.categories.$get({ query: { limit: 100 } }),
  });

  useEffect(() => {
    if (serverDraft) {
      setDraft(serverDraft);
    }
  }, [serverDraft]);

  const saveDraftMutation = useMutation({
    mutationFn: () =>
      axiosInstance.put('/storefront/admin/draft', {
        branding: draft!.branding,
        theme: draft!.theme,
        header: draft!.header,
        footer: draft!.footer,
      }),
    onSuccess: (res) => {
      setDraft(res.data);
      queryClient.invalidateQueries({ queryKey: ['admin', 'storefront'] });
      pushToast({ title: 'Draft saved', variant: 'success' });
    },
    onError: () => pushToast({ title: 'Failed to save draft', variant: 'error' }),
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (draft) {
        await axiosInstance.put('/storefront/admin/draft', {
          branding: draft.branding,
          theme: draft.theme,
          header: draft.header,
          footer: draft.footer,
        });
      }
      return axiosInstance.post('/storefront/admin/publish');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'storefront'] });
      queryClient.invalidateQueries({ queryKey: ['storefront'] });
      setPublishConfirmOpen(false);
      pushToast({ title: 'Storefront published live', variant: 'success' });
    },
    onError: () => pushToast({ title: 'Publish failed', variant: 'error' }),
  });

  const reorderMutation = useMutation({
    mutationFn: (sectionIds: string[]) =>
      axiosInstance.patch('/storefront/admin/sections/reorder', { sectionIds }),
    onSuccess: (res) => {
      setDraft(res.data);
      queryClient.invalidateQueries({ queryKey: ['admin', 'storefront'] });
      pushToast({ title: 'Section order updated', variant: 'success' });
    },
  });

  const toggleSectionVisibility = useMutation({
    mutationFn: ({ id, isVisible }: { id: string; isVisible: boolean }) =>
      axiosInstance.patch(`/storefront/admin/sections/${id}`, { isVisible }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'storefront'] });
    },
  });

  const saveSectionMutation = useMutation({
    mutationFn: () => {
      if (editingSection) {
        return axiosInstance.patch(`/storefront/admin/sections/${editingSection.id}`, sectionForm);
      }
      return axiosInstance.post('/storefront/admin/sections', sectionForm);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'storefront'] });
      setSectionModalOpen(false);
      pushToast({
        title: editingSection ? 'Section updated' : 'Section added',
        variant: 'success',
      });
    },
  });

  const deleteSectionMutation = useMutation({
    mutationFn: (id: string) => axiosInstance.delete(`/storefront/admin/sections/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'storefront'] });
      pushToast({ title: 'Section removed', variant: 'success' });
    },
  });

  const savePageMutation = useMutation({
    mutationFn: () => {
      if (editingPage) {
        return axiosInstance.patch(`/storefront/admin/pages/${editingPage.id}`, pageForm);
      }
      return axiosInstance.post('/storefront/admin/pages', pageForm);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'storefront', 'pages'] });
      queryClient.invalidateQueries({ queryKey: ['storefront'] });
      setPageModalOpen(false);
      pushToast({ title: 'Page saved', variant: 'success' });
    },
    onError: () => pushToast({ title: 'Failed to save page', variant: 'error' }),
  });

  const deletePageMutation = useMutation({
    mutationFn: (id: string) => axiosInstance.delete(`/storefront/admin/pages/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'storefront', 'pages'] });
      queryClient.invalidateQueries({ queryKey: ['storefront'] });
    },
  });

  const uploadStorefrontImage = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await axiosInstance.post('/uploads/storefront', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    pushToast({ title: 'Image uploaded', variant: 'success' });
    return res.data.url as string;
  };

  if (isLoading || !draft) return <Skeleton className="h-96 w-full" />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;

  const orderedSections = [...(draft.sections || [])].sort((a, b) => a.sortOrder - b.sortOrder);

  const handleDropOnSection = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const ids = orderedSections.map((s) => s.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const reordered = [...ids];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setDraggedId(null);
    reorderMutation.mutate(reordered);
  };

  const moveSectionByOffset = (id: string, delta: -1 | 1) => {
    const ids = orderedSections.map((s) => s.id);
    const idx = ids.indexOf(id);
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= ids.length) return;
    const reordered = [...ids];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(nextIdx, 0, moved);
    reorderMutation.mutate(reordered);
  };

  const openAddSection = () => {
    setEditingSection(null);
    setSectionForm({
      type: 'product_display',
      title: 'Featured Hardware',
      subtitle: '',
      isVisible: true,
      settings: { source: 'featured', maxItems: 4, columns: 4, showPrice: true, showRating: true },
    });
    setSectionModalOpen(true);
  };

  const openEditSection = (sec: StorefrontSection) => {
    setEditingSection(sec);
    setSectionForm({
      type: sec.type,
      title: sec.title,
      subtitle: sec.subtitle || '',
      isVisible: sec.isVisible,
      settings: { ...(sec.settings || {}) },
    });
    setSectionModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">Storefront Management</h1>
            <Badge tone="info">Published v{draft.publishedVersion ?? 1}</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Customize homepage sections, branding, dark/light palettes, header, footer, and static
            pages without code changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreviewModalOpen(true)}>
            <Eye className="h-4 w-4" /> Preview Draft
          </Button>
          <Button
            variant="outline"
            size="sm"
            loading={saveDraftMutation.isPending}
            onClick={() => saveDraftMutation.mutate()}
          >
            <Save className="h-4 w-4" /> Save Draft
          </Button>
          <Button
            size="sm"
            loading={publishMutation.isPending}
            onClick={() => setPublishConfirmOpen(true)}
          >
            <Rocket className="h-4 w-4" /> Publish Live
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            ['sections', 'Homepage Sections'],
            ['branding', 'Branding, Colors & Typography'],
            ['header', 'Header & Navigation'],
            ['footer', 'Footer'],
            ['pages', 'Static Content Pages'],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={activeTab === key ? 'primary' : 'outline'}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {/* TAB 1: Homepage Sections (Drag & Drop Tabular Builder) */}
      {activeTab === 'sections' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Drag rows by the handle to reorder sections on the storefront homepage.
            </p>
            <Button size="sm" onClick={openAddSection}>
              <Plus className="h-4 w-4" /> Add Section
            </Button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <tr>
                  <th className="w-12 px-4 py-3">Order</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Heading</th>
                  <th className="px-4 py-3">Visibility</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {orderedSections.map((sec, idx) => (
                  <tr
                    key={sec.id}
                    draggable
                    onDragStart={() => setDraggedId(sec.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnSection(sec.id)}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      draggedId === sec.id ? 'opacity-50' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <GripVertical className="h-4 w-4 cursor-grab text-slate-400" />
                        <button
                          type="button"
                          aria-label={`Move ${sec.title} up`}
                          disabled={idx === 0}
                          onClick={() => moveSectionByOffset(sec.id, -1)}
                          className="p-0.5 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${sec.title} down`}
                          disabled={idx === orderedSections.length - 1}
                          onClick={() => moveSectionByOffset(sec.id, 1)}
                          className="p-0.5 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="info">{sec.type}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{sec.title}</p>
                      {sec.subtitle && (
                        <p className="text-xs text-slate-500 line-clamp-1">{sec.subtitle}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.isVisible}
                          onChange={(e) =>
                            toggleSectionVisibility.mutate({
                              id: sec.id,
                              isVisible: e.target.checked,
                            })
                          }
                        />
                        {sec.isVisible ? 'Visible' : 'Hidden'}
                      </label>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEditSection(sec)}>
                          Configure
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => deleteSectionMutation.mutate(sec.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Branding, Colors & Typography */}
      {activeTab === 'branding' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-sm border-collapse">
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="py-3 pr-4 font-medium w-52">Site Name & Tagline</td>
                <td className="py-3 grid sm:grid-cols-2 gap-3">
                  <Input
                    label="Site Name"
                    value={draft.branding.siteName}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        branding: { ...draft.branding, siteName: e.target.value },
                      })
                    }
                  />
                  <Input
                    label="Tagline"
                    value={draft.branding.tagline}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        branding: { ...draft.branding, tagline: e.target.value },
                      })
                    }
                  />
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium">Logos & Favicon</td>
                <td className="py-3 grid sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Input
                      label="Light Logo URL"
                      value={draft.branding.logoUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          branding: { ...draft.branding, logoUrl: e.target.value || null },
                        })
                      }
                    />
                    <input
                      type="file"
                      accept="image/*"
                      className="text-xs"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const url = await uploadStorefrontImage(f);
                          setDraft({ ...draft, branding: { ...draft.branding, logoUrl: url } });
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Input
                      label="Dark Logo URL"
                      value={draft.branding.darkLogoUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          branding: { ...draft.branding, darkLogoUrl: e.target.value || null },
                        })
                      }
                    />
                    <input
                      type="file"
                      accept="image/*"
                      className="text-xs"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const url = await uploadStorefrontImage(f);
                          setDraft({ ...draft, branding: { ...draft.branding, darkLogoUrl: url } });
                        }
                      }}
                    />
                  </div>
                  <Input
                    label="Favicon URL"
                    value={draft.branding.faviconUrl || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        branding: { ...draft.branding, faviconUrl: e.target.value || null },
                      })
                    }
                  />
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium">Theme & Typography</td>
                <td className="py-3 grid sm:grid-cols-3 gap-3 items-end">
                  <Select
                    label="Default Theme Mode"
                    value={draft.theme.defaultMode}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        theme: {
                          ...draft.theme,
                          defaultMode: e.target.value as 'light' | 'dark' | 'system',
                        },
                      })
                    }
                  >
                    <option value="system">System Preference</option>
                    <option value="light">Light Mode</option>
                    <option value="dark">Dark Mode</option>
                  </Select>
                  <Select
                    label="Heading Font"
                    value={draft.theme.fontFamilyHeading}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        theme: { ...draft.theme, fontFamilyHeading: e.target.value },
                      })
                    }
                  >
                    <option value="Inter, system-ui, sans-serif">Inter (Modern Sans)</option>
                    <option value="Georgia, serif">Georgia (Editorial Serif)</option>
                    <option value="'JetBrains Mono', monospace">JetBrains Mono (Technical)</option>
                  </Select>
                  <label className="flex items-center gap-2 pb-2">
                    <input
                      type="checkbox"
                      checked={draft.theme.allowThemeToggle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          theme: { ...draft.theme, allowThemeToggle: e.target.checked },
                        })
                      }
                    />
                    Show Theme Switcher on Storefront
                  </label>
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium">Light Mode Palette</td>
                <td className="py-3 grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(
                    [
                      'primary',
                      'accent',
                      'background',
                      'surface',
                      'textPrimary',
                      'textSecondary',
                    ] as const
                  ).map((key) => (
                    <div key={key}>
                      <label className="text-xs capitalize block mb-1">{key}</label>
                      <input
                        type="color"
                        value={draft.theme.lightPalette[key]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            theme: {
                              ...draft.theme,
                              lightPalette: { ...draft.theme.lightPalette, [key]: e.target.value },
                            },
                          })
                        }
                        className="h-9 w-full rounded border cursor-pointer"
                      />
                    </div>
                  ))}
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium">Dark Mode Palette</td>
                <td className="py-3 grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(
                    [
                      'primary',
                      'accent',
                      'background',
                      'surface',
                      'textPrimary',
                      'textSecondary',
                    ] as const
                  ).map((key) => (
                    <div key={key}>
                      <label className="text-xs capitalize block mb-1">{key}</label>
                      <input
                        type="color"
                        value={draft.theme.darkPalette[key]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            theme: {
                              ...draft.theme,
                              darkPalette: { ...draft.theme.darkPalette, [key]: e.target.value },
                            },
                          })
                        }
                        className="h-9 w-full rounded border cursor-pointer"
                      />
                    </div>
                  ))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Header & Navigation */}
      {activeTab === 'header' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-sm border-collapse">
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="py-3 pr-4 font-medium w-48">Announcement Bar</td>
                  <td className="py-3 space-y-2">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={draft.header.announcementEnabled}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            header: { ...draft.header, announcementEnabled: e.target.checked },
                          })
                        }
                      />
                      Enable Announcement Banner
                    </label>
                    <Input
                      value={draft.header.announcementText}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          header: { ...draft.header, announcementText: e.target.value },
                        })
                      }
                    />
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium">Header Controls</td>
                  <td className="py-3 flex gap-6">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={draft.header.showSearch}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            header: { ...draft.header, showSearch: e.target.checked },
                          })
                        }
                      />
                      Show Search Input
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={draft.header.showAccount}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            header: { ...draft.header, showAccount: e.target.checked },
                          })
                        }
                      />
                      Show Account Menu
                    </label>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Navigation Menu Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Navigation Menu Links</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setDraft({
                    ...draft,
                    header: {
                      ...draft.header,
                      navigationLinks: [
                        ...draft.header.navigationLinks,
                        {
                          id: `nav-${Date.now()}`,
                          label: 'New Link',
                          url: '/products',
                          openInNewTab: false,
                          isVisible: true,
                          sortOrder: draft.header.navigationLinks.length,
                        },
                      ],
                    },
                  })
                }
              >
                <Plus className="h-4 w-4" /> Add Menu Link
              </Button>
            </div>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b text-left text-xs text-slate-500">
                  <th className="py-2">Label</th>
                  <th className="py-2">Target URL</th>
                  <th className="py-2">Visible</th>
                  <th className="py-2">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {draft.header.navigationLinks.map((lnk, idx) => (
                  <tr key={lnk.id}>
                    <td className="py-2 pr-2">
                      <Input
                        value={lnk.label}
                        onChange={(e) => {
                          const next = [...draft.header.navigationLinks];
                          next[idx] = { ...lnk, label: e.target.value };
                          setDraft({
                            ...draft,
                            header: { ...draft.header, navigationLinks: next },
                          });
                        }}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        value={lnk.url}
                        onChange={(e) => {
                          const next = [...draft.header.navigationLinks];
                          next[idx] = { ...lnk, url: e.target.value };
                          setDraft({
                            ...draft,
                            header: { ...draft.header, navigationLinks: next },
                          });
                        }}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="checkbox"
                        checked={lnk.isVisible}
                        onChange={(e) => {
                          const next = [...draft.header.navigationLinks];
                          next[idx] = { ...lnk, isVisible: e.target.checked };
                          setDraft({
                            ...draft,
                            header: { ...draft.header, navigationLinks: next },
                          });
                        }}
                      />
                    </td>
                    <td className="py-2">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            header: {
                              ...draft.header,
                              navigationLinks: draft.header.navigationLinks.filter(
                                (x) => x.id !== lnk.id,
                              ),
                            },
                          })
                        }
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Footer */}
      {activeTab === 'footer' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-6">
          <table className="w-full text-sm border-collapse">
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="py-3 pr-4 font-medium w-48">About Copy</td>
                <td className="py-3">
                  <Textarea
                    value={draft.footer.aboutText}
                    onChange={(e) =>
                      setDraft({ ...draft, footer: { ...draft.footer, aboutText: e.target.value } })
                    }
                  />
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium">Copyright Text</td>
                <td className="py-3">
                  <Input
                    value={draft.footer.copyrightText}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        footer: { ...draft.footer, copyrightText: e.target.value },
                      })
                    }
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: Static Content Pages */}
      {activeTab === 'pages' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setEditingPage(null);
                setPageForm({
                  slug: '',
                  title: '',
                  content: '',
                  pageType: 'standard',
                  metaTitle: '',
                  metaDescription: '',
                  isPublished: true,
                  showInFooter: true,
                });
                setPageModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New Static Page
            </Button>
          </div>
          <DataTable<StorefrontPageRecord>
            data={pages || []}
            loading={loadingPages}
            columns={[
              {
                key: 'title',
                header: 'Title',
                render: (p) => <span className="font-medium">{p.title}</span>,
              },
              { key: 'slug', header: 'Slug', render: (p) => <code>/pages/{p.slug}</code> },
              { key: 'type', header: 'Type', render: (p) => <Badge>{p.pageType}</Badge> },
              {
                key: 'published',
                header: 'Status',
                render: (p) => (
                  <Badge tone={p.isPublished ? 'success' : 'warning'}>
                    {p.isPublished ? 'Published' : 'Draft'}
                  </Badge>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (p) => (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingPage(p);
                        setPageForm({
                          slug: p.slug,
                          title: p.title,
                          content: p.content,
                          pageType: p.pageType,
                          metaTitle: p.metaTitle || '',
                          metaDescription: p.metaDescription || '',
                          isPublished: p.isPublished,
                          showInFooter: p.showInFooter,
                        });
                        setPageModalOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => deletePageMutation.mutate(p.id)}
                    >
                      Delete
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* Section Editor Modal */}
      <Modal
        open={sectionModalOpen}
        onClose={() => setSectionModalOpen(false)}
        title={editingSection ? `Configure ${editingSection.type} Section` : 'Add Homepage Section'}
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSectionMutation.mutate();
          }}
          className="space-y-4"
        >
          <table className="w-full text-sm border-collapse">
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="py-2.5 pr-4 font-medium w-44">Section Type</td>
                <td className="py-2.5">
                  <Select
                    value={sectionForm.type}
                    onChange={(e) =>
                      setSectionForm({
                        ...sectionForm,
                        type: e.target.value as StorefrontSectionType,
                      })
                    }
                  >
                    <option value="hero">Hero Banner</option>
                    <option value="banner">Full-Width Banner</option>
                    <option value="promotional">Promotional Offer</option>
                    <option value="categories">Categories Grid</option>
                    <option value="product_display">Product Display</option>
                  </Select>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Heading</td>
                <td className="py-2.5">
                  <Input
                    required
                    value={sectionForm.title}
                    onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
                  />
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Subtitle / Copy</td>
                <td className="py-2.5">
                  <Textarea
                    value={sectionForm.subtitle}
                    onChange={(e) => setSectionForm({ ...sectionForm, subtitle: e.target.value })}
                  />
                </td>
              </tr>
              {(sectionForm.type === 'hero' ||
                sectionForm.type === 'banner' ||
                sectionForm.type === 'promotional') && (
                <>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">Image URL / Upload</td>
                    <td className="py-2.5 space-y-2">
                      <Input
                        value={(sectionForm.settings.imageUrl as string) || ''}
                        onChange={(e) =>
                          setSectionForm({
                            ...sectionForm,
                            settings: { ...sectionForm.settings, imageUrl: e.target.value },
                          })
                        }
                      />
                      <input
                        type="file"
                        accept="image/*"
                        className="text-xs"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            const url = await uploadStorefrontImage(f);
                            setSectionForm({
                              ...sectionForm,
                              settings: { ...sectionForm.settings, imageUrl: url },
                            });
                          }
                        }}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">Primary CTA</td>
                    <td className="py-2.5 grid grid-cols-2 gap-2">
                      <Input
                        placeholder="Button Label"
                        value={
                          ((sectionForm.settings.primaryCtaLabel ||
                            sectionForm.settings.ctaLabel) as string) || ''
                        }
                        onChange={(e) =>
                          setSectionForm({
                            ...sectionForm,
                            settings: {
                              ...sectionForm.settings,
                              primaryCtaLabel: e.target.value,
                              ctaLabel: e.target.value,
                            },
                          })
                        }
                      />
                      <Input
                        placeholder="Button URL (e.g. /products)"
                        value={
                          ((sectionForm.settings.primaryCtaUrl ||
                            sectionForm.settings.ctaUrl) as string) || ''
                        }
                        onChange={(e) =>
                          setSectionForm({
                            ...sectionForm,
                            settings: {
                              ...sectionForm.settings,
                              primaryCtaUrl: e.target.value,
                              ctaUrl: e.target.value,
                            },
                          })
                        }
                      />
                    </td>
                  </tr>
                </>
              )}
              {sectionForm.type === 'product_display' && (
                <>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">Product Source</td>
                    <td className="py-2.5 grid grid-cols-2 gap-2">
                      <Select
                        value={(sectionForm.settings.source as string) || 'featured'}
                        onChange={(e) =>
                          setSectionForm({
                            ...sectionForm,
                            settings: { ...sectionForm.settings, source: e.target.value },
                          })
                        }
                      >
                        <option value="featured">Featured Products</option>
                        <option value="trending">Trending Products</option>
                        <option value="best_sellers">Best Sellers</option>
                        <option value="new_arrivals">New Arrivals</option>
                        <option value="category">Specific Category</option>
                      </Select>
                      <Select
                        value={(sectionForm.settings.categoryId as string) || ''}
                        onChange={(e) =>
                          setSectionForm({
                            ...sectionForm,
                            settings: { ...sectionForm.settings, categoryId: e.target.value },
                          })
                        }
                      >
                        <option value="">Any Category</option>
                        {(categories?.items || []).map((c: Category) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">Layout</td>
                    <td className="py-2.5 grid grid-cols-2 gap-2">
                      <Input
                        label="Max Items"
                        type="number"
                        value={String(sectionForm.settings.maxItems || 4)}
                        onChange={(e) =>
                          setSectionForm({
                            ...sectionForm,
                            settings: { ...sectionForm.settings, maxItems: Number(e.target.value) },
                          })
                        }
                      />
                      <Select
                        label="Columns"
                        value={String(sectionForm.settings.columns || 4)}
                        onChange={(e) =>
                          setSectionForm({
                            ...sectionForm,
                            settings: { ...sectionForm.settings, columns: Number(e.target.value) },
                          })
                        }
                      >
                        <option value="2">2 Columns</option>
                        <option value="3">3 Columns</option>
                        <option value="4">4 Columns</option>
                      </Select>
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setSectionModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveSectionMutation.isPending}>
              Save Section
            </Button>
          </div>
        </form>
      </Modal>

      {/* Static Page Modal */}
      <Modal
        open={pageModalOpen}
        onClose={() => setPageModalOpen(false)}
        title={editingPage ? `Edit Page: ${editingPage.title}` : 'Create Static Page'}
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            savePageMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Title"
              required
              value={pageForm.title}
              onChange={(e) => setPageForm({ ...pageForm, title: e.target.value })}
            />
            <Input
              label="Slug (lowercase, hyphens)"
              required
              value={pageForm.slug}
              onChange={(e) => setPageForm({ ...pageForm, slug: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3 items-center">
            <Select
              label="Page Type"
              value={pageForm.pageType}
              onChange={(e) =>
                setPageForm({ ...pageForm, pageType: e.target.value as 'standard' | 'contact' })
              }
            >
              <option value="standard">Standard Content</option>
              <option value="contact">Contact + Support Form</option>
            </Select>
            <label className="flex items-center gap-2 text-sm pt-5">
              <input
                type="checkbox"
                checked={pageForm.isPublished}
                onChange={(e) => setPageForm({ ...pageForm, isPublished: e.target.checked })}
              />
              Published
            </label>
            <label className="flex items-center gap-2 text-sm pt-5">
              <input
                type="checkbox"
                checked={pageForm.showInFooter}
                onChange={(e) => setPageForm({ ...pageForm, showInFooter: e.target.checked })}
              />
              Show in Footer
            </label>
          </div>
          <Textarea
            label="Page Content"
            required
            value={pageForm.content}
            onChange={(e) => setPageForm({ ...pageForm, content: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="SEO Meta Title"
              value={pageForm.metaTitle}
              onChange={(e) => setPageForm({ ...pageForm, metaTitle: e.target.value })}
            />
            <Input
              label="SEO Meta Description"
              value={pageForm.metaDescription}
              onChange={(e) => setPageForm({ ...pageForm, metaDescription: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setPageModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savePageMutation.isPending}>
              Save Page
            </Button>
          </div>
        </form>
      </Modal>

      {/* Live Preview Modal */}
      <Modal
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title="Storefront Draft Preview"
        maxWidth="max-w-5xl"
      >
        <div className="space-y-3">
          <div className="flex justify-between items-center text-xs text-slate-500">
            <span>Rendering draft configuration in isolated storefront view.</span>
            <a
              href="/?preview=true"
              target="_blank"
              rel="noreferrer"
              className="text-sky-600 underline font-medium"
            >
              Open Fullscreen Preview ↗
            </a>
          </div>
          <iframe
            title="Storefront Draft Preview"
            src="/?preview=true"
            className="h-[65vh] w-full rounded-xl border border-slate-200 dark:border-slate-700"
          />
        </div>
      </Modal>

      {/* Publish Confirmation */}
      <ConfirmDialog
        open={publishConfirmOpen}
        title="Publish Storefront Changes"
        description="This will publish your draft branding, theme, header, footer, and section layout live to all storefront visitors."
        confirmLabel="Publish Live"
        loading={publishMutation.isPending}
        onCancel={() => setPublishConfirmOpen(false)}
        onConfirm={() => publishMutation.mutate()}
      />
    </div>
  );
}
