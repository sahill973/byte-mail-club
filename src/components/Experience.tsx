import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Instagram } from "lucide-react";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, POSTS } from "@/data/social";

export function Effects() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { (e.target as HTMLElement).dataset.reveal = "in"; seen.unobserve(e.target); }
    }), { threshold: 0.12 });
    document.querySelectorAll<HTMLElement>(".inside-item, .intro-grid, .next-letter, .prompt-desk, .insta, .story-columns, .help-layout").forEach((el) => {
      el.dataset.reveal = "wait";
      seen.observe(el);
    });
    return () => seen.disconnect();
  }, [pathname]);

  useEffect(() => {
    if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let last: HTMLElement | null = null;
    const move = (e: PointerEvent) => {
      const el = (e.target as Element).closest<HTMLElement>(".inside-item, .post, .showcase-tilt");
      if (last && last !== el) last.style.transform = "";
      last = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.transform = `perspective(700px) rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 9}deg) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 9}deg)`;
    };
    document.addEventListener("pointermove", move);
    return () => document.removeEventListener("pointermove", move);
  }, []);
  return null;
}

const contents = [
  ["/product-letter.jpeg", "A personal letter"],
  ["/product-art-print.jpeg", "Art prints"],
  ["/product-booklet.jpeg", "Activity booklet"],
  ["/product-art-print-cup.jpeg", "Something to keep"],
  ["/product-art-print-city.jpeg", "Something to pin up"],
];

export function Envelope() {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(0);
  return <div className={open ? "envelope open" : "envelope"}>
    <div className="env-stage">
      {contents.map(([src, label], i) => <button key={src} className={picked === i ? "env-item picked" : "env-item"} style={{ "--i": i - 2 } as React.CSSProperties} onClick={() => setPicked(i)} tabIndex={open ? 0 : -1} aria-label={label}><img src={src} alt={label}/></button>)}
      <button className="env-front" onClick={() => setOpen(!open)} aria-expanded={open}>
        <img src="/psych-mail-postmark-logo.jpeg" alt=""/><span>{open ? "Tuck it back in" : "Open your mail"}</span>
      </button>
    </div>
    <p aria-live="polite">{open ? contents[picked][1] : "Tap the envelope to peek inside."}</p>
  </div>;
}

const prompts = [
  "What felt a little lighter this week than you expected?",
  "Name one thing you can see that you usually walk past.",
  "What would you tell a friend who had your kind of day?",
  "Which feeling has been waiting for your attention?",
  "What is one thing you are allowed to leave unfinished tonight?",
  "When did you last lose track of time, and what were you doing?",
];

export function PromptDesk() {
  const [n, setN] = useState(-1);
  return <section className="prompt-desk">
    <div><h2>Take a minute<br/>before you go.</h2><p>Draw a card and sit with the question. Nothing you think here is saved or sent.</p></div>
    <button className="prompt-card" onClick={() => setN((n + 1) % prompts.length)}>
      <span key={n} aria-live="polite">{n < 0 ? "Draw a card" : prompts[n]}</span>
      <small>{n < 0 ? "Tap to begin" : "Tap for another"}</small>
    </button>
  </section>;
}

export function InstagramProfile() {
  return <section className="insta">
    <header>
      <img src="/psych-mail-stamp-logo.jpeg" alt=""/>
      <div><h2>{INSTAGRAM_HANDLE}</h2><p>Psych Mail Club on Instagram</p></div>
      <a className="button-primary" href={INSTAGRAM_URL} target="_blank" rel="noreferrer"><Instagram size={16}/> Follow</a>
    </header>
    <h3>Latest posts</h3>
    <div className="posts">{POSTS.map((p) => <a className="post" key={p.image} href={p.url} target="_blank" rel="noreferrer"><img src={p.image} alt={p.caption} loading="lazy"/><span>{p.caption}</span></a>)}</div>
  </section>;
}
