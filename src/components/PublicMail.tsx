import { useEffect, useState } from "react";
import { ArrowRight, Stamp } from "lucide-react";
import { MailShowcase } from "@/components/MailShowcase";
import { supabase } from "@/integrations/supabase/client";

type Edition = {
  id: string;
  name: string;
  theme: string;
  description: string;
  photo_urls: string[];
  opens_at: string;
  closes_at: string;
  dispatch_at: string;
  is_previous: boolean;
  availability: "available" | "sold_out" | "unavailable";
};

const plans = [
  { months: 1, price: 24900 },
  { months: 3, price: 69900 },
  { months: 6, price: 134900 },
  { months: 12, price: 249900 },
];
const date = (iso: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(iso));
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

type Quote = {
  startingEdition: { id: string; name: string; dispatchAt: string };
  firstDispatchAt: string;
  planMonths: number;
  amountPaise: number;
};

export function MonthlyMail() {
  const [edition, setEdition] = useState<Edition | null>(null);
  const [loading, setLoading] = useState(true);
  const [months, setMonths] = useState(1);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("editions").select("*").eq("published", true).eq("is_previous", false)
      .order("opens_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data, error }) => {
        if (error) setError("Edition details are temporarily unavailable.");
        else setEdition(data);
        setLoading(false);
      });
  }, []);

  async function prepareQuote() {
    setBusy(true);
    setError("");
    setQuote(null);
    const { data, error } = await supabase.functions.invoke("purchase-quote", { body: { months } });
    if (error) setError(error.message);
    else if (data?.error) setError(data.error);
    else setQuote(data as Quote);
    setBusy(false);
  }

  return <>
    <div className="inner-heading centered">
      <p className="eyebrow">A NEW EDITION, EACH MONTH · 03</p>
      <h1>There’s a little<br/><em>something in the post.</em></h1>
      <p>Meet the current edition. Future edition themes stay tucked away until their time comes.</p>
    </div>
    <MailShowcase />
    <div className="mail-placeholder-layout">
      <div className="live-edition-photo">
        {edition?.photo_urls?.[0]
          ? <img src={edition.photo_urls[0]} alt={edition.name}/>
          : <div className="live-photo-fallback"><span><Stamp/> BYTE MAIL CLUB</span></div>}
      </div>
      <div className="mail-card">
        <p className="eyebrow">THIS MONTH’S LETTER</p>
        {loading ? <p>Checking the current edition…</p> : edition ? <>
          <h2>{edition.name}<br/><em>{edition.theme}</em></h2>
          <p>{edition.description}</p>
          <div className="mail-info"><span>PURCHASE WINDOW</span><b>{date(edition.opens_at)} – {date(edition.closes_at)}</b></div>
          <div className="mail-info"><span>DISPATCH DATE</span><b>{date(edition.dispatch_at)}</b></div>
        </> : <>
          <h2>The next letter<br/><em>is being prepared.</em></h2>
          <p>No edition is published for customers yet. Check back when the next letter is ready.</p>
        </>}
        <div className="plan-picker">
          <label htmlFor="mail-plan">PREPAID SUBSCRIPTION</label>
          <select id="mail-plan" value={months} onChange={e => { setMonths(Number(e.target.value)); setQuote(null); }}>
            {plans.map(plan => <option key={plan.months} value={plan.months}>{plan.months} month{plan.months > 1 ? "s" : ""} · {rupees(plan.price)}</option>)}
          </select>
          <button className="button-primary" onClick={prepareQuote} disabled={busy || loading}>
            {busy ? "Preparing quote…" : "Check starting edition & dispatch"}<ArrowRight size={16}/>
          </button>
          <small>Prepaid once. No auto-renewal. No payment is collected here.</small>
        </div>
        {error && <p className="quote-error">{error}</p>}
        {quote && <div className="quote-result">
          <span className="eyebrow">YOUR SUBSCRIPTION QUOTE</span>
          <b>Starts with {quote.startingEdition.name}</b>
          <p>Your first mail is scheduled for dispatch on <strong>{date(quote.firstDispatchAt)}</strong>.</p>
          <span>{quote.planMonths} editions · {rupees(quote.amountPaise)} total · no automatic renewal</span>
        </div>}
      </div>
    </div>
    <section className="inside-teaser">
      <div><p className="eyebrow">NO SPOILERS, JUST THE GOOD-TO-KNOWS</p><h2>What’s inside<br/><em>the mail?</em></h2></div>
      <div><p>Every month’s surprises include a personal letter, art prints, psychology-based activities, mindful and fun activities, and small goodies.</p></div>
    </section>
  </>;
}

export function PreviousEditions() {
  const [editions, setEditions] = useState<Edition[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    supabase.from("editions").select("*").eq("published", true).eq("is_previous", true)
      .order("dispatch_at", { ascending: false })
      .then(({ data }) => { setEditions(data || []); setLoading(false); });
  }, []);
  return <>
    {loading ? <p className="empty-state">Loading the archive…</p> : editions.length ? <div className="archive-grid">
      {editions.map((edition, index) => <article className="archive-card" key={edition.id}>
        <div className={`archive-photo archive-real-photo tone-${index % 3}`}>
          {edition.photo_urls?.[0] ? <img src={edition.photo_urls[0]} alt={edition.name}/> : <span>BYTE MAIL CLUB · PAST EDITION</span>}
          <span className="archive-label">PAST EDITION</span>
        </div>
        <div className="archive-info">
          <span>{edition.theme}</span><h2>{edition.name}</h2><p>{edition.description}</p>
          <div className="availability"><span className="availability-dot"/>{edition.availability.replace("_", " ")}</div>
        </div>
      </article>)}
    </div> : <div className="empty-archive"><Stamp/><h2>The archive is being gathered.</h2><p>Previous editions will appear here once they’re added to the post room.</p></div>}
  </>;
}
