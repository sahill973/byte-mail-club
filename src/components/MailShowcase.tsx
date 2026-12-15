import { ArrowDownRight, Stamp } from "lucide-react";

const photos = [
  { src: "/product-mail-package.jpeg", alt: "Psych Mail Club parcel wrapped in postal-print paper", label: "THE POSTAL WRAP", className: "showcase-parcel" },
  { src: "/product-booklet.jpeg", alt: "A folded Psych Mail activity booklet", label: "PAGES TO TURN", className: "showcase-booklet" },
  { src: "/product-letter.jpeg", alt: "A printed letter from Psych Mail Club", label: "A LETTER, JUST FOR YOU", className: "showcase-letter" },
  { src: "/product-art-print-lighthouse.jpeg", alt: "An illustrated lighthouse art print included among Psych Mail pieces", label: "ART TO KEEP", className: "showcase-art" },
];

export function MailShowcase() {
  return <section className="mail-showcase" aria-labelledby="mail-showcase-title">
    <div className="showcase-heading">
      <div><span className="showcase-kicker"><Stamp size={15}/> A CLOSER LOOK AT PSYCH MAIL</span><h2 id="mail-showcase-title">Made for the<br/><em>mailbox moment.</em></h2></div>
      <p>Real glimpses of Psych Mail pieces, paper, and packaging. Each monthly edition is its own little world, so the photographs below are examples—not a preview of this month’s surprises.</p>
    </div>
    <div className="showcase-grid">
      {photos.map((photo, index) => <figure className={`showcase-photo ${photo.className}`} key={photo.src}>
        <img src={photo.src} alt={photo.alt}/>
        <figcaption><span>0{index + 1} / {photo.label}</span><ArrowDownRight size={14}/></figcaption>
      </figure>)}
      <span className="showcase-roundel">REAL<br/>PSYCH MAIL<br/><b>✳</b></span>
    </div>
    <p className="showcase-footnote">A FEW OF THE THINGS THAT MAKE THE JOURNEY FROM OUR DESK TO YOUR DOOR.</p>
  </section>;
}