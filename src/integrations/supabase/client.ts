import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://nnoabhmtkmlisjmjhgfx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_dG-17bhS1lhC78-VQSNvQw_5fH7-3PT";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
