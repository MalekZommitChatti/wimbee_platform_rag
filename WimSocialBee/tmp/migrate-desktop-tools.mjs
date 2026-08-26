/**
 * Migration: Add reusable "desktop" AI Tool type to the `AITool` table.
 *
 * Adds columns:
 *   - type         TEXT  ('web' | 'external' | 'desktop'), defaults to 'web'
 *   - launchUrl    TEXT  (nullable)  - configurable desktop launch protocol, e.g. "my-app://"
 *   - downloadUrl  TEXT  (nullable)  - safe fallback download page
 *
 * Backfills `type` for existing rows from their existing `href`:
 *   - href starts with 'http' -> 'external' (opens in new tab)
 *   - otherwise               -> 'web'       (internal app route)
 *
 * Seeds a default desktop tool: Claude Desktop.
 *   - No browser-launchable custom URL scheme is verified for Claude Desktop,
 *     so launchUrl is intentionally left NULL and the download URL is the safe fallback.
 *   - This is configuration data (NOT hardcoded in any UI component).
 *
 * Run with: node tmp/migrate-desktop-tools.mjs
 */
import pkg from 'pg'
const { Client } = pkg

const connectionString = process.env.DIRECT_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!connectionString) {
    console.error('DIRECT_URL environment variable is missing.')
    process.exit(1)
}

const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false, ca: undefined } // Supabase pooler supports TLS
})

async function query(sql, params = []) {
    return client.query(sql, params)
}

async function run() {
    await client.connect()
    console.log('Connected to database')

    // ---- Introspect existing AITool columns & primary key ----
    const colsRes = await query(
        `SELECT column_name, data_type, is_nullable, column_default
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'AITool'
         ORDER BY ordinal_position`
    )
    console.log('\nCurrent AITool columns:')
    for (const c of colsRes.rows) {
        console.log(`  ${c.column_name} | ${c.data_type} | nullable=${c.is_nullable} | default=${c.column_default}`)
    }

    const pkRes = await query(
        `SELECT tc.constraint_name, kcu.column_name
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu
           ON tc.constraint_name = kcu.constraint_name
          AND kcu.table_schema = tc.table_schema
         WHERE tc.table_schema = 'public' AND tc.table_name = 'AITool' AND tc.constraint_type = 'PRIMARY KEY'
         ORDER BY kcu.ordinal_position`
    )
    console.log('\nAITool primary key:')
    console.log(' ', pkRes.rows.length ? pkRes.rows.map(r => r.column_name).join(', ') : '(none)')

    // ---- Schema changes (idempotent) ----
    // Ensure all columns used by the insertion modal exist (idempotent)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "type" text;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "webUrl" text;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "launchUrl" text;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "downloadUrl" text;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "iconName" text;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "href" text;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "description" text;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "color" text;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "createdAt" timestamptz;`)
    await query(`ALTER TABLE "AITool" ADD COLUMN IF NOT EXISTS "updatedAt" timestamptz;`)
    console.log('\nEnsured columns: type, webUrl, launchUrl, downloadUrl, iconName, href, description, color, createdAt, updatedAt (IF NOT EXISTS)')

    // ---- Backfill type for existing rows ----
    await query(
        `UPDATE "AITool"
          SET "type" = CASE
                         WHEN ("href" IS NOT NULL AND "href" LIKE 'http%') THEN 'external'
                         ELSE 'web'
                       END
         WHERE "type" IS NULL OR "type" = ''`
    )
    // ---- Backfill webUrl from href where appropriate (preserve existing webUrl if present) ----
    await query(
        `UPDATE "AITool"
          SET "webUrl" = "href"
         WHERE ("webUrl" IS NULL OR "webUrl" = '') AND ("href" IS NOT NULL AND "href" LIKE 'http%')`
    )

    const updated = await query(
        `SELECT COUNT(*)::int AS n FROM "AITool" WHERE "type" IS NULL OR "type" = ''`
    )
    console.log(`Backfilled type for existing rows. Rows still missing type: ${updated.rows[0].n}`)

    // ---- Default for future inserts ----
    await query(`ALTER TABLE "AITool" ALTER COLUMN "type" SET DEFAULT 'web';`)
    console.log("Set default value for type -> 'web'")

    // ---- Seed Claude Desktop (idempotent) ----
    // id is the primary key -> ON CONFLICT (id) is safe.
    await query(
        `INSERT INTO "AITool"
           ("id", "name", "description", "color", "href", "iconName", "type", "launchUrl", "downloadUrl", "createdAt", "updatedAt")
         VALUES
           ('claude-desktop', 'Claude Desktop', 'Claude desktop application', 'bg-indigo-500', '', 'default', 'desktop', NULL, 'https://claude.ai/download', now(), now())
         ON CONFLICT ("id") DO UPDATE SET
           "name"        = EXCLUDED."name",
           "description" = EXCLUDED."description",
           "color"       = EXCLUDED."color",
           "iconName"    = EXCLUDED."iconName",
           "type"        = EXCLUDED."type",
           "launchUrl"   = EXCLUDED."launchUrl",
           "downloadUrl" = EXCLUDED."downloadUrl",
           "updatedAt"   = now()`
    )
    console.log('\nSeeded desktop tool: Claude Desktop (type=desktop, launchUrl=NULL, downloadUrl=https://claude.ai/download)')

    // ---- Verify final state ----
    console.log('\nAITool rows after migration:')
    const afterRes = await query(
        `SELECT "id", "name", "description", "color", "type", "href", "webUrl", "launchUrl", "downloadUrl", "iconName", "createdAt", "updatedAt"
         FROM "AITool" ORDER BY "name"`
    )
    for (const r of afterRes.rows) {
        console.log(`  id=${r.id} | name=${r.name} | description=${r.description} | color=${r.color} | type=${r.type} | href=${r.href} | webUrl=${r.webUrl} | launchUrl=${r.launchUrl} | downloadUrl=${r.downloadUrl} | icon=${r.iconName} | createdAt=${r.createdat} | updatedAt=${r.updatedat}`)
    }

    await client.end()
    console.log('\nMigration complete.')
}

run().catch(async (err) => {
    console.error('Migration failed:', err)
    try { await client.end() } catch {}
    process.exit(1)
})
