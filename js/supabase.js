import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://zbyuzosppqapyxnumocs.supabase.co";

const SUPABASE_KEY = "sb_publishable_htcUvZTr9SMkEExzBc4PUg_QIG_3UWJ";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);