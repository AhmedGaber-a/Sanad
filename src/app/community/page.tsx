'use client'
import React, { useEffect, useRef, useState } from 'react'
import {
  MessageSquare,
  Image as ImageIcon,
  Video as VideoIcon,
  FileText,
  Heart,
  Share2,
  Trash2,
  Pencil,
  Send,
  Globe,
  Building2,
  X,
  ExternalLink,
  AlertCircle,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, EmptyState, ErrorState } from '@/components/ui/StateDisplay'
import { ProtectedVideo } from '@/components/community/ProtectedVideo'
import { CommunityVisual } from '@/components/visuals/CommunityVisual'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { COMMUNITY_CHANGED_EVENT, useUploadQueue } from '@/lib/context/UploadQueueContext'
import { checkUploadSize, communityFileSrc, type UploadKind } from '@/lib/utils/communityUpload'
import { DEPARTMENTS, departmentOf, GENERAL_COMMUNITY } from '@/lib/departments'
import { cn } from '@/lib/utils/cn'

interface CommentItem {
  id: string
  authorId: string
  author: string
  authorAvatar?: string
  authorAvatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  text: string
  textAr?: string | null
  timeAgoAr?: string
  timeAgo?: string
  reactions?: Array<{ type: string; userId: string; userName: string }>
}

interface PostItem {
  id: string
  authorId: string
  academicYear?: number | null
  author: string
  authorAvatar?: string
  authorAvatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  role?: string
  content: string
  contentAr?: string | null
  mediaType?: 'image' | 'video' | 'file' | null
  mediaUrl?: string | null
  fileName?: string | null
  fileUrl?: string | null
  sharedPost?: PostItem | null
  likes: string[]
  comments: CommentItem[]
  timeAgo?: string
  timeAgoAr?: string
}

const COMMENT_REACTIONS = ['👍', '❤️', '🔥', '👏']

export default function StudentCommunityPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const { enqueue } = useUploadQueue()

  const userDeptKey = departmentOf(user?.college || '')
  const userDeptInfo = DEPARTMENTS.find((d) => d.key === userDeptKey)
  const [community, setCommunity] = useState<string>(userDeptKey || GENERAL_COMMUNITY)

  const [posts, setPosts] = useState<PostItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Composer state
  const [content, setContent] = useState('')
  const [pickedFile, setPickedFile] = useState<File | null>(null)
  const [pickedKind, setPickedKind] = useState<UploadKind>('image')
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState('')

  // Comment state per post
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({})
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({})
  const [commentBusy, setCommentBusy] = useState<string>('')

  useEffect(() => {
    if (userDeptKey) setCommunity(userDeptKey)
  }, [userDeptKey])

  // Only the first load shows the full-page loader. Later refreshes (after posting,
  // commenting, liking, uploads finishing) update the feed in place without blanking the page.
  const feedLoadedRef = useRef(false)

  const loadPosts = async (comm = community) => {
    if (!feedLoadedRef.current) setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/community?community=${encodeURIComponent(comm)}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        setError(d.error || (isAr ? 'تعذر تحميل منشورات المجتمع.' : 'Failed to load feed.'))
        return
      }
      const data = await res.json()
      setPosts(Array.isArray(data) ? data : data?.posts || [])
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      feedLoadedRef.current = true
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      loadPosts(community)
    }
  }, [authLoading, user, community])

  useEffect(() => {
    const onChanged = () => loadPosts(community)
    window.addEventListener(COMMUNITY_CHANGED_EVENT, onChanged)
    return () => window.removeEventListener(COMMUNITY_CHANGED_EVENT, onChanged)
  }, [community])

  const handleFileSelect = (file: File, kind: UploadKind) => {
    const sizeErr = checkUploadSize(file, kind)
    if (sizeErr) {
      setPostError(sizeErr)
      return
    }
    setPostError('')
    setPickedFile(file)
    setPickedKind(kind)
  }

  const submitPostRequest = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(json.error || (isAr ? 'تعذر نشر المنشور.' : 'Failed to post.'))
    }
    return json
  }

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault()
    setPostError('')
    if (!content.trim() && !pickedFile) {
      setPostError(isAr ? 'اكتب نص المنشور أو أرفق ملفًا.' : 'Add text or attach media.')
      return
    }

    const basePayload = {
      community,
      content: content.trim(),
    }

    if (pickedFile) {
      const fileToSend = pickedFile
      const kindToSend = pickedKind
      setPickedFile(null)
      setContent('')
      enqueue({
        label: fileToSend.name,
        file: fileToSend,
        kind: kindToSend,
        submit: (uploadedUrl) =>
          submitPostRequest({
            ...basePayload,
            mediaType: kindToSend,
            mediaUrl: kindToSend === 'file' ? null : uploadedUrl,
            fileName: kindToSend === 'file' ? fileToSend.name : null,
            fileUrl: kindToSend === 'file' ? uploadedUrl : null,
          }),
      })
      return
    }

    setPosting(true)
    try {
      await submitPostRequest(basePayload)
      setContent('')
      await loadPosts(community)
    } catch (err) {
      setPostError(err instanceof Error ? err.message : isAr ? 'تعذر النشر.' : 'Post failed.')
    } finally {
      setPosting(false)
    }
  }

  const toggleLike = async (postId: string) => {
    await fetch(`/api/community/posts/${postId}/like`, {
      method: 'POST',
      credentials: 'include',
    })
    await loadPosts(community)
  }

  // Share picker: the user chooses between sharing to the community or sending in a chat.
  const [sharePickerId, setSharePickerId] = useState<string | null>(null)
  const [shareMode, setShareMode] = useState<'choose' | 'chat'>('choose')
  const [chatConvs, setChatConvs] = useState<Array<{ id: string; name: string; role?: string }>>([])
  const [chatLoading, setChatLoading] = useState(false)
  const [shareNotice, setShareNotice] = useState('')

  const openSharePicker = (postId: string) => {
    setShareNotice('')
    setShareMode('choose')
    setSharePickerId((prev) => (prev === postId ? null : postId))
  }

  const sharePostToCommunity = async (post: PostItem) => {
    try {
      await submitPostRequest({ community, sharedPostId: post.id, content: '' })
      setSharePickerId(null)
      await loadPosts(community)
    } catch (err) {
      setShareNotice(err instanceof Error ? err.message : isAr ? 'تعذر المشاركة.' : 'Share failed.')
    }
  }

  const openChatShare = async () => {
    setShareMode('chat')
    setShareNotice('')
    setChatLoading(true)
    try {
      const res = await fetch('/api/conversations', { credentials: 'include', cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      setChatConvs(Array.isArray(data.conversations) ? data.conversations : [])
    } catch {
      setChatConvs([])
    } finally {
      setChatLoading(false)
    }
  }

  const sendPostToChat = async (conversationId: string, post: PostItem) => {
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ conversationId, text: '', sharedPostId: post.id }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json.error || (isAr ? 'تعذر إرسال المنشور.' : 'Failed to send the post.'))
      }
      setShareNotice(isAr ? 'تم إرسال المنشور في المحادثة.' : 'Post sent in the chat.')
    } catch (err) {
      setShareNotice(err instanceof Error ? err.message : isAr ? 'تعذر الإرسال.' : 'Send failed.')
    }
  }

  // Comment editing (author only)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [commentEditDraft, setCommentEditDraft] = useState('')

  const saveCommentEdit = async (commentId: string) => {
    const text = commentEditDraft.trim()
    if (!text) return
    try {
      const res = await fetch(`/api/community/comments/${commentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ text }),
      })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error(json.error || (isAr ? 'تعذر حفظ التعديل.' : 'Failed to save.'))
      }
      setEditingCommentId(null)
      await loadPosts(community)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed')
    }
  }

  const [editingPostId, setEditingPostId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const startEditPost = (post: PostItem) => {
    setEditingPostId(post.id)
    setEditDraft(post.content || '')
  }

  const saveEditPost = async (postId: string) => {
    const text = editDraft.trim()
    if (!text) return
    setSavingEdit(true)
    try {
      const res = await fetch(`/api/community/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ content: text }),
      })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error(json.error || (isAr ? 'تعذر حفظ التعديل.' : 'Failed to save.'))
      }
      setEditingPostId(null)
      await loadPosts(community)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSavingEdit(false)
    }
  }

  const deletePost = async (postId: string) => {
    const confirmed = window.confirm(
      isAr
        ? 'هل أنت متأكد من حذف هذا المنشور؟ لا يمكن التراجع عن هذا الإجراء.'
        : 'Delete this post? This action cannot be undone.'
    )
    if (!confirmed) return
    await fetch(`/api/community/${postId}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    await loadPosts(community)
  }

  const addComment = async (postId: string) => {
    const text = (commentInputs[postId] || '').trim()
    if (!text) return
    setCommentBusy(postId)
    try {
      const res = await fetch(`/api/community/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ text }),
      })
      if (res.ok) {
        setCommentInputs((prev) => ({ ...prev, [postId]: '' }))
        setOpenComments((prev) => ({ ...prev, [postId]: true }))
        await loadPosts(community)
      }
    } finally {
      setCommentBusy('')
    }
  }

  const reactToComment = async (commentId: string, type: string) => {
    await fetch(`/api/community/comments/${commentId}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ type }),
    })
    await loadPosts(community)
  }

  const deleteComment = async (commentId: string) => {
    await fetch(`/api/community/comments/${commentId}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    await loadPosts(community)
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
          {/* Calm Editorial Header */}
          <Card variant="outlined" padding="lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <Badge variant="orange" className="mb-2.5">
                  <MessageSquare size={13} />
                  <span>{isAr ? 'تبادل المعرفة والخبرات' : 'Student Community'}</span>
                </Badge>
                <h1 className="font-kufi text-2xl sm:text-3xl font-extrabold text-sanad-navy">
                  {isAr ? 'المجتمع الطلابي' : 'Sanad Student Community'}
                </h1>
                <p className="text-xs sm:text-sm text-text-body mt-1">
                  {isAr
                    ? 'شارك ملخصاتك، استفساراتك العملية، وتجاربك مع زملائك في التخصص والمجتمع العام.'
                    : 'Share study summaries, project learnings, and helpful resources with peers.'}
                </p>
              </div>
              <div className="hidden sm:block shrink-0">
                <CommunityVisual tone="blue" size="sm" />
              </div>
            </div>
          </Card>

          {/* Community Switcher */}
          <div className="flex flex-wrap gap-2">
            {userDeptInfo && (
              <button
                type="button"
                onClick={() => setCommunity(userDeptInfo.key)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition-all border',
                  community === userDeptInfo.key
                    ? 'bg-sanad-blue text-white border-sanad-blue shadow-sm'
                    : 'bg-white text-sanad-navy border-sanad-silver hover:border-sanad-blue/50'
                )}
              >
                <Building2 size={15} />
                <span>{isAr ? `مجتمع ${userDeptInfo.labelAr}` : userDeptInfo.label}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCommunity(GENERAL_COMMUNITY)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition-all border',
                community === GENERAL_COMMUNITY
                  ? 'bg-sanad-navy text-white border-sanad-navy shadow-sm'
                  : 'bg-white text-sanad-navy border-sanad-silver hover:border-sanad-blue/50'
              )}
            >
              <Globe size={15} />
              <span>{isAr ? 'المجتمع الطلابي العام' : 'General Community'}</span>
            </button>
          </div>

          {/* Post Composer */}
          <Card padding="lg">
            <form onSubmit={handleCreatePost} className="space-y-4">
              <Textarea
                placeholder={
                  isAr
                    ? 'شارك سؤالًا تقنيًا، ملخصًا لمقرر، أو فكرة مشروع مع زملائك...'
                    : 'Share a helpful summary, question, or learning resource...'
                }
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />

              {pickedFile && (
                <div className="rounded-xl bg-sanad-bg border border-sanad-silver px-3.5 py-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-sanad-navy truncate">{pickedFile.name}</span>
                  <button
                    type="button"
                    onClick={() => setPickedFile(null)}
                    className="text-text-muted hover:text-rose-600"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              {postError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle size={14} />
                  <span>{postError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sanad-silver/60">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-bg hover:bg-sanad-blue-soft px-3 py-2 text-xs font-semibold text-sanad-navy cursor-pointer transition-colors">
                    <ImageIcon size={15} className="text-sanad-blue" />
                    <span>{isAr ? 'صورة' : 'Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0], 'image')}
                    />
                  </label>

                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-bg hover:bg-sanad-blue-soft px-3 py-2 text-xs font-semibold text-sanad-navy cursor-pointer transition-colors">
                    <VideoIcon size={15} className="text-sanad-blue" />
                    <span>{isAr ? 'فيديو' : 'Video'}</span>
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0], 'video')}
                    />
                  </label>

                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-bg hover:bg-sanad-blue-soft px-3 py-2 text-xs font-semibold text-sanad-navy cursor-pointer transition-colors">
                    <FileText size={15} className="text-sanad-blue" />
                    <span>{isAr ? 'ملف' : 'File'}</span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.pptx,.zip"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0], 'file')}
                    />
                  </label>
                </div>

                <Button type="submit" variant="primary" size="sm" isLoading={posting}>
                  <Send size={14} />
                  <span>{isAr ? 'نشر المشاركة' : 'Publish'}</span>
                </Button>
              </div>
            </form>
          </Card>

          {/* Feed */}
          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل المشاركات...' : 'Loading community posts...'} />
          ) : error ? (
            <ErrorState description={error} onRetry={() => loadPosts(community)} />
          ) : posts.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title={isAr ? 'لا توجد منشورات في هذا المجتمع بعد' : 'No Posts Yet'}
              description={
                isAr
                  ? 'كن أول من يشارك فكرة أو ملخصًا مفيدًا مع زملائك!'
                  : 'Be the first to start a helpful discussion.'
              }
            />
          ) : (
            <div className="space-y-5">
              {posts.map((post) => {
                const isMine = user?.id === post.authorId
                const likedByMe = post.likes.includes(user?.name || '')
                const mediaSrc = communityFileSrc(post.mediaUrl)
                const fileSrc = communityFileSrc(post.fileUrl)
                const showComments = openComments[post.id] ?? post.comments.length <= 2
                const sharedMediaSrc = communityFileSrc(post.sharedPost?.mediaUrl)
                const sharedFileSrc = communityFileSrc(post.sharedPost?.fileUrl)

                return (
                  <Card key={post.id} padding="lg" className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={post.authorAvatar || undefined}
                          name={post.author}
                          avatarType={post.authorAvatarType || undefined}
                          size="md"
                        />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-kufi text-sm sm:text-base font-bold text-sanad-navy">
                              {post.author}
                            </span>
                            {post.academicYear && (
                              <Badge variant="silver">
                                {isAr ? `الفرقة ${post.academicYear}` : `Year ${post.academicYear}`}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-text-muted mt-0.5">
                            {post.role} • {isAr ? post.timeAgoAr || post.timeAgo : post.timeAgo}
                          </p>
                        </div>
                      </div>

                      {isMine && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditPost(post)}
                            aria-label={isAr ? 'تعديل المنشور' : 'Edit post'}
                            className="p-2 text-text-muted hover:text-sanad-blue rounded-xl"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePost(post.id)}
                            aria-label="حذف المنشور"
                            className="p-2 text-text-muted hover:text-rose-600 rounded-xl"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </div>

                    {editingPostId === post.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          rows={4}
                          className="w-full rounded-2xl border border-sanad-silver p-3 text-sm text-sanad-navy focus:outline-none focus:ring-2 focus:ring-sanad-blue/30"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingPostId(null)}
                            className="rounded-xl px-3 py-1.5 text-xs font-bold text-sanad-navy bg-sanad-bg"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            disabled={savingEdit || !editDraft.trim()}
                            onClick={() => saveEditPost(post.id)}
                            className="rounded-xl px-3 py-1.5 text-xs font-bold text-white bg-sanad-blue disabled:opacity-50"
                          >
                            {savingEdit ? (isAr ? 'جارٍ الحفظ...' : 'Saving...') : isAr ? 'حفظ' : 'Save'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      (post.contentAr || post.content) && (
                        <p className="text-sm sm:text-base text-sanad-navy leading-[1.85] whitespace-pre-wrap">
                          {isAr ? post.contentAr || post.content : post.content}
                        </p>
                      )
                    )}

                    {mediaSrc && post.mediaType === 'image' && (
                      <div className="rounded-2xl overflow-hidden border border-sanad-silver bg-sanad-bg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={mediaSrc}
                          alt={post.author}
                          className="w-full max-h-[420px] object-contain mx-auto"
                        />
                      </div>
                    )}

                    {mediaSrc && post.mediaType === 'video' && (
                      <ProtectedVideo src={mediaSrc} className="w-full rounded-2xl max-h-[420px]" />
                    )}

                    {fileSrc && (
                      <a
                        href={fileSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between rounded-2xl bg-sanad-bg border border-sanad-silver px-4 py-3 text-xs font-bold text-sanad-navy hover:border-sanad-blue"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <FileText size={16} className="text-sanad-blue shrink-0" />
                          <span className="truncate">{post.fileName || (isAr ? 'ملف مرفق' : 'Attachment')}</span>
                        </span>
                        <ExternalLink size={14} className="text-sanad-blue shrink-0" />
                      </a>
                    )}

                    {post.sharedPost && (
                      <div className="rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-4 text-xs space-y-2.5">
                        <p className="font-bold text-sanad-navy">{post.sharedPost.author}</p>
                        {post.sharedPost.content && (
                          <p className="text-text-body leading-relaxed whitespace-pre-wrap">
                            {isAr ? post.sharedPost.contentAr || post.sharedPost.content : post.sharedPost.content}
                          </p>
                        )}
                        {sharedMediaSrc && post.sharedPost.mediaType === 'image' && (
                          <div className="rounded-xl overflow-hidden bg-white border border-sanad-silver/60">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={sharedMediaSrc}
                              alt={post.sharedPost.author}
                              className="w-full max-h-[320px] object-contain mx-auto"
                            />
                          </div>
                        )}
                        {sharedMediaSrc && post.sharedPost.mediaType === 'video' && (
                          <ProtectedVideo src={sharedMediaSrc} className="w-full rounded-xl max-h-[320px]" />
                        )}
                        {sharedFileSrc && post.sharedPost.mediaType === 'file' && (
                          <a
                            href={sharedFileSrc}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between rounded-xl bg-white border border-sanad-silver/60 px-3 py-2 font-bold text-sanad-navy hover:border-sanad-blue"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <FileText size={14} className="text-sanad-blue shrink-0" />
                              <span className="truncate">{post.sharedPost.fileName || (isAr ? 'ملف مرفق' : 'Attachment')}</span>
                            </span>
                            <ExternalLink size={13} className="text-sanad-blue shrink-0" />
                          </a>
                        )}
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-sanad-silver/60 text-xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleLike(post.id)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-bold transition-colors',
                            likedByMe
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
                          )}
                        >
                          <Heart size={14} className={likedByMe ? 'fill-rose-600' : ''} />
                          <span className="tabular-nums">{post.likes.length}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setOpenComments((prev) => ({ ...prev, [post.id]: !showComments }))
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-bg px-3 py-1.5 font-bold text-sanad-navy hover:bg-sanad-blue-soft transition-colors"
                        >
                          <MessageSquare size={14} />
                          <span className="tabular-nums">{post.comments.length}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => openSharePicker(post.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-bg px-3 py-1.5 font-bold text-sanad-navy hover:bg-sanad-blue-soft transition-colors"
                      >
                        <Share2 size={14} />
                        <span>{isAr ? 'مشاركة' : 'Share'}</span>
                      </button>
                    </div>

                    {sharePickerId === post.id && (
                      <div className="rounded-2xl bg-sanad-bg border border-sanad-silver/70 p-3 space-y-3 text-xs">
                        <p className="font-bold text-sanad-navy">
                          {isAr ? 'أين تريد مشاركة هذا المنشور؟' : 'Where do you want to share this post?'}
                        </p>
                        {shareMode === 'choose' ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => sharePostToCommunity(post)}
                              className="rounded-xl bg-white border border-sanad-silver px-3 py-2.5 font-bold text-sanad-navy hover:border-sanad-blue"
                            >
                              {isAr ? 'نشر في المجتمع' : 'Share to community'}
                            </button>
                            <button
                              type="button"
                              onClick={openChatShare}
                              className="rounded-xl bg-white border border-sanad-silver px-3 py-2.5 font-bold text-sanad-navy hover:border-sanad-blue"
                            >
                              {isAr ? 'إرسال في المحادثة' : 'Send in chat'}
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={() => setShareMode('choose')}
                              className="font-bold text-sanad-blue"
                            >
                              {isAr ? 'رجوع' : 'Back'}
                            </button>
                            {chatLoading ? (
                              <p className="text-text-muted">{isAr ? 'جارٍ تحميل المحادثات...' : 'Loading chats...'}</p>
                            ) : chatConvs.length === 0 ? (
                              <p className="text-text-muted">{isAr ? 'لا توجد محادثات متاحة.' : 'No conversations yet.'}</p>
                            ) : (
                              <div className="max-h-56 overflow-y-auto space-y-1.5">
                                {chatConvs.map((c) => (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => sendPostToChat(c.id, post)}
                                    className="w-full text-start rounded-xl bg-white border border-sanad-silver/70 px-3 py-2 font-bold text-sanad-navy hover:border-sanad-blue"
                                  >
                                    {c.name}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        {shareNotice && <p className="text-text-muted">{shareNotice}</p>}
                      </div>
                    )}

                    {/* Comments */}
                    {showComments && (
                      <div className="space-y-3 pt-2 border-t border-sanad-silver/50">
                        {post.comments.map((cm) => (
                          <div
                            key={cm.id}
                            className="rounded-2xl bg-sanad-bg border border-sanad-silver/60 px-3.5 py-2.5 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-sanad-navy">{cm.author}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-text-muted">
                                  {isAr ? cm.timeAgoAr || cm.timeAgo : cm.timeAgo}
                                </span>
                                {cm.authorId === user?.id && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingCommentId(cm.id)
                                        setCommentEditDraft(cm.text || '')
                                      }}
                                      aria-label={isAr ? 'تعديل التعليق' : 'Edit comment'}
                                      className="text-text-muted hover:text-sanad-blue"
                                    >
                                      <Pencil size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteComment(cm.id)}
                                      aria-label={isAr ? 'حذف التعليق' : 'Delete comment'}
                                      className="text-text-muted hover:text-rose-600"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                            {editingCommentId === cm.id ? (
                              <div className="space-y-2">
                                <textarea
                                  value={commentEditDraft}
                                  onChange={(e) => setCommentEditDraft(e.target.value)}
                                  rows={2}
                                  className="w-full rounded-xl border border-sanad-silver p-2.5 text-xs text-sanad-navy focus:outline-none focus:ring-2 focus:ring-sanad-blue/30"
                                />
                                <div className="flex items-center gap-2 justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setEditingCommentId(null)}
                                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-sanad-navy bg-white border border-sanad-silver"
                                  >
                                    {isAr ? 'إلغاء' : 'Cancel'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!commentEditDraft.trim()}
                                    onClick={() => saveCommentEdit(cm.id)}
                                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-white bg-sanad-blue disabled:opacity-50"
                                  >
                                    {isAr ? 'حفظ' : 'Save'}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-text-body leading-relaxed">
                                {isAr ? cm.textAr || cm.text : cm.text}
                              </p>
                            )}
                            <div className="flex items-center gap-1 pt-0.5">
                              {COMMENT_REACTIONS.map((emoji) => {
                                const count = (cm.reactions || []).filter((r) => r.type === emoji).length
                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => reactToComment(cm.id, emoji)}
                                    className="inline-flex items-center gap-1 rounded-full bg-white border border-sanad-silver/70 px-2 py-0.5 text-[11px] hover:border-sanad-blue"
                                  >
                                    <span>{emoji}</span>
                                    {count > 0 && <span className="tabular-nums font-bold">{count}</span>}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        ))}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault()
                            addComment(post.id)
                          }}
                          className="flex items-center gap-2"
                        >
                          <Input
                            placeholder={isAr ? 'أضف تعليقًا...' : 'Write a comment...'}
                            value={commentInputs[post.id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                          />
                          <Button
                            type="submit"
                            variant="secondary"
                            size="sm"
                            isLoading={commentBusy === post.id}
                          >
                            <Send size={14} />
                          </Button>
                        </form>
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
