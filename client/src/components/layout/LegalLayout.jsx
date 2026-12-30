import { Link } from "react-router-dom";
import Navbar from "./Navbar.jsx";
import Footer from "./Footer.jsx";

export default function LegalLayout({ eyebrow, title, subtitle, lastUpdated, children }) {
  return (
    <div className="min-h-screen bg-ivory">
      <Navbar />

      <section className="bg-forest px-6 py-16 text-white sm:py-20">
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
            {eyebrow}
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-white/80">
            {subtitle}
          </p>
          {lastUpdated && (
            <p className="mt-5 text-xs text-white/60">
              Last updated: {lastUpdated}
            </p>
          )}
        </div>
      </section>

      <main className="mx-auto max-w-4xl px-6 py-12 sm:py-16">
        <article className="surface-card space-y-8 p-6 text-sm leading-7 text-charcoal/85 sm:p-10 sm:text-base">
          {children}

          <div className="border-t border-border pt-6 text-sm text-[#5E6460]">
            Have questions about this policy?{" "}
            <Link to="/contact" className="font-semibold text-forest underline hover:text-gold-dark">
              Contact the SevaSphere team
            </Link>
            .
          </div>
        </article>
      </main>

      <Footer />
    </div>
  );
}
