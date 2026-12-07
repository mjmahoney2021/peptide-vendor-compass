# Production launch

This file is the operator runbook for the P0 launch blockers. Migrations 0002–0009 were not applied from this workspace. The local `.env` contains only the public Supabase URL and publishable key. There is no service-role key and no database URL, so a backup and a hosted apply cannot be done from here.

`drizzle/schema.ts` is a generated stub whose header says not to edit it. `src/integrations/supabase/types.ts` is generated and still describes the 0000 catalog. Regenerate both after the hosted database is migrated. Do not hand-edit them.

## 1. Confirm 0000 and 0001

In the Supabase SQL editor:

```sql
select to_regclass('public.products') as products,
       to_regclass('public.vendors') as vendors,
       to_regclass('public.prices') as prices,
       to_regclass('public.clicks') as clicks;

select count(*) as products from public.products;
select count(*) as vendors from public.vendors;
select count(*) as clicks from public.clicks;

select has_table_privilege('anon', 'public.clicks', 'INSERT') as anon_can_insert_clicks;
```

`anon_can_insert_clicks` must be false. If it is true, apply `drizzle/migrations/0001_clicks_server_only.sql` before anything else. 0000 and 0001 have no rollback scripts. Take the backup first.

## 2. Back up

Use the Supabase dashboard backup, or:

```text
supabase db dump --linked -f backup-pre-0002.sql
```

Do not apply 0002 until that file exists and the product, vendor, and click counts above are written down.

## 3. Apply, one migration at a time

Apply each file in its own transaction, in this order:

1. `drizzle/migrations/0002_production_schema.sql`
2. `drizzle/migrations/0003_coa_management.sql`
3. `drizzle/migrations/0004_coa_extraction_confidence.sql`
4. `drizzle/migrations/0005_price_monitoring.sql`
5. `drizzle/migrations/0006_coa_discovery.sql`
6. `drizzle/migrations/0007_featured_vendors.sql`
7. `drizzle/migrations/0008_email_alerts.sql`
8. `drizzle/migrations/0009_launch_lockdown.sql`

0002 stops if two offers share the same vendor, product, size, and pack. Fix those rows and run it again. It does not delete products, vendors, prices, posts, or clicks.

After each file, rerun the three counts. They must match the pre-migration counts. Also:

```sql
select id, slug from public.products order by slug;
select id, slug from public.vendors order by slug;
```

Stop on the first error. Do not start the next file.

## 4. Rollback

Roll back only a migration that committed, and only in reverse order. Scripts:

| Migration | Rollback | What it refuses to destroy |
|---|---|---|
| 0009 | `drizzle/rollbacks/0009_launch_lockdown_rollback.sql` | Catalog rows. The first-account admin trigger stays off. |
| 0008 | `drizzle/rollbacks/0008_email_alerts_rollback.sql` | Any alert subscription. |
| 0007 | `drizzle/rollbacks/0007_featured_vendors_rollback.sql` | Vendor rows. Drops the featured flag. |
| 0006 | `drizzle/rollbacks/0006_coa_discovery_rollback.sql` | Certificates that are missing required fields. |
| 0005 | `drizzle/rollbacks/0005_price_monitoring_rollback.sql` | Prices and price history. Drops crawl jobs. |
| 0004 | `drizzle/rollbacks/0004_coa_extraction_confidence_rollback.sql` | Certificate rows. Drops the confidence column. |
| 0003 | `drizzle/rollbacks/0003_coa_management_rollback.sql` | Any certificate row. |
| 0002 | `drizzle/rollbacks/0002_production_schema_rollback.sql` | Products, vendors, prices, posts, roles, and clicks. Stops if a click has a null price id. Drops price history. Does not restore the first-account admin trigger. |

Restore `backup-pre-0002.sql` if a rollback is not enough.

## 5. Regenerate types

After 0009 commits:

```text
npx supabase gen types typescript --project-id uyzbldpwfzikftyrajjc --schema public > src/integrations/supabase/types.ts
npx drizzle-kit pull
```

The second command fills `drizzle/schema.ts`. Until then the app reads new tables through casts.

## 6. Authentication

Public sign-up is removed from `/login`. Also turn off sign-ups in the Supabase Auth settings. The API stays open until that dashboard switch is off.

0002 and 0009 drop `on_auth_user_first_admin`. Assign an admin manually:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where email = 'operator@example.com'
on conflict (user_id, role) do nothing;
```

Anonymous roles keep read access to the catalog. 0009 removes anonymous writes on the catalog tables and removes anonymous and signed-in `select` on `prices.affiliate_url`. The service role still reads that column for the redirect. Admins insert the URL from the dashboard. They do not read it back through the public API.

## 7. Affiliate redirect

`GET /api/public/go/$priceId` reads the destination with the service role, accepts only `https` URLs, writes the click, and then redirects. If the click insert fails, the visitor gets HTTP 503 and no redirect. The stored click includes product, vendor, referring path, campaign labels, and a hash of the browser string. The destination gains `utm_source`, `utm_medium`, `utm_campaign`, and `utm_content` when those parameters are absent. On a database that does not yet have the 0002 click columns, the insert falls back to offer id and referrer. That fallback still has to succeed.

## 8. Secrets

`.env` is gitignored. `.env.example` lists names only.

Set these in the host secret store:

| Name | Purpose |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Server writes and the affiliate hop |
| `LOVABLE_CRON_SECRET` | Bearer token for `/api/cron/crawl` |
| `FIRECRAWL_API_KEY` | Default catalog fetch |
| `APIFY_TOKEN` or `APIFY_API_KEY` | Playwright fallback |
| `RESEND_API_KEY` | Alert mail |
| `ALERT_FROM_EMAIL` | From address |
| `ALERT_POSTAL_ADDRESS` | Required. Mail is held until this is set |
| `ALERT_OPS_EMAIL` | Receives crawl failure mail |
| `ALERT_SITE_URL` | Links inside email. `SITE_URL` is the fallback |

The workspace `.env` has the public URL and publishable key only. Leave the service-role key out of that file.

## 9. Email

Alerts are double opt-in. Every message has an unsubscribe link, the postal address, and a privacy link. A missing postal address, from address, or Resend key holds the message. Signup is limited to 5 requests per hour per network address, in memory and in `alert_signup_attempts` after 0009.

## 10. Scheduler and monitoring

Call the crawl once per day:

```text
curl -X POST -H "Authorization: Bearer $LOVABLE_CRON_SECRET" https://example.com/api/cron/crawl
```

The handler already retries failed vendor fetches inside the crawler. A thrown crawl returns 500 and emails `ALERT_OPS_EMAIL` when mail is configured. Per-vendor failures land in `crawl_alerts` after 0005.

Uptime can poll `GET /api/health`, which returns `{ "ok": true }` and does not touch the database.

## 11. Staging checklist

After the migrations and secrets are in place:

- Home shows the 21+ gate once, then remembers it in this browser.
- Terms, privacy, research disclaimer, and affiliate disclosure open from the footer, including on a narrow screen.
- `/products` and a product page list the same offers as before the migration.
- A vendor page loads.
- A vendor link returns 302 only after a click row exists, and the destination is `https`.
- A verified COA download redirects. A pending COA does not.
- Alert signup returns the generic confirmation message and sends one email. A sixth signup from the same network in an hour returns 429.
- The confirmation link activates the subscription. The unsubscribe link stops it.
- `/login` has no registration form. An assigned admin can open `/admin` and add a catalog row. A signed-out visitor cannot.
- `GET /api/health` returns ok. A cron call without the bearer token returns 401.
