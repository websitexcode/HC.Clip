# HC.Clip backend setup (Supabase)

This phase adds the Supabase client, database schema, row-level security, private media storage, and reusable catalog/upload functions. The existing demo UI remains available until the project credentials are configured.

## 1. Create a Supabase project

1. Create a project in the Supabase dashboard.
2. Copy the Project URL and publishable/anon key from **Project Settings → API**.
3. Copy `.env.example` to `.env.local` and fill in the two values.
4. Never put a `service_role` or secret key in a `VITE_*` variable or browser code.

## 2. Apply the database migration

Run `supabase/migrations/202612090001_initial_schema.sql` in the Supabase SQL Editor, or use the Supabase CLI.

The migration creates:
- `profiles`: user profile and role
- `videos`: title, metadata, asset paths and publication status
- `favorites`: per-user saved videos
- `watch_progress`: per-user playback progress
- `video-assets`: private Storage bucket for authorized media

Row Level Security is enabled. Visitors can read published video metadata. Only admins can create, edit, publish, archive or delete videos and manage uploaded media. Signed URLs should be short-lived.

## 3. Create the first administrator

After registering your own account, find its UUID in **Authentication → Users**. In the SQL Editor, run this statement with that UUID:

```sql
update public.profiles
set role = 'admin'
where id = 'YOUR_AUTH_USER_UUID';
```

Do not expose admin-role changes through public signup or client-side metadata.

## 4. Configure authentication

In **Authentication → URL Configuration**, set the Site URL to your deployed app URL and add local/deployed callback URLs to the Redirect URLs allowlist. Enable only the providers you intend to support.

## 5. Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

The Supabase client is in `src/lib/supabase.js`; catalog and private asset helpers are in `src/lib/catalog.js`. After signing in as the administrator, use the **Admin** shortcut in the top navigation to open Video Studio. Create a draft or publish immediately, upload a video and poster, edit metadata, change publication state, or delete a catalog record. The home page loads published rows and playback uses short-lived signed Storage URLs.

## Media and security notes

- Upload only video and artwork that HC.Clip has permission to store and distribute.
- The Storage bucket is private; do not make the video bucket public.
- Generate short-lived signed URLs on demand after checking the viewer's entitlement.
- The browser bundle must never contain a Supabase service-role key.
- Add transcoding, adaptive HLS/DASH packaging, CDN delivery, moderation and audit logs before production scale.
