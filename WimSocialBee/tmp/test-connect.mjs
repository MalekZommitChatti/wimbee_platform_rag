import { createClient } from '@supabase/supabase-js'

async function testPg() {
    const pkg = await import('pg')
    const hosts = [
        'postgresql://postgres:taG4MhWOCMtG4N53@db.cjqwqcvtebxxwdoqutcv.supabase.co:5432/postgres',
        'postgresql://postgres.cjqwqcvtebxxwdoqutcv:taG4MhWOCMtG4N53@aws-1-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true',
        'postgresql://postgres:taG4MhWOCMtG4N53@aws-1-eu-central-1.pooler.supabase.com:5432/postgres',
    ]
    for (const cs of hosts) {
        try {
            const client = new pkg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } })
            await client.connect()
            const r = await client.query('select count(*)::int as n from "AITool"')
            console.log(`PG OK [${cs.split('@')[1]}] AITool count=${r.rows[0].n}`)
            await client.end()
        } catch (e) {
            console.log(`PG FAIL [${cs.split('@')[1]}] ${e.message}`)
        }
    }
}

async function testRest() {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
    const { data, error } = await sb.from('AITool').select('*').limit(1)
    if (error) { console.log('REST FAIL', error.message) }
    else { console.log('REST OK columns:', data && data[0] ? Object.keys(data[0]).join(', ') : 'empty/none') }
}

async function testMgmt() {
    const ref = 'cjqwqcvtebxxwdoqutcv'
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
    try {
        const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/sql`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: 'select count(*)::int as n from "AITool"' }),
        })
        const txt = await res.text()
        console.log(`MGMT ${res.status} ${txt.slice(0, 200)}`)
    } catch (e) {
        console.log('MGMT FAIL', e.message)
    }
}

await testPg()
await testRest()
await testMgmt()
