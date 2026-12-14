import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const functionName = "purchase-quote";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const planPrices: Record<number, number> = { 1: 24900, 3: 69900, 6: 134900, 12: 249900 };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  try {
    const body = await req.json();
    const months = Number(body?.months);
    if (!(months in planPrices)) {
      return Response.json({ error: "Choose a 1, 3, 6, or 12 month prepaid plan." }, { status: 400, headers: corsHeaders });
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data, error } = await supabase.from("editions")
      .select("id,name,theme,opens_at,closes_at,dispatch_at,is_previous,availability,published")
      .eq("is_previous", false)
      .order("opens_at", { ascending: true });
    if (error) throw error;

    const now = new Date();
    const editions = data ?? [];
    const current = editions.find((edition) => edition.published && new Date(edition.opens_at) <= now && now <= new Date(edition.closes_at));
    const start = current ?? editions.find((edition) => new Date(edition.opens_at) > now && new Date(edition.dispatch_at) > now);
    if (!start) return Response.json({ error: "No current or next edition has been scheduled yet." }, { status: 409, headers: corsHeaders });

    const quote = {
      planMonths: months,
      amountPaise: planPrices[months],
      amountRupees: planPrices[months] / 100,
      startsWithCurrentEdition: Boolean(current),
      startingEdition: { id: start.id, name: start.name, dispatchAt: start.dispatch_at },
      firstDispatchAt: start.dispatch_at,
      totalEditions: months,
      autoRenewal: false,
    };
    return Response.json(quote, { headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(`[${functionName}] quote failed`, { error: String(error) });
    return Response.json({ error: "Unable to prepare a purchase quote." }, { status: 500, headers: corsHeaders });
  }
});
