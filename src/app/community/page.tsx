// src/app/community/page.tsx
'use client'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Building2,
  Globe,
  MessageSquare,
  Search,
  RefreshCw,
  BookMarked,
  Briefcase,
  Users,
  ShieldCheck,
  Flag,
  Trash2,
  LogIn,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateDisplay'
import { PostComposer } from '@/components/community/PostComposer'
import { CommunityPostCard, type PostItem } from '@/components/community/CommunityPostCard'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { COMMUNITY_CHANGED_EVENT, useUploadQueue } from '@/lib/context/UploadQueueContext'
import { DEPARTMENTS, departmentOf, GENERAL_COMMUNITY } from '@/lib/departments'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/utils/cn'
import type { UploadKind } from '@/lib/utils/communityUpload'

interface SuggestedPeer {
  id: string
  name: string
  fullName?: string
  college?: string
  avatar?: string
  avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  skills?: string[]
}

const PAGE_SIZE = 10

export default function StudentCommunityPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const { toast } = useToast()
  const { jobs, enqueue } = useUploadQueue()
  const isAr = lang === 'ar'

  const userDeptKey = departmentOf(user?.college || '')
  const userDeptInfo = DEPARTMENTS.find((d) => d.key === userDeptKey)
  const [community, setCommunity] = useState<string>(userDeptKey || GENERAL_COMMUNITY)

  const [posts, setPosts] = useState<PostItem[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [feedSearch, setFeedSearch] = useState('')

  const [likeBusyIds, setLikeBusyIds] = useState<Record<string, boolean>>({})
  const [editedCommentIds, setEditedCommentIds] = useState<Set<string>>(() => new Set())

  const [suggestedPeers, setSuggestedPeers] = useState<SuggestedPeer[]>([])

  // Modals: Detail, Confirm Delete, Report
  const [detailPost, setDetailPost] = useState<PostItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'post' | 'comment' | 'reply'
    id: string
  } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [reportPostId, setReportPostId] = useState<string | null>(null)
  const [reportReason, setReportReason] = useState('INAPPROPRIATE')
  const [reportDetails, setReportDetails] = useState('')
  const [reporting, setReporting] = useState(false)

  const initialLoadedRef = useRef(false)
  const pageRef = useRef(1)
  const handledDeepLinkRef = useRef<string | null>(null)

  useEffect(() => {
    pageRef.current = page
  }, [page])

  useEffect(() => {
    if (userDeptKey) setCommunity(userDeptKey)
  }, [userDeptKey])

  const loadFeed = useCallback(
    async (opts?: {
      targetCommunity?: string
      nextPage?: number
      append?: boolean
      silent?: boolean
      preserveLoaded?: boolean
    }) => {
      const targetComm = opts?.targetCommunity ?? community
      const preserveLoaded = Boolean(opts?.preserveLoaded)
      const targetPage = opts?.nextPage ?? 1
      const append = Boolean(opts?.append)
      if (!append && !opts?.silent && !initialLoadedRef.current) {
        setLoading(true)
      }
      if (append) setLoadingMore(true)
      if (opts?.silent) setRefreshing(true)
      setError('')

      try {
        let incoming: PostItem[] = []
        let more = false
        let finalPage = targetPage

        if (preserveLoaded && !append && pageRef.current > 1) {
          const pagesToFetch = pageRef.current
          const seen = new Set<string>()
          for (let pIdx = 1; pIdx <= pagesToFetch; pIdx += 1) {
            const res = await fetch(
              `/api/community?community=${encodeURIComponent(targetComm)}&paginated=1&page=${pIdx}&limit=${PAGE_SIZE}`,
              { credentials: 'include', cache: 'no-store' }
            )
            const data = await res.json().catch(() => ({}))
            if (!res.ok) {
              throw new Error(
                data.error || (isAr ? 'تعذر تحميل منشورات المجتمع.' : 'Failed to load community feed.')
              )
            }
            const chunk: PostItem[] = Array.isArray(data)
              ? data
              : Array.isArray(data.posts)
                ? data.posts
                : []
            for (const item of chunk) {
              if (!seen.has(item.id)) {
                seen.add(item.id)
                incoming.push(item)
              }
            }
            more = Boolean(data?.hasMore)
            if (!more && chunk.length < PAGE_SIZE) {
              finalPage = pIdx
              break
            }
            finalPage = pIdx
          }
        } else {
          const res = await fetch(
            `/api/community?community=${encodeURIComponent(targetComm)}&paginated=1&page=${targetPage}&limit=${PAGE_SIZE}`,
            { credentials: 'include', cache: 'no-store' }
          )
          const data = await res.json().catch(() => ({}))
          if (!res.ok) {
            throw new Error(data.error || (isAr ? 'تعذر تحميل منشورات المجتمع.' : 'Failed to load community feed.'))
          }

          incoming = Array.isArray(data) ? data : Array.isArray(data.posts) ? data.posts : []
          more = Boolean(data?.hasMore)
        }

        setPosts((prev) => {
          if (!append) return incoming
          const seen = new Set(prev.map((p) => p.id))
          const merged = [...prev]
          for (const item of incoming) {
            if (!seen.has(item.id)) {
              seen.add(item.id)
              merged.push(item)
            }
          }
          return merged
        })
        setPage(finalPage)
        setHasMore(more)

        // Keep open Post Detail modal synced with latest post state
        setDetailPost((curr) => {
          if (!curr) return null
          const updated = incoming.find((p) => p.id === curr.id)
          return updated ?? curr
        })
      } catch (err: unknown) {
        if (!append) {
          setError(err instanceof Error ? err.message : (isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.'))
        } else {
          toast(err instanceof Error ? err.message : (isAr ? 'تعذر تحميل المزيد' : 'Load more failed'), 'error')
        }
      } finally {
        initialLoadedRef.current = true
        setLoading(false)
        setLoadingMore(false)
        setRefreshing(false)
      }
    },
    [community, isAr, toast]
  )

  // Initial + community change load
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      initialLoadedRef.current = false
      void loadFeed({ targetCommunity: community, nextPage: 1, append: false })
    }
  }, [authLoading, isAuthenticated, community, loadFeed])

  // Real-time refresh when background upload completes
  useEffect(() => {
    const onChanged = () => {
      void loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
    }
    window.addEventListener(COMMUNITY_CHANGED_EVENT, onChanged)
    return () => window.removeEventListener(COMMUNITY_CHANGED_EVENT, onChanged)
  }, [community, loadFeed])

  // Support deep link ?post=<id> or #post-<id> without re-opening after user closes modal
  useEffect(() => {
    if (authLoading || !isAuthenticated || typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    let deepPostId = params.get('post') || params.get('postId')
    if (!deepPostId && window.location.hash.startsWith('#post-')) {
      deepPostId = window.location.hash.slice('#post-'.length)
    }
    if (!deepPostId || handledDeepLinkRef.current === deepPostId) return

    const existing = posts.find((p) => p.id === deepPostId)
    if (existing) {
      handledDeepLinkRef.current = deepPostId
      setDetailPost(existing)
      return
    }

    handledDeepLinkRef.current = deepPostId
    fetch(
      `/api/community?community=${encodeURIComponent(community)}&paginated=1&postId=${encodeURIComponent(deepPostId)}&limit=1`,
      { credentials: 'include', cache: 'no-store' }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const found = data?.posts?.[0]
        if (found) setDetailPost(found)
      })
      .catch(() => {})
  }, [authLoading, isAuthenticated, community, posts])

  // Load real peer suggestions when authenticated (empty array if none)
  useEffect(() => {
    if (!isAuthenticated) return
    fetch('/api/peers?limit=4', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.peers)) {
          setSuggestedPeers(data.peers.slice(0, 4))
        }
      })
      .catch(() => {})
  }, [isAuthenticated])

  const submitPostRequest = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(json.error || (isAr ? 'تعذر نشر المنشور.' : 'Failed to publish post.'))
    }
    return json
  }

  const handleCreatePost = async ({
    content,
    academicYear,
    pickedFile,
    pickedKind,
  }: {
    content: string
    academicYear?: number
    pickedFile: File | null
    pickedKind: UploadKind
  }) => {
    const basePayload: Record<string, unknown> = {
      community,
      content,
      ...(academicYear ? { academicYear } : {}),
    }

    if (pickedFile) {
      const jobId = enqueue({
        label: pickedFile.name,
        file: pickedFile,
        kind: pickedKind,
        submit: (uploadedUrl) =>
          submitPostRequest({
            ...basePayload,
            mediaType: pickedKind,
            mediaUrl: pickedKind === 'file' ? null : uploadedUrl,
            fileName: pickedKind === 'file' ? pickedFile.name : null,
            fileUrl: pickedKind === 'file' ? uploadedUrl : null,
          }),
      })
      toast(isAr ? 'بدأ رفع الملف وسيُعرض المنشور فور اكتمال النشر' : 'Uploading attachment before publishing...', 'info')
      return jobId
    }

    await submitPostRequest(basePayload)
    toast(isAr ? 'تم نشر منشورك بنجاح' : 'Post published', 'success')
    await loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
  }

  const handleToggleLike = async (post: PostItem) => {
    if (!user?.id || likeBusyIds[post.id]) return
    setLikeBusyIds((prev) => ({ ...prev, [post.id]: true }))

    const currentlyLiked =
      typeof post.likedByMe === 'boolean'
        ? post.likedByMe
        : Boolean(post.likeUserIds?.includes(user.id))
    const currentCount = post.likesCount ?? post.likeUserIds?.length ?? post.likes.length

    // Safe optimistic update with server reconciliation
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
              ...p,
              likedByMe: !currentlyLiked,
              likesCount: Math.max(0, currentCount + (currentlyLiked ? -1 : 1)),
            }
          : p
      )
    )

    try {
      const res = await fetch(`/api/community/posts/${post.id}/like`, {
        method: 'POST',
        credentials: 'include',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || (isAr ? 'تعذر تحديث الإعجاب' : 'Like failed'))
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? {
                ...p,
                likedByMe: Boolean(data.liked),
                likesCount: typeof data.count === 'number' ? data.count : p.likesCount,
              }
            : p
        )
      )
      setDetailPost((curr) =>
        curr && curr.id === post.id
          ? {
              ...curr,
              likedByMe: Boolean(data.liked),
              likesCount: typeof data.count === 'number' ? data.count : curr.likesCount,
            }
          : curr
      )
    } catch (err: unknown) {
      // Revert optimistic toggle
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, likedByMe: currentlyLiked, likesCount: currentCount }
            : p
        )
      )
      toast(err instanceof Error ? err.message : (isAr ? 'تعذر تحديث الإعجاب' : 'Failed'), 'error')
    } finally {
      setLikeBusyIds((prev) => ({ ...prev, [post.id]: false }))
    }
  }

  const handleSavePostEdit = async (postId: string, nextContent: string) => {
    const res = await fetch(`/api/community/${postId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ content: nextContent }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast(data.error || (isAr ? 'تعذر تعديل المنشور' : 'Failed to update post'), 'error')
      throw new Error(data.error || 'Edit failed')
    }
    toast(isAr ? 'تم حفظ تعديل المنشور' : 'Post updated', 'success')
    await loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      const endpoint =
        deleteTarget.kind === 'post'
          ? `/api/community/${deleteTarget.id}`
          : `/api/community/comments/${deleteTarget.id}`
      const res = await fetch(endpoint, { method: 'DELETE', credentials: 'include' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || (isAr ? 'تعذر الحذف' : 'Delete failed'))
      }
      if (deleteTarget.kind === 'post' && detailPost?.id === deleteTarget.id) {
        setDetailPost(null)
      }
      setDeleteTarget(null)
      toast(
        deleteTarget.kind === 'post'
          ? isAr ? 'تم حذف المنشور بنجاح' : 'Post deleted'
          : isAr ? 'تم الحذف بنجاح' : 'Deleted successfully',
        'success'
      )
      await loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : (isAr ? 'تعذر الحذف' : 'Delete failed'), 'error')
    } finally {
      setDeleting(false)
    }
  }

  const handleCopyLink = async (postId: string) => {
    const url =
      typeof window !== 'undefined' ? `${window.location.origin}/community?post=${postId}` : `/community?post=${postId}`
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url)
      }
      toast(isAr ? 'تم نسخ رابط المنشور' : 'Post link copied', 'success')
    } catch {
      toast(url, 'info')
    }
  }

  const handleShareToCommunity = async (postId: string) => {
    const targetPost =
      posts.find((p) => p.id === postId) || (detailPost?.id === postId ? detailPost : null)
    await submitPostRequest({
      community,
      sharedPostId: postId,
      content: '',
      ...(user?.userRole && user.userRole !== 'STUDENT'
        ? { academicYear: targetPost?.academicYear ?? 4 }
        : {}),
    })
    toast(isAr ? 'تمت مشاركة المنشور في المجتمع' : 'Post shared to community', 'success')
    await loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
  }

  const handleLoadConversations = async () => {
    const res = await fetch('/api/conversations', { credentials: 'include', cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    return Array.isArray(data.conversations) ? data.conversations : []
  }

  const handleSendPostToChat = async (conversationId: string, postId: string) => {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ conversationId, text: '', sharedPostId: postId }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast(data.error || (isAr ? 'تعذر إرسال المنشور في المحادثة' : 'Send failed'), 'error')
      return
    }
    toast(isAr ? 'تم إرسال المنشور داخل المحادثة' : 'Sent post in chat', 'success')
  }

  const handleAddComment = async (postId: string, text: string, parentId?: string) => {
    const res = await fetch(`/api/community/posts/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(parentId ? { text, parentId } : { text }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast(data.error || (isAr ? 'تعذر إضافة التعليق' : 'Comment failed'), 'error')
      throw new Error(data.error || 'Comment failed')
    }
    toast(parentId ? (isAr ? 'تمت إضافة ردك' : 'Reply added') : (isAr ? 'تمت إضافة تعليقك' : 'Comment added'), 'success')
    await loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
  }

  const handleSaveCommentEdit = async (commentId: string, nextText: string) => {
    const res = await fetch(`/api/community/comments/${commentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ text: nextText }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast(data.error || (isAr ? 'تعذر حفظ التعديل' : 'Save failed'), 'error')
      throw new Error(data.error || 'Edit failed')
    }
    setEditedCommentIds((prev) => {
      const next = new Set(prev)
      next.add(commentId)
      return next
    })
    toast(isAr ? 'تم تعديل التعليق' : 'Updated', 'success')
    await loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
  }

  const handleReactToComment = async (commentId: string, emoji: string) => {
    const res = await fetch(`/api/community/comments/${commentId}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ type: emoji }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      toast(data.error || (isAr ? 'تعذر تسجيل التفاعل' : 'Reaction failed'), 'error')
      return
    }
    await loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
  }

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reportPostId || reporting) return
    setReporting(true)
    try {
      const res = await fetch(`/api/community/posts/${reportPostId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reason: reportReason,
          details: reportDetails.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || (isAr ? 'تعذر إرسال البلاغ' : 'Report failed'))
      }
      toast(data.message || (isAr ? 'تم استلام البلاغ للمراجعة' : 'Report submitted'), 'success')
      setReportPostId(null)
      setReportDetails('')
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : (isAr ? 'تعذر إرسال البلاغ' : 'Report error'), 'error')
    } finally {
      setReporting(false)
    }
  }

  const filteredPosts = useMemo(() => {
    const q = feedSearch.trim().toLowerCase()
    if (!q) return posts
    return posts.filter((p) => {
      const hay = `${p.author} ${p.content} ${p.contentAr || ''} ${p.role || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [posts, feedSearch])

  if (!authLoading && !isAuthenticated) {
    return (
      <AppLayout>
        <div className="bg-sanad-bg min-h-[75vh] py-16">
          <div className="section-container max-w-xl mx-auto">
            <EmptyState
              icon={MessageSquare}
              title={isAr ? 'سجّل دخولك للانضمام إلى المجتمع الطلابي' : 'Sign In to Access the Student Community'}
              description={
                isAr
                  ? 'المجتمع الطلابي مساحة تعليمية مخصصة لطلبة سند وأعضاء هيئة التدريس لمشاركة الأسئلة والمشروعات والملخصات.'
                  : 'The Student Community is dedicated to verified Sanad students and instructors.'
              }
              action={
                <Link href="/auth/login?redirect=/community">
                  <Button variant="primary" size="lg">
                    <LogIn size={16} />
                    <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
                  </Button>
                </Link>
              }
            />
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-[85vh] py-6 sm:py-8">
        <div className="section-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Start / Left Navigation Sidebar (Desktop) */}
            <aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-24 min-w-0">
              <Card variant="elevated" padding="md" className="space-y-4">
                <div className="flex items-center gap-3 min-w-0 pb-3 border-b border-sanad-silver">
                  <Avatar
                    src={user?.avatar || user?.avatarUrl || ''}
                    avatarType={user?.avatarType}
                    name={user?.fullName || user?.name || 'Student'}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-sanad-navy truncate">
                      {user?.fullName || user?.name}
                    </p>
                    <p className="text-xs text-text-muted truncate">
                      {user?.college || (isAr ? 'منصة سند' : 'Sanad Platform')}
                    </p>
                  </div>
                </div>

                {/* Hub Switcher */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-text-muted uppercase tracking-wide px-1">
                    {isAr ? 'نطاق المجتمع' : 'Community Channels'}
                  </p>
                  <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {userDeptInfo && (
                      <button
                        type="button"
                        onClick={() => setCommunity(userDeptInfo.key)}
                        className={cn(
                          'w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold border transition-colors text-start',
                          community === userDeptInfo.key
                            ? 'bg-sanad-blue-soft border-sanad-navy/30 text-sanad-navy font-bold'
                            : 'bg-white border-sanad-silver text-text-body hover:bg-sanad-bg'
                        )}
                      >
                        <Building2 size={16} className="text-sanad-orange shrink-0" />
                        <span className="truncate">
                          {isAr ? `مجتمع ${userDeptInfo.labelAr}` : userDeptInfo.label}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setCommunity(GENERAL_COMMUNITY)}
                      className={cn(
                        'w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold border transition-colors text-start',
                        community === GENERAL_COMMUNITY
                          ? 'bg-sanad-navy border-sanad-navy text-white font-bold'
                          : 'bg-white border-sanad-silver text-text-body hover:bg-sanad-bg'
                      )}
                    >
                      <Globe size={16} className="shrink-0" />
                      <span className="truncate">
                        {isAr ? 'المجتمع الطلابي العام' : 'General Community'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Shortcuts */}
                <div className="hidden lg:block pt-2 border-t border-sanad-silver space-y-1">
                  <p className="text-[11px] font-bold text-text-muted px-1 mb-1">
                    {isAr ? 'روابط سريعة' : 'Shortcuts'}
                  </p>
                  <Link
                    href="/learning-list"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-sanad-navy hover:bg-sanad-bg transition-colors"
                  >
                    <BookMarked size={15} className="text-sanad-orange shrink-0" />
                    <span>{isAr ? 'قائمة التعلم' : 'Learning List'}</span>
                  </Link>
                  <Link
                    href="/practical"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-sanad-navy hover:bg-sanad-bg transition-colors"
                  >
                    <Briefcase size={15} className="text-sanad-blue shrink-0" />
                    <span>{isAr ? 'المشاريع العملية' : 'Practical Projects'}</span>
                  </Link>
                  <Link
                    href="/peers"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-sanad-navy hover:bg-sanad-bg transition-colors"
                  >
                    <Users size={15} className="text-sanad-success shrink-0" />
                    <span>{isAr ? 'التعاون الطلابي' : 'Peer Collaboration'}</span>
                  </Link>
                </div>
              </Card>

              <Card variant="softBlue" padding="sm" className="hidden lg:block space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-sanad-navy">
                  <ShieldCheck size={15} className="text-sanad-success" />
                  <span>{isAr ? 'ميثاق المجتمع الأكاديمي' : 'Community Guidelines'}</span>
                </div>
                <p className="text-[11px] text-text-body leading-relaxed">
                  {isAr
                    ? 'احرص على الاحترام المتبادل، مشاركة الأسئلة الواضحة، وحفظ حقوق أصحاب المحتوى. يمكنك الإبلاغ عن أي منشور غير مناسب.'
                    : 'Keep discussions constructive, clear, and respectful. Use the report option if content violates community standards.'}
                </p>
              </Card>
            </aside>

            {/* Center Main Feed */}
            <main className="lg:col-span-6 space-y-5 min-w-0">
              {/* Feed Header & Filter Bar */}
              <Card variant="elevated" padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Badge variant="orange" size="sm">
                    {community === GENERAL_COMMUNITY
                      ? isAr ? 'عام للجميع' : 'General'
                      : userDeptInfo?.labelAr || community}
                  </Badge>
                  <h1 className="font-kufi text-base sm:text-lg font-bold text-sanad-navy truncate">
                    {isAr ? 'المجتمع الطلابي' : 'Student Community'}
                  </h1>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative flex-1 sm:w-52">
                    <Search
                      size={15}
                      className="absolute top-1/2 -translate-y-1/2 start-3 text-text-muted pointer-events-none"
                    />
                    <input
                      type="text"
                      value={feedSearch}
                      onChange={(e) => setFeedSearch(e.target.value)}
                      placeholder={isAr ? 'بحث في المنشورات...' : 'Search feed...'}
                      className="w-full ps-8 pe-3 py-1.5 rounded-xl border border-sanad-silver bg-sanad-bg text-xs focus:bg-white focus:border-sanad-navy focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void loadFeed({ targetCommunity: community, preserveLoaded: true, append: false, silent: true })
                    }
                    disabled={refreshing}
                    aria-label={isAr ? 'تحديث المنشورات' : 'Refresh feed'}
                    className="p-2 rounded-xl border border-sanad-silver bg-white text-sanad-navy hover:bg-sanad-bg transition-colors"
                  >
                    <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
                  </button>
                </div>
              </Card>

              {/* Post Composer */}
              <PostComposer
                user={user}
                community={community}
                isAr={isAr}
                activeJobs={jobs}
                onSubmitPost={handleCreatePost}
              />

              {/* Feed Posts */}
              {loading ? (
                <LoadingState label={isAr ? 'جارٍ تحميل أحدث المنشورات...' : 'Loading community posts...'} />
              ) : error ? (
                <ErrorState
                  description={error}
                  onRetry={() => loadFeed({ targetCommunity: community, nextPage: 1, append: false })}
                />
              ) : filteredPosts.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title={
                    feedSearch
                      ? isAr ? 'لا توجد منشورات مطابقة للبحث' : 'No Matching Posts'
                      : isAr ? 'لا توجد منشورات بعد في هذه الساحة' : 'No Posts Yet'
                  }
                  description={
                    isAr
                      ? 'ابدأ أول نقاش أو سؤال تعليمي مع زملائك الآن.'
                      : 'Start the first academic discussion or study summary with your peers.'
                  }
                />
              ) : (
                <div className="space-y-4">
                  {filteredPosts.map((post) => (
                    <CommunityPostCard
                      key={post.id}
                      post={post}
                      currentUserId={user?.id}
                      isAr={isAr}
                      likeBusy={Boolean(likeBusyIds[post.id])}
                      editedCommentIds={editedCommentIds}
                      onToggleLike={handleToggleLike}
                      onSavePostEdit={handleSavePostEdit}
                      onRequestDeletePost={(id) => setDeleteTarget({ kind: 'post', id })}
                      onRequestReportPost={(id) => setReportPostId(id)}
                      onCopyLink={handleCopyLink}
                      onOpenDetail={(p) => setDetailPost(p)}
                      onShareToCommunity={handleShareToCommunity}
                      onLoadConversations={handleLoadConversations}
                      onSendPostToChat={handleSendPostToChat}
                      onAddComment={handleAddComment}
                      onSaveCommentEdit={handleSaveCommentEdit}
                      onRequestDeleteComment={(id, isReply) =>
                        setDeleteTarget({ kind: isReply ? 'reply' : 'comment', id })
                      }
                      onReactToComment={handleReactToComment}
                    />
                  ))}

                  {hasMore && !feedSearch && (
                    <div className="flex justify-center pt-2">
                      <Button
                        variant="ghost"
                        size="md"
                        isLoading={loadingMore}
                        onClick={() =>
                          void loadFeed({
                            targetCommunity: community,
                            nextPage: page + 1,
                            append: true,
                          })
                        }
                      >
                        {isAr ? 'تحميل المزيد من المنشورات' : 'Load More Posts'}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </main>

            {/* End / Right Discovery Sidebar (Desktop) */}
            <aside className="hidden lg:block lg:col-span-3 space-y-4 lg:sticky lg:top-24 min-w-0">
              {suggestedPeers.length > 0 && (
                <Card variant="elevated" padding="md" className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-sanad-silver">
                    <h2 className="font-kufi text-sm font-bold text-sanad-navy">
                      {isAr ? 'زملاء في منصة سند' : 'Peers on Sanad'}
                    </h2>
                    <Link href="/peers" className="text-xs font-semibold text-sanad-blue hover:underline">
                      {isAr ? 'عرض الكل' : 'See All'}
                    </Link>
                  </div>
                  <div className="space-y-2.5">
                    {suggestedPeers.map((peer) => (
                      <Link
                        key={peer.id}
                        href={`/peers/${peer.id}`}
                        className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-sanad-bg transition-colors min-w-0"
                      >
                        <Avatar
                          src={peer.avatar || ''}
                          avatarType={peer.avatarType}
                          name={peer.fullName || peer.name}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-sanad-navy truncate">
                            {peer.fullName || peer.name}
                          </p>
                          <p className="text-[11px] text-text-muted truncate">
                            {peer.skills?.slice(0, 2).join(' • ') || peer.college || ''}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </Card>
              )}

              <Card variant="softBeige" padding="md" className="space-y-2.5">
                <div className="flex items-center gap-2 text-sanad-navy font-bold text-sm">
                  <BookMarked size={16} className="text-sanad-orange" />
                  <span>{isAr ? 'طور مهاراتك من قائمة التعلم' : 'Build Skills via Learning List'}</span>
                </div>
                <p className="text-xs text-text-body leading-relaxed">
                  {isAr
                    ? 'اكتشف مصادر تعلم منظمة ومرتبطة بمقرراتك قبل بدء تنفيذ المشروعات العملية.'
                    : 'Explore structured course resources before diving into practical projects.'}
                </p>
                <Link href="/learning-list" className="inline-block pt-1">
                  <Button size="sm" variant="primary">
                    {isAr ? 'فتح قائمة التعلم' : 'Open Learning List'}
                  </Button>
                </Link>
              </Card>
            </aside>
          </div>
        </div>
      </div>

      {/* Post Detail Modal */}
      <Modal
        open={Boolean(detailPost)}
        onClose={() => setDetailPost(null)}
        title={detailPost ? `${detailPost.author}` : ''}
        subtitle={detailPost ? (isAr ? detailPost.timeAgoAr || detailPost.timeAgo : detailPost.timeAgo) : ''}
        maxWidth="2xl"
      >
        {detailPost && (
          <CommunityPostCard
            post={detailPost}
            currentUserId={user?.id}
            isAr={isAr}
            isDetailMode
            likeBusy={Boolean(likeBusyIds[detailPost.id])}
            editedCommentIds={editedCommentIds}
            onToggleLike={handleToggleLike}
            onSavePostEdit={handleSavePostEdit}
            onRequestDeletePost={(id) => setDeleteTarget({ kind: 'post', id })}
            onRequestReportPost={(id) => setReportPostId(id)}
            onCopyLink={handleCopyLink}
            onShareToCommunity={handleShareToCommunity}
            onLoadConversations={handleLoadConversations}
            onSendPostToChat={handleSendPostToChat}
            onAddComment={handleAddComment}
            onSaveCommentEdit={handleSaveCommentEdit}
            onRequestDeleteComment={(id, isReply) =>
              setDeleteTarget({ kind: isReply ? 'reply' : 'comment', id })
            }
            onReactToComment={handleReactToComment}
          />
        )}
      </Modal>

      {/* Accessible Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={
          deleteTarget?.kind === 'post'
            ? isAr ? 'تأكيد حذف المنشور' : 'Confirm Delete Post'
            : deleteTarget?.kind === 'reply'
              ? isAr ? 'تأكيد حذف الرد' : 'Confirm Delete Reply'
              : isAr ? 'تأكيد حذف التعليق' : 'Confirm Delete Comment'
        }
        icon={<Trash2 size={18} className="text-sanad-error" />}
        maxWidth="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="danger" size="sm" isLoading={deleting} onClick={handleConfirmDelete}>
              {isAr ? 'نعم، احذف' : 'Delete'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-body leading-relaxed">
          {isAr
            ? 'هل أنت متأكد من الحذف؟ لا يمكن التراجع عن هذا الإجراء بعد التأكيد.'
            : 'Are you sure you want to permanently delete this item? This action cannot be undone.'}
        </p>
      </Modal>

      {/* Report Post Modal */}
      <Modal
        open={Boolean(reportPostId)}
        onClose={() => !reporting && setReportPostId(null)}
        title={isAr ? 'الإبلاغ عن منشور' : 'Report Post'}
        subtitle={
          isAr ? 'يُرسل البلاغ لفريق الإشراف لمراجعته وحماية جودة المجتمع.' : 'Reports are reviewed by moderation staff.'
        }
        icon={<Flag size={18} className="text-sanad-orange" />}
        maxWidth="md"
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <div className="space-y-1.5">
            <label className="label-text block">{isAr ? 'سبب البلاغ' : 'Reason'}</label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-xl border border-sanad-silver bg-white px-3.5 py-2.5 text-sm focus:border-sanad-navy focus:outline-none"
            >
              <option value="INAPPROPRIATE">{isAr ? 'محتوى غير مناسب أكاديمياً' : 'Inappropriate content'}</option>
              <option value="SPAM">{isAr ? 'محتوى دعائي أو مكرر (Spam)' : 'Spam or repetitive'}</option>
              <option value="HARASSMENT">{isAr ? 'إساءة أو مضايقة' : 'Harassment'}</option>
              <option value="OFF_TOPIC">{isAr ? 'خارج نطاق المجتمع التعليمي' : 'Off topic'}</option>
              <option value="OTHER">{isAr ? 'سبب آخر' : 'Other'}</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="label-text block">{isAr ? 'تفاصيل إضافية (اختياري)' : 'Details (Optional)'}</label>
            <textarea
              rows={3}
              maxLength={500}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder={isAr ? 'أضف ملاحظة تساعد المشرفين على مراجعة البلاغ...' : 'Optional notes for moderators...'}
              className="w-full rounded-xl border border-sanad-silver p-3 text-sm focus:border-sanad-navy focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setReportPostId(null)} disabled={reporting}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={reporting}>
              {isAr ? 'إرسال البلاغ' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  )
}
