import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Mail, PackageCheck, Stamp } from "lucide-react";

const formatDate = (value: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(value));
const money = (value: number) => `₹${(value / 100).toLocaleString("en-IN")}`;

export default function Confirmation() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as {
    orderNumber?: string;
    planMonths?: number;
    amount?: number;
    startingEdition?: { id: string; name: string; dispatchAt: string };
    firstDispatchAt?: string;
  } | undefined;

  const orderNumber = state?.orderNumber || "PMC-000000";
  const planMonths = state?.planMonths || 1;
  const amount = state?.amount || 0;
  const startingEdition = state?.startingEdition || { id: "", name: "Current Edition", dispatchAt: new Date().toISOString() };
  const firstDispatchAt = state?.firstDispatchAt || startingEdition.dispatchAt;

  return <main className="confirmation-page">
    <header className="confirmation-header">
      <Link to="/" className="confirmation-brand"><img src="/psych-mail-postmark-logo.jpeg" alt=""/><span>PSYCH MAIL CLUB<small>THE POST OFFICE</small></span></Link>
    </header>
    <div className="confirmation-wrap">
      <Link to="/" className="confirmation-back"><ArrowLeft size={15}/> Back to The Post Office</Link>
      <div className="confirmation-title">
        <p className="eyebrow">YOUR ORDER IS CONFIRMED</p>
        <h1>Thank you<br/><em>for choosing Psych Mail.</em></h1>
        <p>Your prepaid subscription has been activated. Your first letter is on its way.</p>
      </div>
      <div className="confirmation-layout">
        <section className="confirmation-card">
          <div className="confirmation-section-head"><span className="confirmation-step">01</span><div><h2>Order Summary</h2><p>Your prepaid subscription details</p></div></div>
          <div className="order-details">
            <div className="detail-row"><span>Order Number</span><b>{orderNumber}</b></div>
            <div className="detail-row"><span>Plan</span><b>{planMonths} prepaid edition{planMonths > 1 ? "s" : ""}</b></div>
            <div className="detail-row"><span>Amount Paid</span><b>{money(amount)}</b></div>
            <div className="detail-row"><span>Starting Edition</span><b>{startingEdition.name}</b></div>
            <div className="detail-row"><span>First Dispatch</span><b>{formatDate(firstDispatchAt)}</b></div>
            <div className="detail-row"><span>Delivery</span><b>India Post Speed Post</b></div>
            <div className="detail-row"><span>Payment Status</span><b style={{ color: "#68765b" }}>Paid</b></div>
          </div>
          <div className="confirmation-note"><Stamp size={19}/><p>Your subscription is prepaid and will not auto-renew. You’ll receive {planMonths} edition{planMonths > 1 ? "s" : ""}, starting with {startingEdition.name}.</p></div>
          <div className="confirmation-actions">
            <Link to="/" className="button-primary">Return to The Post Office <ArrowRight size={16}/></Link>
            <Link to="/help-desk" className="button-outline">Visit Help Desk</Link>
          </div>
        </section>
      </div>
    </div>
    <footer className="confirmation-footer"><span>PSYCH MAIL CLUB · THOUGHTFULLY SENT FROM INDIA</span></footer>
  </main>;
}