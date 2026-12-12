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

## 0.4.3 — Responsive UI/UX
- Sidebar scroll independen, drawer mobile dengan tombol tutup, Escape, focus trap dan pengembalian fokus; navigasi halaman kembali ke atas.
- Grid responsif, kontrol sentuh lebih besar, form dan toolbar membungkus, daftar data dalam format kartu pada HP, tabel preview Excel scroll horizontal.
- Navigasi cepat dashboard global; form profil dan pengelolaan akses lebih mudah dijangkau; kiosk dengan kontrol keluar tetap terlihat dan autofocus yang tidak menggeser layar.
- Cache shell 0.4.3; tidak ada migrasi database, perubahan hak akses, atau penghapusan antrean offline.

## 0.4.4 — Secure User Management
- Super Admin creates Auth accounts directly via Edge Function user-admin (admin, principal, operator, superadmin).
- Server checks active global role, valid user JWT, MFA AAL2, role allowlist, school and rate limit. Existing setMember also requires MFA.
- Account linking and audit in one SQL transaction; Auth creation and SQL are separate. Ambiguous linking is reported, never deletes accounts automatically.
- Responsive forms, school dropdown, secure random password generator, local error feedback. Cache version bump; no data deletion.

## 0.4.5 — Professional Workspace & User Administration
- Dedicated platform navigation and school/user/security workspaces; restrained color/typography and simplified school dashboard/login.
- School search independent of directory page, clearer account creation, copy password, preserved form during MFA, inline errors and backend readiness check.
- Edge Function modern default API key dictionaries and diagnostic codes; no relaxation of MFA or server authorization.
- Additive diagnostic migration. No destructive data changes. Cache version 0.4.5.
- 50 local unit/contract tests, 16 representative Chromium layouts; live deployment not verified.
