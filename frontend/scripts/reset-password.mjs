/**
 * One-off script to reset a user's password by email.
 * Run from frontend/: node scripts/reset-password.mjs <email> [new_password]
 * If new_password is omitted, a random one is generated and printed.
 * Requires frontend/.env.local with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadEnv() {
    const envPath = resolve(__dirname, '../.env.local');
    if (!existsSync(envPath)) {
        console.error('Missing frontend/.env.local');
        process.exit(1);
    }
    const content = readFileSync(envPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        const m = trimmed.match(/^([^#=]+)=(.*)$/);
        if (m) {
            const key = m[1].trim();
            const value = m[2].trim().replace(/^["']|["']$/g, '');
            if (key) process.env[key] = value;
        }
    }
}

function randomPassword(length = 12) {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let s = '';
    for (let i = 0; i < length; i++) s += charset[Math.floor(Math.random() * charset.length)];
    return s;
}

const email = process.argv[2];
let newPassword = process.argv[3];

if (!email || !email.includes('@')) {
    console.error('Usage: node scripts/reset-password.mjs <email> [new_password]');
    process.exit(1);
}

loadEnv();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
    console.error('Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in frontend/.env.local');
    process.exit(1);
}

if (!newPassword || newPassword.length < 8) {
    newPassword = randomPassword();
    console.log('Generated new password (min 8 chars):', newPassword);
}

const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
const normalizedEmail = email.toLowerCase();

async function main() {
    const [adminRes, empRes, clientRes] = await Promise.all([
        supabase.from('admins').select('id, email').eq('email', normalizedEmail).maybeSingle(),
        supabase.from('employees').select('id, email').eq('email', normalizedEmail).maybeSingle(),
        supabase.from('clients').select('id, email').eq('email', normalizedEmail).maybeSingle(),
    ]);
    let userId = adminRes.data?.id ?? empRes.data?.id ?? clientRes.data?.id;
    let type = adminRes.data ? 'admin' : empRes.data ? 'contributor' : clientRes.data ? 'client' : null;

    if (!userId || !type) {
        const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const authUser = (listData?.users || []).find((u) => (u.email || '').toLowerCase() === normalizedEmail);
        if (authUser) {
            userId = authUser.id;
            type = 'auth user (no profile row)';
        }
    }

    if (!userId) {
        console.error('User not found with email:', email);
        process.exit(1);
    }

    const { error } = await supabase.auth.admin.updateUserById(userId, { password: newPassword });
    if (error) {
        console.error('Reset failed:', error.message);
        process.exit(1);
    }

    console.log('Password reset successfully for', email, '(' + (type || 'user') + ').');
    console.log('New password:', newPassword);
    console.log('They can log in with this password.');
}

main();
