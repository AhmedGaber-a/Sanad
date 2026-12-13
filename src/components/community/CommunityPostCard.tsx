// src/components/community/CommunityPostCard.tsx
'use client'
import React, { useState } from 'react'
import Link from 'next/link'
import {
  ThumbsUp,
  MessageSquare,
  Share2,
  MoreHorizontal,
  Pencil,
  Trash2,
  Link2,
  Flag,
  Maximize2,
  FileText,
  ExternalLink,
  Send,
  CornerDownLeft,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ProtectedVideo } from '@/components/community/ProtectedVideo'
import { communityFileSrc } from '@/lib/utils/communityUpload'
import { cn } from '@/lib/utils/cn'

export interface ReactionItem {
  type: string
  userId: string
  userName: string
}

export interface ReplyItem {
  id: string
  authorId: string
  isNestedComment?: boolean
  author: string
  authorAvatar?: string
  authorAvatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  text: string
  textAr?: string | null
  timeAgoAr?: string
  timeAgo?: string
  reactions?: ReactionItem[]
}

export interface CommentItem {
  id: string
  authorId: string
  author: string
  authorAvatar?: string
  authorAvatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  text: string
  textAr?: string | null
  timeAgoAr?: string
  timeAgo?: string
  reactions?: ReactionItem[]
  replies?: ReplyItem[]
}

export interface PostItem {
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
  likeUserIds?: string[]
  likedByMe?: boolean
  likesCount?: number
  isEdited?: boolean
  comments: CommentItem[]
  timeAgo?: string
  timeAgoAr?: string
}

const COMMENT_REACTIONS = ['👍', '❤️', '🔥', '👏']

interface CommunityPostCardProps {
  post: PostItem
  currentUserId?: string
  isAr: boolean
  isDetailMode?: boolean
  likeBusy: boolean
  editedCommentIds: Set<string>
  onToggleLike: (post: PostItem) => void
  onSavePostEdit: (postId: string, nextContent: string) => Promise<void>
  onRequestDeletePost: (postId: string) => void
  onRequestReportPost: (postId: string) => void
  onCopyLink: (postId: string) => void
  onOpenDetail?: (post: PostItem) => void
  onShareToCommunity: (postId: string) => Promise<void>
  onLoadConversations: () => Promise<Array<{ id: string; name: string }>>
  onSendPostToChat: (conversationId: string, postId: string) => Promise<void>
  onAddComment: (postId: string, text: string, parentId?: string) => Promise<void>
  onSaveCommentEdit: (commentId: string, nextText: string) => Promise<void>
  onRequestDeleteComment: (commentId: string, isReply?: boolean) => void
  onReactToComment: (commentId: string, emoji: string) => Promise<void>
}

export function CommunityPostCard({
  post,
  currentUserId,
  isAr,
  isDetailMode = false,
  likeBusy,
  editedCommentIds,
  onToggleLike,
  onSavePostEdit,
  onRequestDeletePost,
  onRequestReportPost,
  onCopyLink,
  onOpenDetail,
  onShareToCommunity,
  onLoadConversations,
  onSendPostToChat,
  onAddComment,
  onSaveCommentEdit,
  onRequestDeleteComment,
  onReactToComment,
}: CommunityPostCardProps) {
  const isOwner = Boolean(currentUserId && post.authorId === currentUserId)
  const isLiked =
    typeof post.likedByMe === 'boolean'
      ? post.likedByMe
      : Boolean(currentUserId && post.likeUserIds?.includes(currentUserId))
  const likesCount = post.likesCount ?? post.likeUserIds?.length ?? post.likes.length

  const [menuOpen, setMenuOpen] = useState(false)
  const [editingPost, setEditingPost] = useState(false)
  const [postDraft, setPostDraft] = useState(post.content || '')
  const [savingPost, setSavingPost] = useState(false)

  const [commentsOpen, setCommentsOpen] = useState(isDetailMode || (post.comments?.length ?? 0) > 0)
  const [commentDraft, setCommentDraft] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)

  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [commentEditDraft, setCommentEditDraft] = useState('')
  const [savingCommentEdit, setSavingCommentEdit] = useState(false)

  const [replyTargetId, setReplyTargetId] = useState<string | null>(null)
  const [replyDraft, setReplyDraft] = useState('')
  const [replyBusy, setReplyBusy] = useState(false)
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({})

  const [shareOpen, setShareOpen] = useState(false)
  const [shareMode, setShareMode] = useState<'choose' | 'chat'>('choose')
  const [convs, setConvs] = useState<Array<{ id: string; name: string }>>([])
  const [convsLoading, setConvsLoading] = useState(false)
  const [shareBusy, setShareBusy] = useState(false)

  const mediaSrc = communityFileSrc(post.mediaUrl)
  const fileSrc = communityFileSrc(post.fileUrl)
  const sharedMediaSrc = communityFileSrc(post.sharedPost?.mediaUrl)

  const totalCommentAndReplyCount = post.comments.reduce(
    (sum, c) => sum + 1 + (c.replies?.length || 0),
    0
  )

  const hasMediaOrShare = Boolean(post.mediaUrl || post.fileUrl || post.sharedPost)
  const canSubmitPostEdit = Boolean(postDraft.trim() || hasMediaOrShare)

  const submitPostEdit = async () => {
    const clean = postDraft.trim()
    if ((!clean && !hasMediaOrShare) || savingPost) return
    setSavingPost(true)
    try {
      await onSavePostEdit(post.id, clean)
      setEditingPost(false)
    } finally {
      setSavingPost(false)
    }
  }

  const submitNewComment = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = commentDraft.trim()
    if (!clean || commentBusy) return
    setCommentBusy(true)
    try {
      await onAddComment(post.id, clean)
      setCommentDraft('')
      setCommentsOpen(true)
    } finally {
      setCommentBusy(false)
    }
  }

  const submitReply = async (parentId: string) => {
    const clean = replyDraft.trim()
    if (!clean || replyBusy) return
    setReplyBusy(true)
    try {
      await onAddComment(post.id, clean, parentId)
      setReplyDraft('')
      setReplyTargetId(null)
      setExpandedThreads((prev) => ({ ...prev, [parentId]: true }))
    } finally {
      setReplyBusy(false)
    }
  }

  const submitCommentEdit = async (commentId: string) => {
    const clean = commentEditDraft.trim()
    if (!clean || savingCommentEdit) return
    setSavingCommentEdit(true)
    try {
      await onSaveCommentEdit(commentId, clean)
      setEditingCommentId(null)
      setCommentEditDraft('')
    } finally {
      setSavingCommentEdit(false)
    }
  }

  const openChatPicker = async () => {
    setShareMode('chat')
    setConvsLoading(true)
    try {
      const list = await onLoadConversations()
      setConvs(list)
    } finally {
      setConvsLoading(false)
    }
  }

  return (
    <Card id={`post-${post.id}`} variant="elevated" padding="md" className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link href={`/peers/${post.authorId}`} className="shrink-0">
            <Avatar
              src={post.authorAvatar || ''}
              avatarType={post.authorAvatarType}
              name={post.author}
              size="md"
            />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/peers/${post.authorId}`}
                className="font-bold text-sm text-sanad-navy hover:underline truncate"
              >
                {post.author}
              </Link>
              {post.academicYear && (
                <Badge variant="blue" size="sm">
                  {isAr ? `الفرقة ${post.academicYear}` : `Year ${post.academicYear}`}
                </Badge>
              )}
              {post.isEdited && (
                <span className="text-[11px] text-text-muted">
                  ({isAr ? 'تم التعديل' : 'Edited'})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted mt-0.5">
              {post.role && <span className="truncate">{post.role}</span>}
              <span>•</span>
              <button
                type="button"
                onClick={() => onOpenDetail?.(post)}
                className="hover:underline text-start"
              >
                {isAr ? post.timeAgoAr || post.timeAgo : post.timeAgo}
              </button>
            </div>
          </div>
        </div>

        {/* Contextual Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={isAr ? 'خيارات المنشور' : 'Post options'}
            aria-expanded={menuOpen}
            className="p-2 rounded-xl text-text-muted hover:text-sanad-navy hover:bg-sanad-bg transition-colors"
          >
            <MoreHorizontal size={18} />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
              <div className="absolute end-0 top-10 z-30 w-52 rounded-2xl bg-white border border-sanad-silver shadow-sanad-lg p-1.5 space-y-0.5 animate-in">
                {onOpenDetail && !isDetailMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenDetail(post)
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-sanad-navy hover:bg-sanad-bg rounded-xl text-start"
                  >
                    <Maximize2 size={14} className="text-sanad-blue" />
                    <span>{isAr ? 'عرض التفاصيل' : 'View Post Details'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onCopyLink(post.id)
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-sanad-navy hover:bg-sanad-bg rounded-xl text-start"
                >
                  <Link2 size={14} className="text-sanad-blue" />
                  <span>{isAr ? 'نسخ رابط المنشور' : 'Copy Post Link'}</span>
                </button>

                {isOwner ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        setPostDraft(post.content || post.contentAr || '')
                        setEditingPost(true)
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-sanad-navy hover:bg-sanad-blue-soft rounded-xl text-start"
                    >
                      <Pencil size={14} className="text-sanad-navy" />
                      <span>{isAr ? 'تعديل المنشور' : 'Edit Post'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        onRequestDeletePost(post.id)
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#9E4747] hover:bg-[#FAEEEE] rounded-xl text-start"
                    >
                      <Trash2 size={14} />
                      <span>{isAr ? 'حذف المنشور' : 'Delete Post'}</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onRequestReportPost(post.id)
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#9B4C1D] hover:bg-sanad-orange-soft rounded-xl text-start"
                  >
                    <Flag size={14} />
                    <span>{isAr ? 'الإبلاغ عن محتوى مخالف' : 'Report Post'}</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Body or Inline Post Edit */}
      {editingPost ? (
        <div className="space-y-2.5 bg-sanad-bg rounded-2xl p-3.5 border border-sanad-silver">
          <textarea
            value={postDraft}
            onChange={(e) => setPostDraft(e.target.value)}
            rows={4}
            maxLength={5000}
            className="w-full rounded-xl border border-sanad-silver bg-white p-3 text-sm text-sanad-navy focus:border-sanad-navy focus:outline-none"
          />
          <div className="flex items-center justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditingPost(false)} disabled={savingPost}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              size="sm"
              variant="primary"
              isLoading={savingPost}
              disabled={!canSubmitPostEdit}
              onClick={submitPostEdit}
            >
              {isAr ? 'حفظ التعديل' : 'Save Changes'}
            </Button>
          </div>
        </div>
      ) : (
        (post.contentAr || post.content) && (
          <p className="text-sm sm:text-[15px] text-sanad-navy leading-[1.85] whitespace-pre-wrap break-words">
            {isAr ? post.contentAr || post.content : post.content}
          </p>
        )
      )}

      {/* Media */}
      {mediaSrc && post.mediaType === 'image' && (
        <div className="rounded-2xl overflow-hidden border border-sanad-silver bg-sanad-bg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mediaSrc}
            alt={post.author}
            className="w-full max-h-[440px] object-contain mx-auto"
          />
        </div>
      )}
      {mediaSrc && post.mediaType === 'video' && (
        <ProtectedVideo src={mediaSrc} className="w-full rounded-2xl max-h-[440px]" />
      )}
      {fileSrc && (
        <a
          href={fileSrc}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 rounded-2xl bg-sanad-bg border border-sanad-silver px-4 py-3 text-xs font-bold text-sanad-navy hover:border-sanad-blue"
        >
          <span className="flex items-center gap-2 min-w-0">
            <FileText size={16} className="text-sanad-blue shrink-0" />
            <span className="truncate">{post.fileName || (isAr ? 'ملف مرفق' : 'Attachment')}</span>
          </span>
          <ExternalLink size={14} className="text-sanad-blue shrink-0" />
        </a>
      )}

      {/* Shared post embed */}
      {post.sharedPost && (
        <div className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4 text-xs space-y-2">
          <div className="flex items-center gap-2">
            <Avatar
              src={post.sharedPost.authorAvatar || ''}
              avatarType={post.sharedPost.authorAvatarType}
              name={post.sharedPost.author}
              size="xs"
            />
            <span className="font-bold text-sanad-navy">{post.sharedPost.author}</span>
          </div>
          {post.sharedPost.content && (
            <p className="text-text-body leading-relaxed whitespace-pre-wrap break-words">
              {isAr ? post.sharedPost.contentAr || post.sharedPost.content : post.sharedPost.content}
            </p>
          )}
          {sharedMediaSrc && post.sharedPost.mediaType === 'image' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sharedMediaSrc}
              alt={post.sharedPost.author}
              className="w-full max-h-[300px] object-contain rounded-xl border border-sanad-silver/70 bg-white"
            />
          )}
          {sharedMediaSrc && post.sharedPost.mediaType === 'video' && (
            <ProtectedVideo src={sharedMediaSrc} className="w-full rounded-xl max-h-[300px]" />
          )}
        </div>
      )}

      {/* Summary Counts */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted pt-1">
        <span className="tabular-nums">
          {likesCount > 0
            ? isAr
              ? `${likesCount} إعجاب`
              : `${likesCount} likes`
            : isAr
              ? 'كن أول من يتفاعل'
              : 'Be the first to react'}
        </span>
        <button
          type="button"
          onClick={() => setCommentsOpen((o) => !o)}
          className="hover:underline tabular-nums"
        >
          {isAr
            ? `${totalCommentAndReplyCount} تعليق ورد`
            : `${totalCommentAndReplyCount} comments & replies`}
        </button>
      </div>

      {/* Action Bar */}
      <div className="grid grid-cols-3 gap-1.5 border-y border-sanad-silver py-1.5">
        <button
          type="button"
          onClick={() => !likeBusy && onToggleLike(post)}
          disabled={likeBusy}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs sm:text-sm font-semibold transition-colors',
            isLiked
              ? 'bg-sanad-blue-soft text-sanad-navy font-bold'
              : 'text-text-body hover:bg-sanad-bg hover:text-sanad-navy'
          )}
        >
          <ThumbsUp size={16} className={isLiked ? 'text-sanad-orange fill-sanad-orange/25' : ''} />
          <span>{isAr ? (isLiked ? 'أعجبني' : 'إعجاب') : (isLiked ? 'Liked' : 'Like')}</span>
        </button>

        <button
          type="button"
          onClick={() => setCommentsOpen((o) => !o)}
          className="flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs sm:text-sm font-semibold text-text-body hover:bg-sanad-bg hover:text-sanad-navy transition-colors"
        >
          <MessageSquare size={16} />
          <span>{isAr ? 'تعليق' : 'Comment'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShareMode('choose')
            setShareOpen((o) => !o)
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs sm:text-sm font-semibold text-text-body hover:bg-sanad-bg hover:text-sanad-navy transition-colors"
        >
          <Share2 size={16} />
          <span>{isAr ? 'مشاركة' : 'Share'}</span>
        </button>
      </div>

      {/* Share Options Drawer */}
      {shareOpen && (
        <div className="rounded-2xl bg-sanad-bg border border-sanad-silver p-3.5 space-y-2.5 text-xs animate-in">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              isLoading={shareBusy}
              onClick={async () => {
                setShareBusy(true)
                try {
                  await onShareToCommunity(post.id)
                  setShareOpen(false)
                } finally {
                  setShareBusy(false)
                }
              }}
            >
              {isAr ? 'إعادة نشر في المجتمع' : 'Repost to Community'}
            </Button>
            <Button size="sm" variant="ghost" onClick={openChatPicker}>
              {isAr ? 'إرسال في محادثة' : 'Send via Chat'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                onCopyLink(post.id)
                setShareOpen(false)
              }}
            >
              <Link2 size={13} />
              <span>{isAr ? 'نسخ الرابط' : 'Copy Link'}</span>
            </Button>
          </div>

          {shareMode === 'chat' && (
            <div className="pt-2 border-t border-sanad-silver space-y-1.5">
              {convsLoading ? (
                <p className="text-text-muted">{isAr ? 'جارٍ تحميل المحادثات...' : 'Loading chats...'}</p>
              ) : convs.length === 0 ? (
                <p className="text-text-muted">{isAr ? 'لا توجد محادثات متاحة حالياً.' : 'No conversations found.'}</p>
              ) : (
                convs.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={async () => {
                      await onSendPostToChat(c.id, post.id)
                      setShareOpen(false)
                    }}
                    className="w-full text-start rounded-xl bg-white border border-sanad-silver px-3 py-2 font-semibold text-sanad-navy hover:border-sanad-navy"
                  >
                    {c.name}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Comments & Nested Replies */}
      {commentsOpen && (
        <div className="space-y-3 pt-1">
          {post.comments.map((cm) => {
            const replies = cm.replies || []
            const showReplies = expandedThreads[cm.id] ?? replies.length <= 2
            const isCommentOwner = Boolean(currentUserId && cm.authorId === currentUserId)

            return (
              <div key={cm.id} className="space-y-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Avatar
                    src={cm.authorAvatar || ''}
                    avatarType={cm.authorAvatarType}
                    name={cm.author}
                    size="xs"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="rounded-2xl bg-sanad-bg border border-sanad-silver px-3.5 py-2.5 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="font-bold text-sanad-navy">{cm.author}</span>
                          <span className="text-[11px] text-text-muted">
                            {isAr ? cm.timeAgoAr || cm.timeAgo : cm.timeAgo}
                          </span>
                          {editedCommentIds.has(cm.id) && (
                            <span className="text-[10px] text-text-muted">
                              ({isAr ? 'تم التعديل' : 'Edited'})
                            </span>
                          )}
                        </div>
                        {isCommentOwner && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(cm.id)
                                setCommentEditDraft(cm.text || '')
                              }}
                              aria-label={isAr ? 'تعديل التعليق' : 'Edit comment'}
                              className="p-1 text-text-muted hover:text-sanad-navy rounded-lg"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteComment(cm.id, false)}
                              aria-label={isAr ? 'حذف التعليق' : 'Delete comment'}
                              className="p-1 text-text-muted hover:text-sanad-error rounded-lg"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>

                      {editingCommentId === cm.id ? (
                        <div className="space-y-2 pt-1">
                          <textarea
                            rows={2}
                            value={commentEditDraft}
                            onChange={(e) => setCommentEditDraft(e.target.value)}
                            className="w-full rounded-xl border border-sanad-silver bg-white p-2.5 text-xs text-sanad-navy focus:border-sanad-navy focus:outline-none"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingCommentId(null)}
                              disabled={savingCommentEdit}
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              isLoading={savingCommentEdit}
                              disabled={!commentEditDraft.trim()}
                              onClick={() => submitCommentEdit(cm.id)}
                            >
                              {isAr ? 'حفظ' : 'Save'}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-text-primary leading-relaxed whitespace-pre-wrap break-words">
                          {isAr ? cm.textAr || cm.text : cm.text}
                        </p>
                      )}
                    </div>

                    {/* Comment Reactions + Reply trigger */}
                    <div className="flex flex-wrap items-center gap-1.5 ps-2">
                      {COMMENT_REACTIONS.map((emoji) => {
                        const list = (cm.reactions || []).filter((r) => r.type === emoji)
                        const reacted = Boolean(currentUserId && list.some((r) => r.userId === currentUserId))
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onReactToComment(cm.id, emoji)}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors',
                              reacted
                                ? 'bg-sanad-blue-soft border-sanad-navy/35 text-sanad-navy font-bold'
                                : 'bg-white border-sanad-silver text-text-body hover:border-sanad-blue'
                            )}
                          >
                            <span>{emoji}</span>
                            {list.length > 0 && <span className="tabular-nums">{list.length}</span>}
                          </button>
                        )
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTargetId((prev) => (prev === cm.id ? null : cm.id))
                          setReplyDraft('')
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-sanad-navy hover:text-sanad-orange-dark"
                      >
                        <CornerDownLeft size={12} />
                        <span>{isAr ? 'رد' : 'Reply'}</span>
                      </button>
                      {replies.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedThreads((prev) => ({ ...prev, [cm.id]: !showReplies }))
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-text-muted hover:text-sanad-navy"
                        >
                          {showReplies ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          <span>
                            {showReplies
                              ? isAr ? `إخفاء الردود (${replies.length})` : `Hide replies (${replies.length})`
                              : isAr ? `عرض الردود (${replies.length})` : `View replies (${replies.length})`}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Inline Reply Box */}
                    {replyTargetId === cm.id && (
                      <div className="ms-4 flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault()
                              void submitReply(cm.id)
                            }
                          }}
                          placeholder={isAr ? `اكتب ردك على ${cm.author}...` : `Reply to ${cm.author}...`}
                          className="flex-1 min-w-0 rounded-xl border border-sanad-silver bg-white px-3 py-1.5 text-xs focus:border-sanad-navy focus:outline-none"
                        />
                        <Button
                          size="sm"
                          variant="primary"
                          isLoading={replyBusy}
                          disabled={!replyDraft.trim()}
                          onClick={() => submitReply(cm.id)}
                        >
                          <Send size={13} />
                        </Button>
                      </div>
                    )}

                    {/* Nested Replies Thread */}
                    {replies.length > 0 && showReplies && (
                      <div className="ms-4 sm:ms-6 ps-3 border-s-2 border-sanad-silver space-y-2 pt-1">
                        {replies.map((rep) => {
                          const isReplyOwner = Boolean(currentUserId && rep.authorId === currentUserId)
                          const canModifyReply = isReplyOwner && rep.isNestedComment !== false

                          return (
                            <div key={rep.id} className="flex items-start gap-2 min-w-0">
                              <Avatar
                                src={rep.authorAvatar || ''}
                                avatarType={rep.authorAvatarType}
                                name={rep.author}
                                size="xs"
                              />
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="rounded-xl bg-white border border-sanad-silver px-3 py-2 text-xs space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-bold text-sanad-navy">{rep.author}</span>
                                      <span className="text-[10px] text-text-muted">
                                        {isAr ? rep.timeAgoAr || rep.timeAgo : rep.timeAgo}
                                      </span>
                                      {editedCommentIds.has(rep.id) && (
                                        <span className="text-[10px] text-text-muted">
                                          ({isAr ? 'تم التعديل' : 'Edited'})
                                        </span>
                                      )}
                                    </div>
                                    {canModifyReply && (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingCommentId(rep.id)
                                            setCommentEditDraft(rep.text || '')
                                          }}
                                          aria-label={isAr ? 'تعديل الرد' : 'Edit reply'}
                                          className="p-1 text-text-muted hover:text-sanad-navy rounded"
                                        >
                                          <Pencil size={12} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onRequestDeleteComment(rep.id, true)}
                                          aria-label={isAr ? 'حذف الرد' : 'Delete reply'}
                                          className="p-1 text-text-muted hover:text-sanad-error rounded"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  {editingCommentId === rep.id ? (
                                    <div className="space-y-2 pt-1">
                                      <textarea
                                        rows={2}
                                        value={commentEditDraft}
                                        onChange={(e) => setCommentEditDraft(e.target.value)}
                                        className="w-full rounded-xl border border-sanad-silver bg-sanad-bg p-2 text-xs text-sanad-navy focus:border-sanad-navy focus:outline-none"
                                      />
                                      <div className="flex justify-end gap-1.5">
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => setEditingCommentId(null)}
                                          disabled={savingCommentEdit}
                                        >
                                          {isAr ? 'إلغاء' : 'Cancel'}
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="primary"
                                          isLoading={savingCommentEdit}
                                          disabled={!commentEditDraft.trim()}
                                          onClick={() => submitCommentEdit(rep.id)}
                                        >
                                          {isAr ? 'حفظ' : 'Save'}
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="text-text-body leading-relaxed whitespace-pre-wrap break-words">
                                      {isAr ? rep.textAr || rep.text : rep.text}
                                    </p>
                                  )}
                                </div>

                                {rep.isNestedComment !== false && (
                                  <div className="flex flex-wrap items-center gap-1 ps-1">
                                    {COMMENT_REACTIONS.map((emoji) => {
                                      const list = (rep.reactions || []).filter((r) => r.type === emoji)
                                      const reacted = Boolean(
                                        currentUserId && list.some((r) => r.userId === currentUserId)
                                      )
                                      return (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => onReactToComment(rep.id, emoji)}
                                          className={cn(
                                            'inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] transition-colors',
                                            reacted
                                              ? 'bg-sanad-blue-soft border-sanad-navy/35 text-sanad-navy font-bold'
                                              : 'bg-white border-sanad-silver text-text-body hover:border-sanad-blue'
                                          )}
                                        >
                                          <span>{emoji}</span>
                                          {list.length > 0 && <span className="tabular-nums">{list.length}</span>}
                                        </button>
                                      )
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}

          {/* New Top-level Comment Input */}
          <form onSubmit={submitNewComment} className="flex items-center gap-2 pt-2 border-t border-sanad-silver/60">
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder={isAr ? 'أضف تعليقاً بناءً...' : 'Write a constructive comment...'}
              className="flex-1 min-w-0 rounded-xl border border-sanad-silver bg-sanad-bg focus:bg-white px-3.5 py-2 text-xs sm:text-sm focus:border-sanad-navy focus:outline-none"
            />
            <Button type="submit" size="sm" variant="primary" isLoading={commentBusy} disabled={!commentDraft.trim()}>
              <Send size={14} />
              <span className="hidden sm:inline">{isAr ? 'إرسال' : 'Send'}</span>
            </Button>
          </form>
        </div>
      )}
    </Card>
  )
}
