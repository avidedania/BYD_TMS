"use client";

import { useEffect, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

interface SubscriptionConfig {
    table: string;
    event?: RealtimeEvent;
    filter?: string;
    schema?: string;
}

/**
 * Hook for subscribing to real-time database changes
 * @param configs - Array of subscription configurations
 * @param onUpdate - Callback function when data changes
 * @param enabled - Whether the subscription is active
 */
export function useRealtimeSubscription(
    configs: SubscriptionConfig[],
    onUpdate: () => void,
    enabled: boolean = true
) {
    const onUpdateRef = useRef(onUpdate);
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    
    // Keep the callback reference up to date
    useEffect(() => {
        onUpdateRef.current = onUpdate;
    }, [onUpdate]);

    useEffect(() => {
        if (!enabled || configs.length === 0) return;

        const supabase = createClient();
        const channelName = `realtime-${configs.map(c => c.table).join('-')}-${Date.now()}`;
        
        let channel = supabase.channel(channelName);

        // Add subscriptions for each config
        configs.forEach((config, index) => {
            const { table, event = '*', filter, schema = 'public' } = config;
            
            channel = channel.on(
                'postgres_changes',
                {
                    event,
                    schema,
                    table,
                    ...(filter ? { filter } : {})
                },
                (payload) => {
                    console.log(`Realtime update on ${table}:`, payload.eventType, payload);
                    // Debounce to avoid refetch storms when many events arrive together
                    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                    debounceTimerRef.current = setTimeout(() => {
                        onUpdateRef.current();
                    }, 300);
                }
            );
        });

        channel.subscribe((status) => {
            console.log(`Realtime subscription status for ${channelName}:`, status);
        });

        return () => {
            console.log(`Unsubscribing from ${channelName}`);
            supabase.removeChannel(channel);
            if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        };
    }, [configs.map(c => `${c.table}-${c.event}-${c.filter}`).join(','), enabled]);
}

/**
 * Pre-configured hook for job process assignments updates
 */
export function useAssignmentsRealtime(onUpdate: () => void, enabled: boolean = true) {
    const configs: SubscriptionConfig[] = [
        { table: 'job_process_assignments', event: '*' },
    ];
    
    useRealtimeSubscription(configs, onUpdate, enabled);
}

/**
 * Pre-configured hook for job processes updates  
 */
export function useJobProcessesRealtime(onUpdate: () => void, enabled: boolean = true) {
    const configs: SubscriptionConfig[] = [
        { table: 'job_processes', event: '*' },
        { table: 'job_process_assignments', event: '*' },
    ];
    
    useRealtimeSubscription(configs, onUpdate, enabled);
}

/**
 * Pre-configured hook for jobs updates
 */
export function useJobsRealtime(onUpdate: () => void, enabled: boolean = true) {
    const configs: SubscriptionConfig[] = [
        { table: 'jobs', event: '*' },
        { table: 'job_processes', event: '*' },
    ];
    
    useRealtimeSubscription(configs, onUpdate, enabled);
}

/**
 * Pre-configured hook for time entries updates
 */
export function useTimeEntriesRealtime(onUpdate: () => void, enabled: boolean = true) {
    const configs: SubscriptionConfig[] = [
        { table: 'time_entries', event: '*' },
    ];
    
    useRealtimeSubscription(configs, onUpdate, enabled);
}

/**
 * Pre-configured hook for comments updates
 */
export function useCommentsRealtime(onUpdate: () => void, jobProcessId?: string, enabled: boolean = true) {
    const configs: SubscriptionConfig[] = [
        { 
            table: 'comments', 
            event: '*',
            ...(jobProcessId ? { filter: `job_process_id=eq.${jobProcessId}` } : {})
        },
    ];
    
    // Enable subscription if jobProcessId is provided and enabled is true
    useRealtimeSubscription(configs, onUpdate, enabled && !!jobProcessId);
}
