'use client';
// src/app/instructor/notifications/page.tsx
// Dedicated Instructor Notifications View (Section 11.2 & 10).
// Real-time academic, submission, and system activity notifications.
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckCheck,
  Trash2,
  FolderKanban,
  Users,
  MessageSquare,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Card, EmptyState, Pill, useDoctorGate } from '@/components/doctor/gradingShared';
import { useLanguage } from '@/lib/context/LanguageContext';
import { formatArabicTimeAgo } from '@/lib/utils/timeAgo';

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  category: string;
  link: string | null;
  unread: boolean;
  timeAgo: string;
  sender?: {
    name: string;
    fullName: string;
    college: string;
  };
};

export default function InstructorNotificationsPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const { t } = useLanguage();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'practical' | 'peers' | 'community'>('all');

  const fetchNotifications = () => {
    fetch('/api/notifications', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'تعذر تحميل الإشعارات');
        setNotifications(data.notifications || []);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [isAuthenticated, isDoctor]);

  const markAllRead = async () => {
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    } catch {}
  };

  const clearAll = async () => {
    try {
      await fetch('/api/notifications?all=true', { method: 'DELETE' });
      setNotifications([]);
    } catch {}
  };

  const dismissOne = async (id: string) => {
    try {
      await fetch(`/api/notifications?id=${id}`, { method: 'DELETE' });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch {}
  };

  const filtered = useMemo(() => {
    if (activeTab === 'all') return notifications;
    return notifications.filter((n) => n.category === activeTab);
  }, [notifications, activeTab]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <DoctorShell>
      {gate ?? (
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between min-w-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="heading-page">{t('instr.notif.title')}</h1>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-sanad-blue px-2.5 py-0.5 text-xs font-black text-white">
                    {unreadCount} {t('instr.notif.unread')}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {t('instr.notif.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50"
                >
                  <CheckCheck className="h-4 w-4 text-emerald-600" />
                  {t('instr.notif.markAllRead')}
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                  {t('instr.notif.clearAll')}
                </button>
              )}
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap rounded-xl bg-slate-200/80 p-1 text-xs font-bold max-w-full sm:max-w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`rounded-lg px-4 py-2 transition ${
                activeTab === 'all' ? 'bg-white text-sanad-navy shadow-sm' : 'text-slate-600 hover:text-sanad-navy'
              }`}
            >
              {t('instr.notif.allTab')} ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('practical')}
              className={`rounded-lg px-4 py-2 transition ${
                activeTab === 'practical' ? 'bg-white text-sanad-navy shadow-sm' : 'text-slate-600 hover:text-sanad-navy'
              }`}
            >
              {t('instr.notif.practicalTab')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('peers')}
              className={`rounded-lg px-4 py-2 transition ${
                activeTab === 'peers' ? 'bg-white text-sanad-navy shadow-sm' : 'text-slate-600 hover:text-sanad-navy'
              }`}
            >
              {t('instr.notif.peersTab')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('community')}
              className={`rounded-lg px-4 py-2 transition ${
                activeTab === 'community' ? 'bg-white text-sanad-navy shadow-sm' : 'text-slate-600 hover:text-sanad-navy'
              }`}
            >
              {t('instr.notif.communityTab')}
            </button>
          </div>

          {/* Error Notice */}
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-600">
              {error}
            </div>
          )}

          {/* Notifications List */}
          {loading ? (
            <div className="flex flex-col gap-3">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse p-5">
                  <div className="h-5 w-1/3 rounded bg-slate-200" />
                  <div className="mt-2 h-4 w-2/3 rounded bg-slate-200" />
                </Card>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Bell}
              title={t('instr.notif.empty')}
              description={t('instr.notif.empty')}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map((item) => (
                <Card
                  key={item.id}
                  className={`flex items-start justify-between gap-4 p-5 transition ring-1 ${
                    item.unread ? 'bg-orange-50/40 ring-sanad-blue/25' : 'bg-white ring-slate-200/80 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                        item.unread ? 'bg-sanad-blue text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Bell className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="font-extrabold text-sanad-navy text-sm md:text-base break-words">{item.title}</p>
                        {item.unread && (
                          <span className="h-2 w-2 rounded-full bg-sanad-blue shrink-0" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed break-words">{item.message}</p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {item.timeAgo}
                        </span>
                        {item.sender && (
                          <span>· {item.sender.fullName || item.sender.name}</span>
                        )}
                        {item.link && (
                          <Link
                            href={item.link.startsWith('/instructor') ? item.link : `/instructor${item.link}`}
                            className="flex items-center gap-1 font-bold text-sanad-orange hover:underline"
                          >
                            {t('instr.notif.openLink')}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => dismissOne(item.id)}
                    className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    title={t('common.cancel')}
                    aria-label={t('common.cancel')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </DoctorShell>
  );
}
