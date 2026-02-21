"use client";

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

export function useNotificationSubscription(userId: string | undefined, onNotification: () => void) {
    const router = useRouter();

    useEffect(() => {
        if (!userId) return;

        const supabase = createClient();

        const subscription = supabase
            .channel('notifications')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'notifications',
                    filter: `user_id=eq.${userId}`
                },
                (payload) => {
                    console.log('New notification:', payload);
                    onNotification();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(subscription);
        };
    }, [userId, onNotification, router]);
}
