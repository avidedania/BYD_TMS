import { createClient } from '@/lib/supabase/client'

export type UserType = 'admin' | 'employee' | 'client' | null

/**
 * Detect user type by calling API route (bypasses RLS)
 */
export async function detectUserType(userId: string): Promise<UserType> {
    console.log('🔍 Detecting user type for ID:', userId)

    try {
        const response = await fetch('/api/auth/detect-user-type', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ userId }),
        })

        if (!response.ok) {
            console.error('API error:', response.status)
            return null
        }

        const data = await response.json()
        console.log('✅ User type detected:', data.userType)
        return data.userType
    } catch (error) {
        console.error('❌ Error detecting user type:', error)
        return null
    }
}

/**
 * Get redirect URL based on user type
 */
export function getRedirectUrl(userType: UserType): string {
    switch (userType) {
        case 'admin':
            return '/admin_dashboard'
        case 'employee':
            return '/contributor_dashboard'
        case 'client':
            return '/client_dashboard'
        default:
            return '/login'
    }
}
