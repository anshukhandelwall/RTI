'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Bell, CheckCheck } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/alert';

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  relatedApplicationId?: string;
  isRead: boolean;
  createdAt: string;
}

export default function OfficerNotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      toast.error('Failed to load notifications');
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/notifications')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function markAllRead() {
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      toast.success('All notifications marked as read');
      reload();
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#12345A]">
            Officer Notifications
          </h1>
          <p className="text-sm text-slate-600">
            Alerts for newly assigned RTIs and review updates.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read ({unreadCount})
          </Button>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-24 w-full" />
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <Bell className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm text-slate-600">No notifications yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <Card
              key={n._id}
              className={n.isRead ? 'bg-white' : 'border-l-4 border-l-[#12345A]'}
            >
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {n.title}
                    </p>
                    {!n.isRead && <Badge variant="secondary">New</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {formatDateTime(n.createdAt)}
                  </p>
                </div>
                {n.relatedApplicationId && (
                  <Link href={`/officer/applications/${n.relatedApplicationId}`}>
                    <Button variant="outline" size="sm">
                      Open Case
                    </Button>
                  </Link>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
