# Netlify Deployment Configuration

## Required Environment Variables

Add these environment variables in Netlify's **Environment variables** section:

### Required (Supabase)
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

### Optional (Redis Caching)
If you want to enable Redis caching (recommended for production):
```
UPSTASH_REDIS_REST_URL=your_upstash_redis_url
UPSTASH_REDIS_REST_TOKEN=your_upstash_redis_token
```

## Build Settings

### Base directory
Leave **empty** (unless your Next.js app is in a subdirectory)

### Build command
```
npm run build
```
✅ Already set correctly

### Publish directory
```
.next
```
⚠️ **IMPORTANT**: For Next.js 13+ with App Router, this should be `.next` (not `out` or `dist`)

However, if you're using static export, change to:
```
out
```

### Functions directory
```
netlify/functions
```
✅ Already set correctly (optional - only if using Netlify Functions)

## Additional Configuration

### Node Version
Set Node.js version to **18.x** or **20.x**:
- Go to: Site settings → Build & deploy → Environment
- Set: `NODE_VERSION=20` (or `18`)

### Build Settings Summary
- **Base directory**: (empty)
- **Build command**: `npm run build`
- **Publish directory**: `.next`
- **Functions directory**: `netlify/functions`

## Getting Your Supabase Credentials

1. Go to your Supabase project dashboard
2. Navigate to: **Settings** → **API**
3. Copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon/public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` (⚠️ Keep this secret!)

## Getting Your Upstash Redis Credentials (Optional)

1. Sign up at [upstash.com](https://upstash.com)
2. Create a Redis database
3. Copy:
   - **REST URL** → `UPSTASH_REDIS_REST_URL`
   - **REST Token** → `UPSTASH_REDIS_REST_TOKEN`

## After Deployment

1. **Run database migrations**:
   - Go to Supabase Dashboard → SQL Editor
   - Run all migrations from `supabase/migrations/` folder
   - Especially important: `20260219000000_scalability_indexes.sql`

2. **Verify environment variables**:
   - Check Netlify → Site settings → Environment variables
   - Ensure all required variables are set

3. **Test the deployment**:
   - Visit your Netlify site URL
   - Try logging in
   - Check that API routes work

## Troubleshooting

### Build fails with "Module not found"
- Ensure `NODE_VERSION` is set to 18 or 20
- Check that all dependencies are in `package.json`

### API routes return 500 errors
- Verify `SUPABASE_SERVICE_ROLE_KEY` is set correctly
- Check Supabase project is active

### Caching not working
- Redis variables are optional - app works without them
- Check console logs for cache initialization messages

## Quick Checklist

- [ ] Add `NEXT_PUBLIC_SUPABASE_URL`
- [ ] Add `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Add `SUPABASE_SERVICE_ROLE_KEY`
- [ ] (Optional) Add Redis variables
- [ ] Set `NODE_VERSION=20`
- [ ] Verify publish directory is `.next`
- [ ] Deploy and test
