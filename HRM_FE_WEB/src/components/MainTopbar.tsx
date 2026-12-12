'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { getAccessToken } from '@/utils/tokenStorage';

type NotificationItem = {
    id: string;
    title: string;
    message: string;
    type?: string;
    isRead: boolean;
    createdAt?: string;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || '/api/v1/').replace(/\/$/, '');

export default function MainTopbar() {
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [open, setOpen] = useState<boolean>(false);
    const dropdownRef = useRef<HTMLDivElement | null>(null);

    const fetchNotifications = useCallback(async () => {
        const token = getAccessToken();
        if (!token) return;
        try {
            const [countRes, listRes] = await Promise.all([
                fetch(`${API_BASE}/notifications/unread-count`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch(`${API_BASE}/notifications?page=0&size=10`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ]);
            if (countRes.ok) {
                const cJson = await countRes.json();
                if (typeof cJson?.data === 'number') setUnreadCount(cJson.data);
            }
            if (listRes.ok) {
                const lJson = await listRes.json();
                const items = Array.isArray(lJson?.data)
                    ? lJson.data
                    : lJson?.data?.content ?? [];
                setNotifications(items);
            }
        } catch {
            // Ignore network errors on background notification polling
        }
    }, []);

    useEffect(() => {
        fetchNotifications();
        const token = getAccessToken();
        if (!token) return;

        const controller = new AbortController();
        const connectSse = async () => {
            try {
                const res = await fetch(`${API_BASE}/notifications/stream`, {
                    headers: {
                        Accept: 'text/event-stream',
                        Authorization: `Bearer ${token}`,
                    },
                    signal: controller.signal,
                });
                if (!res.ok || !res.body) return;
                const reader = res.body.getReader();
                const decoder = new TextDecoder('utf-8');
                let buffer = '';
                while (true) {
                    const { value, done } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });
                    if (buffer.includes('event:NOTIFICATION')) {
                        buffer = '';
                        fetchNotifications();
                    }
                }
            } catch {
                // Stream closed or aborted on unmount
            }
        };
        const timer = window.setTimeout(() => {
            connectSse();
        }, 1500);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [fetchNotifications]);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const handleMarkRead = async (id: string) => {
        const token = getAccessToken();
        if (!token) return;
        try {
            const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                setNotifications((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
                );
                setUnreadCount((prev) => Math.max(0, prev - 1));
            }
        } catch {
            // Ignore
        }
    };

    return (
        <header className="hrm-topbar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '0 20px' }}>
            <div ref={dropdownRef} style={{ position: 'relative' }}>
                <button
                    type="button"
                    className="notification-bell btn btn-ghost btn-icon"
                    aria-label="Notifications"
                    onClick={() => {
                        setOpen((v) => !v);
                        if (!open) fetchNotifications();
                    }}
                    style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    <Bell size={18} />
                    {unreadCount > 0 && (
                        <span
                            className="notification-badge"
                            style={{
                                position: 'absolute',
                                top: 2,
                                right: 2,
                                minWidth: 16,
                                height: 16,
                                padding: '0 4px',
                                borderRadius: 999,
                                background: '#ef4444',
                                color: '#fff',
                                fontSize: 10,
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                lineHeight: 1,
                            }}
                        >
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}
                </button>

                {open && (
                    <div
                        className="notification-dropdown"
                        style={{
                            position: 'absolute',
                            right: 0,
                            top: 'calc(100% + 8px)',
                            width: 340,
                            maxHeight: 400,
                            overflowY: 'auto',
                            background: 'var(--surface, #fff)',
                            border: '1px solid var(--border, #e2e8f0)',
                            borderRadius: 12,
                            boxShadow: '0 10px 30px rgba(0,0,0,0.12)',
                            zIndex: 50,
                            padding: 12,
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <strong style={{ fontSize: 13 }}>Thông báo ({unreadCount} chưa đọc)</strong>
                        </div>
                        {notifications.length === 0 ? (
                            <p style={{ fontSize: 12, color: 'var(--text-muted, #64748b)', textAlign: 'center', padding: '16px 0' }}>
                                Không có thông báo nào
                            </p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {notifications.map((n) => (
                                    <div
                                        key={n.id}
                                        onClick={() => !n.isRead && handleMarkRead(n.id)}
                                        style={{
                                            padding: '8px 10px',
                                            borderRadius: 8,
                                            background: n.isRead ? 'transparent' : 'rgba(16, 185, 129, 0.08)',
                                            border: '1px solid var(--border, #e2e8f0)',
                                            cursor: n.isRead ? 'default' : 'pointer',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: 8,
                                        }}
                                    >
                                        <div>
                                            <div style={{ fontSize: 12, fontWeight: n.isRead ? 500 : 700 }}>{n.title}</div>
                                            <div style={{ fontSize: 11, color: 'var(--text-muted, #64748b)', marginTop: 2 }}>{n.message}</div>
                                        </div>
                                        {!n.isRead && <Check size={14} style={{ flexShrink: 0, color: '#10b981', marginTop: 2 }} />}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </header>
    );
}
