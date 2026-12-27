import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/database.types'
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/env'

export const supabaseBrowser = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY)
