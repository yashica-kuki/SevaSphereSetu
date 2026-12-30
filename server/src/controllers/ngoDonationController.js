import { prisma } from "../config/prisma.js";
import asyncHandler from "../utils/asyncHandler.js";
import { minorToMajorNumber } from "../utils/currency.js";

const getNGOForUser = (userId) =>
  prisma.nGOProfile.findUnique({
    where: { userId },
    select: { id: true, payoutCurrency: true },
  });

const toMajor = (minor, currency) =>
  minor == null ? 0 : minorToMajorNumber(minor, currency);

const serializeAllocation = (allocation) => {
  const donation = allocation.donation;
  const isAnonymous =
    donation.isAnonymous || donation.donor.anonymous;

  return {
    id: allocation.id,
    donationId: donation.id,
    donationDate: donation.createdAt,
    donationStatus: donation.status,
    donationAmount: toMajor(donation.amountPaise, allocation.currency),
    donationCurrency: allocation.currency,
    // What the donor paid for this NGO, the platform fee and tax taken, and what the NGO actually receives.
    grossAmount: toMajor(allocation.grossAmountPaise || allocation.amountPaise, allocation.currency),
    platformFee: toMajor(allocation.platformFeePaise, allocation.currency),
    feeTax: toMajor(allocation.feeGstPaise, allocation.currency),
    feeTaxLabel: allocation.feeTaxLabel,
    feeRatePercent: allocation.feeRateBps / 100,
    donorCoveredFee: donation.coverFee,
    allocatedAmount: toMajor(allocation.netNgoAmountNgoMinor, allocation.ngoCurrency),
    currency: allocation.ngoCurrency,
    fxRate: allocation.ngoCurrency === allocation.currency ? null : allocation.fxRate.toString(),
    allocationStatus: allocation.status,
    matchScore: allocation.matchScore,
    reason: allocation.reason,
    donorName: isAnonymous
      ? "Anonymous"
      : donation.donor.user.name,
    isAnonymous,
    createdAt: allocation.createdAt,
  };
};

export const getNGODonations = asyncHandler(async (req, res) => {
  const ngo = await getNGOForUser(req.user.id);

  if (!ngo) {
    res.status(404);
    throw new Error("NGO profile not found.");
  }

  const allocations = await prisma.donationAllocation.findMany({
    where: { ngoId: ngo.id },
    include: {
      donation: {
        select: {
          id: true,
          amountPaise: true,
          coverFee: true,
          status: true,
          isAnonymous: true,
          createdAt: true,
          donor: {
            select: {
              anonymous: true,
              user: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const data = allocations.map(serializeAllocation);

  // Totals are in the NGO's current payout currency (older allocations in another currency are listed but not summed).
  const cur = ngo.payoutCurrency;
  const inCur = allocations.filter((item) => item.ngoCurrency === cur);
  const net = (item) => item.netNgoAmountNgoMinor;

  const totalAllocatedPaise = inCur
    .filter(
      (item) =>
        item.status === "APPROVED" ||
        item.status === "COMPLETED"
    )
    .reduce((sum, item) => sum + net(item), 0n);

  const completedPaise = inCur
    .filter((item) => item.status === "COMPLETED")
    .reduce((sum, item) => sum + net(item), 0n);

  const proposedPaise = inCur
    .filter((item) => item.status === "PROPOSED")
    .reduce((sum, item) => sum + net(item), 0n);

  const uniqueDonationIds = new Set(
    allocations.map((item) => item.donationId)
  );

  res.json({
    success: true,
    data,
    stats: {
      totalDonations: uniqueDonationIds.size,
      totalAllocations: allocations.length,
      currency: cur,
      totalAllocated: toMajor(totalAllocatedPaise, cur),
      completedAmount: toMajor(completedPaise, cur),
      proposedAmount: toMajor(proposedPaise, cur),
    },
  });
});

export const getNGOPayouts = asyncHandler(async (req, res) => {
  const ngo = await getNGOForUser(req.user.id);

  if (!ngo) {
    res.status(404);
    throw new Error("NGO profile not found.");
  }

  const payouts = await prisma.nGOPayout.findMany({
    where: { ngoId: ngo.id },
    orderBy: { createdAt: "desc" },
  });

  const data = payouts.map((payout) => ({
    id: payout.id,
    amount: toMajor(payout.amountPaise, payout.currency),
    currency: payout.currency,
    status: payout.status,
    reference: payout.reference,
    processedAt: payout.processedAt,
    createdAt: payout.createdAt,
  }));

  const cur = ngo.payoutCurrency;
  const totalCompletedPaise = payouts
    .filter((payout) => payout.currency === cur && payout.status === "COMPLETED")
    .reduce((sum, payout) => sum + payout.amountPaise, 0n);

  const totalPendingPaise = payouts
    .filter(
      (payout) =>
        payout.currency === cur &&
        (payout.status === "REQUESTED" ||
        payout.status === "PROCESSING")
    )
    .reduce((sum, payout) => sum + payout.amountPaise, 0n);

  res.json({
    success: true,
    data,
    stats: {
      totalPayouts: payouts.length,
      currency: cur,
      completedAmount: toMajor(totalCompletedPaise, cur),
      pendingAmount: toMajor(totalPendingPaise, cur),
    },
  });
});