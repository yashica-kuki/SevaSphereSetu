import LegalLayout from "../components/layout/LegalLayout.jsx";

export default function Privacy() {
  return (
    <LegalLayout
      eyebrow="Legal"
      title="Privacy Policy"
      subtitle="How SevaSphere collects, stores, protects, and uses personal and organization data."
      lastUpdated="December 2026"
    >
      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          1. Information We Collect
        </h2>
        <p className="mt-2">
          We collect account information you provide during registration (such as name, email,
          phone number, and city/state), donor giving preferences and authorization policies,
          wallet ledger records, and payment references returned by our payment providers
          (Razorpay for INR donations and PayPal for separate USD sandbox payments).
        </p>
        <p className="mt-2">
          Partner NGOs submit organization details, public branding (logos and descriptions),
          regulatory credentials (such as Registration Number, NGO Darpan ID, 12A/80G status,
          or CSR-1 number), impact reports, and private KYC verification documents.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          2. How We Store &amp; Protect Files
        </h2>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            <strong>Public Media:</strong> NGO logos and published impact report photos are
            stored securely on Cloudinary and delivered over HTTPS.
          </li>
          <li>
            <strong>Private KYC Documents:</strong> Sensitive NGO verification files (such as
            PAN cards, bank proof, and registration certificates) are stored in a private
            Supabase Storage bucket and accessed exclusively by authorized administrators via
            short-lived signed URLs.
          </li>
          <li>
            <strong>Payments:</strong> SevaSphere never stores your raw card, UPI PIN, or net
            banking credentials. Payment verification uses server-side cryptographic signatures.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          3. Donor Privacy &amp; Anonymous Giving
        </h2>
        <p className="mt-2">
          When you enable anonymous giving, partner NGOs see your contribution as{" "}
          <strong>Anonymous</strong> without your name or contact details. Platform audit logs
          remain restricted to authorized administrators for compliance and security.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          4. AI-Assisted Features
        </h2>
        <p className="mt-2">
          Our optional Gemini language assistant helps interpret your stated cause preferences
          and summarize committed donations. It never receives your payment credentials, wallet
          balances, or private KYC documents, and never decides monetary amounts or eligibility.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          5. Your Rights
        </h2>
        <p className="mt-2">
          You may update your profile, pause or revoke automated giving authorizations at any
          time, or request access or deletion of eligible personal data by contacting our
          support team. Financial ledger and audit records may be retained as required by
          applicable Indian tax and regulatory law.
        </p>
      </section>
    </LegalLayout>
  );
}
