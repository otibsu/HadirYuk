# Changelog
## 0.4.0 — 2026-12-12
- Backend runtime berpindah dari Firebase ke Supabase PostgreSQL, Auth, RLS, Realtime, RPC.
- SQL migration, admin provisioning, legacy core importer, optional WhatsApp Edge Function, Netlify config dan GitHub CI.
- Pertahankan tampilan dan fitur v0.3.1, format HY1, skala kartu, antrean scanner baru yang dipisahkan.
- Tidak ada deployment/migrasi akun atau database nyata; lihat docs/STATUS.md.

## 0.4.2 — 2026-12-12
- Independent Super Admin role, global dashboard, school creation, school account mapping, server-side authorization and scoped school workspace.
- Additive migration and staging RLS test script. Preserves QR, existing tables and local queues.
- Retains v0.4.1 login and service-worker clone fixes, v0.4.0 Vercel icon type fix.
