import { createClient } from '@supabase/supabase-js'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

// 1. Get actual rows to see column names present
const { data: tools, error: toolsError } = await supabase
    .from('AITool')
    .select('*')
    .limit(2)

if (toolsError) {
    console.error('AITool select error:', toolsError.message)
} else {
    console.log('AITool sample rows:')
    if (tools && tools.length > 0) {
        tools.forEach((t) => {
            console.log('  columns:', Object.keys(t).join(', '))
            console.log('  values:', JSON.stringify(t))
        })
    } else {
        console.log('  (no rows) - columns unknown from data; trying information_schema')
    }
}

// 2. Try information_schema.columns via postgrest (works if exposed)
const { data: cols, error: colsError } = await supabase
    .from('information_schema.columns')
    .select('column_name(data_type, is_nullable, column_default)')
    .eq('table_schema', 'public')
    .eq('table_name', 'AITool')
    .order('ordinal_position', { ascending: true })

if (colsError) {
    console.log('information_schema query error:', colsError.message)
} else {
    console.log('AITool schema columns:')
    ;(cols || []).forEach((c) => {
        console.log(`  ${c.column_name} | ${c.data_type} | nullable=${c.is_nullable} | default=${c.column_default}`)
    })
}

// 3. Check for a generic sql RPC availability (supabase edge rpc)
const { error: rpcError } = await supabase.rpc('sql', { query: 'select 1' })
if (rpcError) {
    console.log('rpc(sql) not available:', rpcError.message)
} else {
    console.log('rpc(sql) IS available')
}
