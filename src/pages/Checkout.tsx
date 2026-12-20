import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Mail, PackageCheck, ShieldCheck, Stamp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

const planPrices: Record<number, number> = { 1: 24900, 3: 69900, 6: 134900, 12: 249900 };
type Quote = { planMonths:number; amountPaise:number; startingEdition:{id:string;name:string;dispatchAt:string}; firstDispatchAt:string };
const formatDate = (value:string) => new Intl.DateTimeFormat("en-IN", { dateStyle:"long", timeZone:"Asia/Kolkata" }).format(new Date(value));
const money = (value:number) => `₹${(value / 100).toLocaleString("en-IN")}`;

const RAZORPAY_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const requestedMonths = Number(location.state?.months);
  const months = planPrices[requestedMonths] ? requestedMonths : 1;
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [isPaymentProcessing, setIsPaymentProcessing] = useState(false);
  const [razorpayLoaded, setRazorpayLoaded] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  // Form data state (held until payment succeeds)
  const [formData, setFormData] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    supabase.functions.invoke("purchase-quote", { body: { months } }).then(({ data, error }) => {
      if (!active) return;
      if (error) setError("We couldn’t refresh your edition details. Please try again.");
      else if (data?.error) setError(data.error);
      else setQuote(data as Quote);
      setLoading(false);
    });
    return () => { active = false; };
  }, [months]);

  // Load Razorpay SDK
  useEffect(() => {
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => setRazorpayLoaded(true);
    script.onerror = () => setPaymentError("Failed to load payment gateway. Please try again.");
    document.head.appendChild(script);
    return () => {
      document.head.removeChild(script);
    };
  }, []);

  async function refreshQuote() {
    setLoading(true);
    setError("");
    const { data, error } = await supabase.functions.invoke("purchase-quote", { body: { months } });
    if (error) setError("We couldn’t refresh your edition details. Please try again.");
    else if (data?.error) setError(data.error);
    else setQuote(data as Quote);
    setLoading(false);
  }

  function keepOnPage(event: FormEvent) {
    event.preventDefault();
  }

  function getFormData(): Record<string, string> {
    const form = document.querySelector(".address-form");
    if (!form) return {};
    const data: Record<string, string> = {};
    const inputs = form.querySelectorAll("input[name]");
    inputs.forEach((input) => {
      const el = input as HTMLInputElement;
      data[el.name] = el.value;
    });
    return data;
  }

  async function handlePayNow() {
    if (!accepted) {
      setPaymentError("Please acknowledge the cancellation and refund policy before proceeding.");
      return;
    }

    const data = getFormData();
    const requiredFields = ["name", "mobile", "email", "house_flat", "building_street", "area", "city", "state", "pin_code"];
    for (const field of requiredFields) {
      if (!data[field]?.trim()) {
        setPaymentError("Please fill in all required fields.");
        return;
      }
    }

    if (!quote) {
      setPaymentError("Quote not available. Please refresh and try again.");
      return;
    }

    if (!razorpayLoaded) {
      setPaymentError("Payment gateway is still loading. Please wait a moment.");
      return;
    }

    setIsPaymentProcessing(true);
    setPaymentError("");

    try {
      // Step 1: Create Razorpay order via the webhook edge function
      const { data: orderData, error: orderError } = await supabase.functions.invoke("payment-webhook", {
        body: {
          action: "create_order",
          amount: quote.amountPaise,
          planMonths: quote.planMonths,
          customerDetails: {
            customer_name: data.name,
            mobile_number: data.mobile,
            email: data.email,
            house_flat: data.house_flat,
            building_street: data.building_street,
            area: data.area,
            city: data.city,
            state: data.state,
            pin_code: data.pin_code,
          },
          startEditionId: quote.startingEdition.id,
        },
      });

      if (orderError) {
        setPaymentError("Failed to create payment order. Please try again.");
        setIsPaymentProcessing(false);
        return;
      }

      const razorpayOrderId = orderData?.order_id;
      if (!razorpayOrderId) {
        setPaymentError("Invalid response from payment gateway.");
        setIsPaymentProcessing(false);
        return;
      }

      // Step 2: Open Razorpay Checkout
      const options: Record<string, unknown> = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID || "",
        amount: quote.amountPaise,
        currency: "INR",
        name: "Psych Mail Club",
        description: `${quote.planMonths} month prepaid subscription`,
        order_id: razorpayOrderId,
        handler: async (response: RazorpayResponse) => {
          try {
            // Step 3: Send payment details to webhook for verification
            const { data: verifyData, error: verifyError } = await supabase.functions.invoke("payment-webhook", {
              body: {
                action: "verify_payment",
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id,
                signature: response.razorpay_signature,
                customerDetails: {
                  customer_name: data.name,
                  mobile_number: data.mobile,
                  email: data.email,
                  house_flat: data.house_flat,
                  building_street: data.building_street,
                  area: data.area,
                  city: data.city,
                  state: data.state,
                  pin_code: data.pin_code,
                },
                planMonths: quote.planMonths,
                startEditionId: quote.startingEdition.id,
                amount: quote.amountPaise,
              },
            });

            if (verifyError) {
              setPaymentError("Payment verification failed. Please contact support.");
              setIsPaymentProcessing(false);
              return;
            }

            if (verifyData?.status === "already_processed") {
              navigate("/confirmation", {
                state: {
                  orderNumber: verifyData?.order_number,
                  planMonths: quote.planMonths,
                  amount: quote.amountPaise,
                  startingEdition: quote.startingEdition,
                  firstDispatchAt: quote.firstDispatchAt,
                },
              });
              return;
            }

            if (verifyData?.status === "success") {
              navigate("/confirmation", {
                state: {
                  orderNumber: verifyData?.order_number,
                  planMonths: quote.planMonths,
                  amount: quote.amountPaise,
                  startingEdition: quote.startingEdition,
                  firstDispatchAt: quote.firstDispatchAt,
                },
              });
              return;
            }

            setPaymentError("Payment verification failed. Please contact support.");
            setIsPaymentProcessing(false);
          } catch (err) {
            setPaymentError("An unexpected error occurred during verification.");
            setIsPaymentProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsPaymentProcessing(false);
            setPaymentError("Payment was cancelled. No order was created.");
          },
        },
        notes: {
          customer_name: data.name,
          mobile_number: data.mobile,
          email: data.email,
          plan_months: String(quote.planMonths),
          start_edition_id: quote.startingEdition.id,
        },
        theme: {
          color: "#702b3f",
        },
      };

      const razorpay = new (window as unknown as { Razorpay: new (o: Record<string, unknown>) => { open: () => void } }).Razorpay(options);
      razorpay.open();
    } catch (err) {
      setPaymentError("Failed to initiate payment. Please try again.");
      setIsPaymentProcessing(false);
    } finally {
      setIsPaymentProcessing(false);
    }
  }

  return <main className="checkout-page">
    <header className="checkout-header">
      <Link to="/" className="checkout-brand"><img src="/psych-mail-postmark-logo.jpeg" alt=""/><span>PSYCH MAIL CLUB<small>THE POST OFFICE</small></span></Link>
      <span className="checkout-secure"><ShieldCheck size={15}/> CHECKOUT PREVIEW</span>
    </header>
    <div className="checkout-wrap">
      <Link to="/this-months-mail" className="checkout-back"><ArrowLeft size={15}/> Back to This Month’s Mail</Link>
      <div className="checkout-title"><p className="eyebrow">ONE THOUGHTFUL PARCEL AT A TIME</p><h1>Let’s get your<br/><em>letter on its way.</em></h1><p>Confirm your starting edition, then add the address for your post.</p></div>
      <div className="checkout-layout">
        <section className="checkout-form-card">
          <div className="checkout-section-head"><span className="checkout-step">01</span><div><h2>Where should we send it?</h2><p>Delivery across India via India Post Speed Post.</p></div></div>
          <form className="address-form" onSubmit={keepOnPage}>
            <label className="checkout-field full">FULL NAME<input name="name" autoComplete="name" placeholder="Name on the letterbox" required/></label>
            <label className="checkout-field">MOBILE NUMBER<input name="mobile" type="tel" autoComplete="tel-national" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10-digit mobile number" required/></label>
            <label className="checkout-field">EMAIL ADDRESS<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required/></label>
            <label className="checkout-field full">HOUSE / FLAT NUMBER<input name="house_flat" autoComplete="address-line1" placeholder="Flat, house, or unit number" required/></label>
            <label className="checkout-field full">BUILDING & STREET<input name="building_street" autoComplete="address-line2" placeholder="Building name and street" required/></label>
            <label className="checkout-field full">AREA / LOCALITY<input name="area" placeholder="Area or locality" required/></label>
            <label className="checkout-field">CITY<input name="city" autoComplete="address-level2" placeholder="City" required/></label>
            <label className="checkout-field">STATE<input name="state" autoComplete="address-level1" placeholder="State" required/></label>
            <label className="checkout-field">PIN CODE<input name="pin_code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" placeholder="6-digit PIN code" required/></label>
            <div className="checkout-policy full"><Stamp size={19}/><p>Orders cannot be cancelled after successful payment. Refunds are not offered. For exceptional concerns, contact us by email or Instagram; the final decision rests with the owner.</p></div>
            <label className="policy-check full"><input type="checkbox" checked={accepted} onChange={event=>setAccepted(event.target.checked)}/><span>I have read and acknowledge the cancellation and refund policy above.</span></label>
            {paymentError && <p className="checkout-not-sent" style={{ color: "#8b3f39", marginTop: "10px", textAlign: "center" }}>{paymentError}</p>}
            <button type="button" className={`button-primary checkout-pay ${isPaymentProcessing ? "opacity-50 cursor-not-allowed" : ""}`} onClick={handlePayNow} disabled={isPaymentProcessing}>
              {isPaymentProcessing ? "Processing payment…" : `Pay ${money(quote?.amountPaise || 0)} via Razorpay <ArrowRight size={16}/>`}
            </button>
            <p className="checkout-not-sent"><Mail size={14}/> Your address details are held securely and only saved after payment is verified.</p>
          </form>
        </section>
        <aside className="checkout-summary">
          <div className="summary-top"><span className="eyebrow">YOUR PSYCH MAIL PLAN</span><span className="summary-stamp"><PackageCheck size={17}/></span></div>
          {loading ? <p className="summary-loading">Refreshing your quote…</p> : quote ? <>
            <div className="summary-edition"><span>STARTING EDITION</span><h2>{quote.startingEdition.name}</h2><p>First mail dispatched on<br/><strong>{formatDate(quote.firstDispatchAt)}</strong></p></div>
            <div className="summary-line"><span>{quote.planMonths} prepaid edition{quote.planMonths > 1 ? "s" : ""}</span><b>{money(quote.amountPaise)}</b></div>
            <div className="summary-line"><span>Shipping · India Post Speed Post</span><b>Included</b></div>
            <div className="summary-total"><span>Total due</span><b>{money(quote.amountPaise)}</b></div>
            <p className="summary-renewal">Paid once, upfront. No automatic renewal or monthly deductions.</p>
          </> : <div className="summary-error"><p>{error || "A quote is not available right now."}</p><button onClick={refreshQuote}>Refresh quote</button></div>}
          {error && quote && <p className="summary-inline-error">{error}</p>}
          <div className="summary-foot"><ShieldCheck size={15}/><span>Your edition and dispatch date are checked against the current purchase window.</span></div>
        </aside>
      </div>
    </div>
    <footer className="checkout-footer"><span>PSYCH MAIL CLUB · THOUGHTFULLY SENT FROM INDIA</span><Link to="/help-desk">Questions? Visit the Help Desk</Link></footer>
  </main>;
}