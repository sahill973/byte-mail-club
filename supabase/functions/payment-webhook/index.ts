import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const functionName = "payment-webhook";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const keyId = Deno.env.get("RAZORPAY_KEY_ID");
const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Handle Razorpay server-to-server webhook (signature verification)
    const signature = req.headers.get("X-Razorpay-Signature");
    if (signature && webhookSecret) {
      const body = await req.text();

      const crypto = globalThis.crypto;
      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(webhookSecret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const expected = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
      const expectedHex = Array.from(new Uint8Array(expected))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      if (!timingSafeEqual(expectedHex, signature)) {
        console.error(`[${functionName}] Invalid webhook signature`);
        return Response.json({ error: "Invalid signature" }, { status: 401, headers: corsHeaders });
      }

      const payload = JSON.parse(body);
      const event = payload.event;

      if (event === "payment.captured") {
        await handlePaymentCaptured(supabase, payload);
      }

      return Response.json({ status: "ok" }, { headers: corsHeaders });
    }

    // Handle frontend API requests (JSON body)
    const body = await req.json();
    const { action } = body;

    if (action === "create_order") {
      return await handleCreateOrder(body, supabase);
    }

    if (action === "verify_payment") {
      return await handleVerifyPayment(body, supabase);
    }

    return Response.json({ error: "Unknown action" }, { status: 400, headers: corsHeaders });
  } catch (error) {
    console.error(`[${functionName}] Error:`, error);
    return Response.json({ error: "Request processing failed" }, { status: 500, headers: corsHeaders });
  }
});

async function handleCreateOrder(body: any, supabase: any) {
  if (!keyId || !keySecret) {
    console.error(`[${functionName}] Razorpay keys not configured`);
    return Response.json({ error: "Payment gateway not configured" }, { status: 500, headers: corsHeaders });
  }

  const { amount, planMonths, customerDetails, startEditionId } = body;

  if (!amount || !planMonths) {
    return Response.json({ error: "Missing required fields" }, { status: 400, headers: corsHeaders });
  }

  try {
    const razorpayOrder = {
      amount,
      currency: "INR",
      receipt: `receipt_${Date.now()}`,
      notes: {
        customer_name: customerDetails?.customer_name || "",
        mobile_number: customerDetails?.mobile_number || "",
        email: customerDetails?.email || "",
        house_flat: customerDetails?.house_flat || "",
        building_street: customerDetails?.building_street || "",
        area: customerDetails?.area || "",
        city: customerDetails?.city || "",
        state: customerDetails?.state || "",
        pin_code: customerDetails?.pin_code || "",
        plan_months: String(planMonths),
        start_edition_id: startEditionId || "",
      },
    };

    const auth = btoa(`${keyId}:${keySecret}`);
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify(razorpayOrder),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[${functionName}] Razorpay order creation failed:`, errorText);
      return Response.json({ error: "Failed to create payment order" }, { status: 500, headers: corsHeaders });
    }

    const order = await response.json();
    console.log(`[${functionName}] Razorpay order created: ${order.id}`);
    return Response.json({ order_id: order.id, amount: order.amount, currency: order.currency }, { headers: corsHeaders });
  } catch (error) {
    console.error(`[${functionName}] Create order error:`, error);
    return Response.json({ error: "Failed to create payment order" }, { status: 500, headers: corsHeaders });
  }
}

async function handleVerifyPayment(body: any, supabase: any) {
  const { paymentId, orderId, signature, customerDetails, planMonths, startEditionId, amount } = body;

  if (!paymentId || !orderId || !signature) {
    return Response.json({ error: "Missing payment details" }, { status: 400, headers: corsHeaders });
  }

  // Check idempotency
  const { data: existingOrder } = await supabase
    .from("orders")
    .select("id, payment_status")
    .eq("razorpay_order_id", orderId)
    .maybeSingle();

  if (existingOrder?.payment_status === "paid") {
    return Response.json({ status: "already_processed", order_id: existingOrder.id }, { headers: corsHeaders });
  }

  // Generate order number
  const orderNumber = `BMC-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  // Create order record
  const { data: orderData, error: orderError } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      customer_name: customerDetails?.customer_name || "Customer",
      mobile_number: customerDetails?.mobile_number || "",
      email: customerDetails?.email || "",
      house_flat: customerDetails?.house_flat || "",
      building_street: customerDetails?.building_street || "",
      area: customerDetails?.area || "",
      city: customerDetails?.city || "",
      state: customerDetails?.state || "",
      pin_code: customerDetails?.pin_code || "",
      plan_months: planMonths || 1,
      amount_paise: amount || 0,
      start_edition_id: startEditionId,
      payment_status: "paid",
      dispatch_status: "pending",
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    })
    .select()
    .maybeSingle();

  if (orderError) {
    console.error(`[${functionName}] Order creation failed:`, orderError);
    return Response.json({ error: "Failed to create order" }, { status: 500, headers: corsHeaders });
  }

  // Create subscription record linked to the order
  const { error: subError } = await supabase
    .from("subscriptions")
    .insert({
      order_id: orderData.id,
      duration_months: planMonths || 1,
      starting_edition_id: startEditionId,
      ending_edition_id: startEditionId,
      total_editions: planMonths || 1,
      editions_dispatched: 0,
      remaining_editions: planMonths || 1,
      status: "Upcoming",
    });

  if (subError) {
    console.error(`[${functionName}] Subscription creation failed:`, subError);
  }

  console.log(`[${functionName}] Order and subscription created: ${orderData.id}`);
  return Response.json({ status: "success", order_id: orderData.id, order_number: orderNumber }, { headers: corsHeaders });
}

async function handlePaymentCaptured(supabase: any, payload: any) {
  const payment = payload.payload.payment.entity;
  const paymentId = payment.id;
  const orderId = payment.order_id;
  const amount = payment.amount;
  const notes = payment.notes || {};

  console.log(`[${functionName}] Payment captured: ${paymentId}, order: ${orderId}`);

  // Check idempotency
  const { data: existingOrder } = await supabase
    .from("orders")
    .select("id, payment_status")
    .eq("razorpay_order_id", orderId)
    .maybeSingle();

  if (existingOrder?.payment_status === "paid") {
    console.log(`[${functionName}] Order already processed: ${orderId}`);
    return;
  }

  const orderNumber = `BMC-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const { data: orderData, error: orderError } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      customer_name: notes.customer_name || "Customer",
      mobile_number: notes.mobile_number || "",
      email: notes.email || "",
      house_flat: notes.house_flat || "",
      building_street: notes.building_street || "",
      area: notes.area || "",
      city: notes.city || "",
      state: notes.state || "",
      pin_code: notes.pin_code || "",
      plan_months: Number(notes.plan_months) || 1,
      amount_paise: amount,
      start_edition_id: notes.start_edition_id,
      payment_status: "paid",
      dispatch_status: "pending",
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: "",
    })
    .select()
    .maybeSingle();

  if (orderError) {
    console.error(`[${functionName}] Order creation failed:`, orderError);
    return;
  }

  await supabase
    .from("subscriptions")
    .insert({
      order_id: orderData.id,
      duration_months: Number(notes.plan_months) || 1,
      starting_edition_id: notes.start_edition_id,
      ending_edition_id: notes.start_edition_id,
      total_editions: Number(notes.plan_months) || 1,
      editions_dispatched: 0,
      remaining_editions: Number(notes.plan_months) || 1,
      status: "Upcoming",
    });

  console.log(`[${functionName}] Order and subscription created via webhook: ${orderData.id}`);
}
