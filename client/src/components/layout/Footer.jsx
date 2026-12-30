// Added by apply-theme.mjs (sevasphere-theme-footer). Safe to edit.
import { Link } from "react-router-dom";

const BRAND = "SevaSphere";
const explore = [["Home", "/"], ["About", "/about"], ["How it works", "/how-it-works"], ["Causes", "/causes"], ["NGOs", "/ngos"]];
const involved = [["Impact", "/impact"], ["Stories", "/stories"], ["Log in", "/login"], ["Get started", "/signup"]];
const legal = [["Privacy Policy", "/privacy"], ["Terms of Service", "/terms"], ["Refund Policy", "/refund-policy"], ["Contact", "/contact"]];

function Column({ title, links }) {
  return (
    <nav aria-label={title}>
      <h3 className="text-sm font-bold uppercase tracking-widest text-gold">{title}</h3>
      <ul className="mt-4 space-y-3 text-sm text-white/80">
        {links.map(([label, to]) => (
          <li key={label}><Link to={to} className="transition hover:text-gold">{label}</Link></li>
        ))}
      </ul>
    </nav>
  );
}

export default function Footer() {
  return (
    <footer className="bg-forest text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-10">
        <div>
          <Link
            to="/"
            className="inline-flex items-center rounded-2xl bg-white px-4 py-2 shadow-sm transition hover:opacity-95"
          >
            <div className="flex h-10 w-44 items-center overflow-hidden sm:h-11 sm:w-48">
              <img
                src="/images/Sevasphere-logo.png"
                alt="SevaSphere"
                className="w-full max-w-none scale-110 object-cover object-center"
              />
            </div>
          </Link>
          <p className="mt-4 max-w-md text-sm leading-7 text-white/70">
            Donors set the rules, an AI agent explains its choices, and every rupee is traceable. Giving to verified NGOs, with impact you can follow.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/signup" className="rounded-full bg-gold px-6 py-3 text-sm font-semibold text-charcoal transition hover:bg-gold-light">Start giving</Link>
            <Link to="/ngos" className="rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Browse NGOs</Link>
          </div>
        </div>
        <Column title="Explore" links={explore} />
        <Column title="Get involved" links={involved} />
        <Column title="Legal" links={legal} />
      </div>
      <div className="border-t border-white/10 bg-[#073B2E] px-6 py-4 text-xs text-white/70">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left lg:px-4">
          <p>© {new Date().getFullYear()} {BRAND}. Giving with purpose.</p>
          <p className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-white/75">
            Demo mode: INR wallet is simulated · PayPal runs in Sandbox
          </p>
        </div>
      </div>
    </footer>
  );
}
