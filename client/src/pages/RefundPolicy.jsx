import LegalLayout from "../components/layout/LegalLayout.jsx";

export default function RefundPolicy() {
  return (
    <LegalLayout
      eyebrow="Legal"
      title="Refund & Cancellation Policy"
      subtitle="Clear rules on donation refunds, recurring schedule cancellations, and payout finality."
      lastUpdated="December 2026"
    >
      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          1. Donation Refund Eligibility
        </h2>
        <p className="mt-2">
          Because charitable contributions are routed directly to verified partner NGOs, a
          donation may be refunded <strong>only before</strong> the associated NGO payout has
          started processing or been completed.
        </p>
        <p className="mt-2">
          Once a payout transfer has been initiated or settled to the partner NGO (including via
          Razorpay Route or bank transfer), the donation is final and cannot be reversed through
          SevaSphere.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          2. Duplicate or Failed Payments
        </h2>
        <p className="mt-2">
          SevaSphere enforces idempotency keys across payment orders, wallet credits, and
          allocations so retries do not double-charge you. If a payment gateway deducts funds
          for a failed or duplicate transaction, contact support with your payment reference ID
          and we will reconcile and initiate a refund within 5–7 business days.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          3. Cancelling Recurring Giving Schedules
        </h2>
        <p className="mt-2">
          You may pause or cancel any recurring donation schedule—or revoke your agent
          authorization—at any time from your Donor portal. Paused or cancelled schedules will
          not trigger future donations.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest sm:text-2xl">
          4. How to Request a Refund
        </h2>
        <p className="mt-2">
          To request review of an eligible donation (or report a billing issue), please reach
          out through our Contact page with the donation ID, date, amount, and reason for the
          request. All approved refunds are recorded in the immutable ledger and audit log.
        </p>
      </section>
    </LegalLayout>
  );
}
