export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export interface Database {
    public: {
        Tables: {
            profiles: {
                Row: {
                    id: string
                    full_name: string
                    email: string
                    phone: string | null
                    role: 'admin' | 'employee' | 'client'
                    profile_photo: string | null
                    is_active: boolean
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id: string
                    full_name: string
                    email: string
                    phone?: string | null
                    role: 'admin' | 'employee' | 'client'
                    profile_photo?: string | null
                    is_active?: boolean
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    full_name?: string
                    email?: string
                    phone?: string | null
                    role?: 'admin' | 'employee' | 'client'
                    profile_photo?: string | null
                    is_active?: boolean
                    created_at?: string
                    updated_at?: string
                }
            }
            admins: {
                Row: {
                    id: string
                    full_name: string
                    email: string
                    phone: string | null
                    profile_picture_url: string | null
                    bio: string | null
                    role: 'admin'
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id: string
                    full_name: string
                    email: string
                    phone?: string | null
                    profile_picture_url?: string | null
                    bio?: string | null
                    role?: 'admin'
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    full_name?: string
                    email?: string
                    phone?: string | null
                    profile_picture_url?: string | null
                    bio?: string | null
                    role?: 'admin'
                    created_at?: string
                    updated_at?: string
                }
            }
            employees: {
                Row: {
                    id: string
                    full_name: string
                    email: string
                    phone: string | null
                    profile_picture_url: string | null
                    bio: string | null
                    role: 'employee'
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id: string
                    full_name: string
                    email: string
                    phone?: string | null
                    profile_picture_url?: string | null
                    bio?: string | null
                    role?: 'employee'
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    full_name?: string
                    email?: string
                    phone?: string | null
                    profile_picture_url?: string | null
                    bio?: string | null
                    role?: 'employee'
                    created_at?: string
                    updated_at?: string
                }
            }
            clients: {
                Row: {
                    id: string
                    full_name: string
                    email: string
                    phone: string | null
                    profile_picture_url: string | null
                    bio: string | null
                    role: 'client'
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id: string
                    full_name: string
                    email: string
                    phone?: string | null
                    profile_picture_url?: string | null
                    bio?: string | null
                    role?: 'client'
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    full_name?: string
                    email?: string
                    phone?: string | null
                    profile_picture_url?: string | null
                    bio?: string | null
                    role?: 'client'
                    created_at?: string
                    updated_at?: string
                }
            }
            // Additional tables will be added as we progress
        }
        Views: {
            [_ in never]: never
        }
        Functions: {
            [_ in never]: never
        }
        Enums: {
            [_ in never]: never
        }
    }
}
