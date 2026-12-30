import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Copy, ExternalLink } from "lucide-react";

const FORM = "https://docs.google.com/forms/d/e/1FAIpQLSfkFBmmYKIHx2BX1ApgTciWziPOt60FYXfHWHGZBYH2ak0t2A/viewform";
const plans: Record<number, number> = { 1: 249, 3: 699, 6: 1349, 12: 2499 };
const money = (v: number) => `₹${v.toLocaleString("en-IN")}`;

export default function Checkout() {
  const requested = Number(useLocation().state?.months);
  const [months, setMonths] = useState(plans[requested] ? requested : 1);
  const [copied, setCopied] = useState("");
  const summary = `Psych Mail Club, ${months} month${months > 1 ? "s" : ""}, ${money(plans[months])}`;
  const copy = () => navigator.clipboard.writeText(summary).then(() => setCopied(summary), () => setCopied(""));

  return <main className="checkout-page">
    <header className="checkout-header">
      <Link to="/" className="checkout-brand"><img src="/psych-mail-postmark-logo.jpeg" alt=""/><span>PSYCH MAIL CLUB<small>THE POST OFFICE</small></span></Link>
    </header>
    <div className="order">
      <h1>Order your letter</h1>
      <section>
        <Link to="/this-months-mail" className="text-link"><ArrowLeft size={15}/> Back to this month’s mail</Link>
        <h2>Choose your plan</h2>
        <div className="plans">{Object.entries(plans).map(([m, price]) => <button key={m} aria-pressed={months === Number(m)} onClick={() => setMonths(Number(m))}><b>{money(price)}</b>{m} month{m === "1" ? "" : "s"}</button>)}</div>
        <p className="total"><span>{months} month{months > 1 ? "s" : ""}</span><span>{money(plans[months])}</span></p>
        <ol>
          <li>In the form, pay exactly {money(plans[months])} using its QR code.</li>
          <li>Add your address, UTR number and payment screenshot.</li>
          <li>Submit. Your order is confirmed after we check the payment.</li>
        </ol>
        <p>Prepaid, no auto-renewal. Shipping included. Orders can’t be cancelled or refunded after payment.</p>
        <button className="button-outline" onClick={copy}><Copy size={15}/> {copied === summary ? "Copied" : "Copy order details"}</button>
      </section>
      <section>
        <a className="button-primary" href={`${FORM}?usp=dialog`} target="_blank" rel="noreferrer">Open order form <ExternalLink size={15}/></a>
        <p>If the form below asks you to sign in or stays blank, use the button above.</p>
        <iframe src={`${FORM}?embedded=true`} title="Psych Mail Club order and payment form"/>
      </section>
    </div>
  </main>;
}
