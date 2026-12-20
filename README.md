# Bilafiah ID Studio

## Local development

1. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Supabase project's client settings. Never put a service-role or secret key in a `VITE_` variable.
2. Install dependencies with `npm ci`.
3. Run `npm run dev`. Run `npm run build` to type-check and create a production build.

## Supabase setup

1. Apply `supabase/migrations/20261220083355_integrate_bilafiah_data.sql` to the intended Supabase project using an authorized deployment workflow.
2. Create HR/admin accounts in Supabase Auth with email and password. The app does not expose public sign-up.
3. All authenticated users share access to the employee data, company settings, and private assets. The `anon` role is not granted access to the application tables.

The `bilafiah-assets` bucket is private. `photo_url` and `company_settings.logo_url` store object paths; the app generates short-lived signed URLs for previews and exports rather than exposing employee photos through public URLs.
