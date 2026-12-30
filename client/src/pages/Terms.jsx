import LegalLayout from "../components/layout/LegalLayout.jsx";

export default function Terms() {
  return (
    <LegalLayout
      eyebrow="Legal"
      title="Terms of Service"
      subtitle="The rules and responsibilities governing donors, partner NGOs, and platform use on SevaSphere."
      lastUpdated="December 2026"
    >
      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          1. Platform Role
        </h2>
        <p className="mt-2">
          SevaSphere connects donors with verified non-governmental organizations (NGOs) and
          provides deterministic allocation tools so donors can control budgets, causes, and
          per-NGO limits. Every automated donation requires explicit prior donor authorization
          and can be paused or revoked at any time.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          2. Platform Fee &amp; Taxes
        </h2>
        <p className="mt-2">
          A <strong>10% platform fee</strong> (plus applicable taxes on the fee, such as 18%
          GST in India where configured) applies to donations processed through SevaSphere to
          cover verification, payment infrastructure, compliance, and platform operations.
        </p>
        <p className="mt-2">
          By default, the fee is deducted from the gross donation amount before settlement to
          the NGO. Donors may optionally elect to cover the platform fee on top so the partner
          NGO receives 100% of the intended gift amount.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          3. Partner NGO Obligations
        </h2>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            Provide accurate, genuine registration and KYC documentation (and valid 12A/80G,
            Darpan, or CSR-1 credentials where claimed).
          </li>
          <li>
            Use disbursed funds strictly for the stated charitable purposes and submit honest
            impact reports with supporting evidence.
          </li>
          <li>
            Maintain an active linked payout account where automated transfers (such as Razorpay
            Route) are enabled.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          4. Impact Reporting Labels
        </h2>
        <p className="mt-2">
          Impact reports published on SevaSphere are labelled as{" "}
          <strong>NGO-Reported</strong> unless explicitly marked as{" "}
          <strong>Admin-Reviewed</strong> or <strong>Independently Verified</strong>.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          5. Account Security &amp; Suspension
        </h2>
        <p className="mt-2">
          You are responsible for safeguarding your account credentials. SevaSphere may pause
          or suspend accounts suspected of fraud, misrepresentation, or policy violations,
          immediately preventing ineligible NGOs from receiving new allocations.
        </p>
      </section>
    </LegalLayout>
  );
}
