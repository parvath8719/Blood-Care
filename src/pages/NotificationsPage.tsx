import { Bell, CheckCheck, CheckCircle2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardShell } from '../components/DashboardShell';
import { useNotifications } from '../hooks/useNotifications';
import type { NotificationType } from '../types';

function destinationForNotification(type: NotificationType): { to: string; label: string } | null {
  switch (type) {
    case 'request_received':
      return { to: '/incoming-requests', label: 'Review Incoming Request' };
    case 'request_accepted':
    case 'request_rejected':
      return { to: '/my-requests', label: 'View Sent Requests' };
    case 'request_cancelled':
    case 'donation_completed':
    case 'donation_failed':
      return { to: '/donation-history', label: 'View Donation History' };
    case 'account_report':
      return { to: '/admin', label: 'Open Admin Reports' };
    default:
      return null;
  }
}

export function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    loading,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [markingId, setMarkingId] = useState<string | null>(null);

  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  async function handleMarkRead(id: string) {
    setMarkingId(id);
    try {
      await markAsRead(id);
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Live alerts for incoming requests, donor acceptances/rejections, cancellations, and donation outcomes."
      actions={
        <>
          <button
            type="button"
            onClick={() => void refreshNotifications()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D]"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark All Read ({unreadCount})
            </button>
          )}
        </>
      }
    >
      <div className="flex items-center gap-1.5 bg-[#F3F2EE] p-1 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            filter === 'all'
              ? 'bg-white text-[#252B36] shadow-sm'
              : 'text-stone-600 hover:text-[#252B36]'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            filter === 'unread'
              ? 'bg-white text-[#252B36] shadow-sm'
              : 'text-stone-600 hover:text-[#252B36]'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-2">
          <Bell className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="font-display font-bold text-[#252B36]">
            {filter === 'unread' ? 'All caught up!' : 'No notifications yet'}
          </p>
          <p className="text-xs text-stone-500">
            Activity notifications appear here automatically whenever request statuses change.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100 overflow-hidden">
          {visible.map((item) => {
            const dest = destinationForNotification(item.type);
            return (
              <div
                key={item.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  item.isRead ? 'bg-white' : 'bg-[#FCEBED]/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!item.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#C91F37] shrink-0" />
                    )}
                    <h2 className="font-display text-sm sm:text-base font-bold text-[#252B36]">
                      {item.title}
                    </h2>
                    <span className="text-xs text-stone-400 font-mono">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-stone-700 leading-relaxed">{item.message}</p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {dest && (
                    <Link
                      to={dest.to}
                      onClick={() => {
                        if (!item.isRead) void handleMarkRead(item.id);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50 whitespace-nowrap"
                    >
                      {dest.label}
                    </Link>
                  )}

                  {!item.isRead ? (
                    <button
                      type="button"
                      disabled={markingId === item.id}
                      onClick={() => void handleMarkRead(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#252B36] text-white text-xs font-semibold hover:bg-[#1B2029] disabled:opacity-60 whitespace-nowrap"
                    >
                      Mark Read
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-stone-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Read
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
