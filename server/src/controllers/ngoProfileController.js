
import { prisma } from "../config/prisma.js";
import asyncHandler from "../utils/asyncHandler.js";
import { uploadToCloudinary } from "../services/storageService.js";
import { HttpError } from "../utils/httpError.js";
import { rupeesToPaise } from "../utils/money.js";
import { minorToMajorNumber, countryName, defaultCurrencyForCountry } from "../utils/currency.js";

const getNGOForUser = (userId) =>
  prisma.nGOProfile.findUnique({
    where: { userId },
  });


const serializeProfile = (ngo) => ({
  id: ngo.id,
  organizationName: ngo.organizationName,
  legalName: ngo.legalName,
  registrationNumber: ngo.registrationNumber,
  description: ngo.description,
  mission: ngo.mission,
  vision: ngo.vision,
  website: ngo.website,
  phone: ngo.phone,
  address: ngo.address,
  city: ngo.city,
  state: ngo.state,
  country: ngo.country,
  countryCode: ngo.countryCode,
  payoutCurrency: ngo.payoutCurrency,
  registrationAuthority: ngo.registrationAuthority,
  darpanId: ngo.darpanId,
  has12A: ngo.has12A,
  has80G: ngo.has80G,
  csr1Number: ngo.csr1Number,
  establishedYear: ngo.establishedYear,
  // Minimum donation is expressed in the NGO's payout currency.
  minimumDonation:
    ngo.minimumDonationPaise != null
      ? minorToMajorNumber(ngo.minimumDonationPaise, ngo.payoutCurrency)
      : "",
  logoUrl: ngo.logoUrl,
  galleryUrls: ngo.galleryUrls,
  status: ngo.status,
  verifiedAt: ngo.verifiedAt,
  createdAt: ngo.createdAt,
  updatedAt: ngo.updatedAt,
});


export const getNGOProfile = asyncHandler(async (req, res) => {
  const ngo = await getNGOForUser(req.user.id);

  if (!ngo) {
    res.status(404);
    throw new Error("NGO profile not found.");
  }

  res.json({
    success: true,
    data: serializeProfile(ngo),
  });
});

export const updateNGOProfile = asyncHandler(async (req, res) => {
  const ngo = await getNGOForUser(req.user.id);

  if (!ngo) {
    res.status(404);
    throw new Error("NGO profile not found.");
  }

  const {
    organizationName,
    legalName,
    registrationNumber,
    description,
    mission,
    vision,
    website,
    phone,
    address,
    city,
    state,
    country,
    countryCode: rawCountryCode,
    payoutCurrency: rawCurrency,
    registrationAuthority,
    darpanId,
    has12A,
    has80G,
    csr1Number,
    establishedYear,
    minimumDonation,
    logoUrl,
    galleryUrls,
  } = req.body;

  const countryCode = (rawCountryCode || ngo.countryCode || "IN").toUpperCase();
  const payoutCurrency = (rawCurrency || (rawCountryCode && rawCountryCode.toUpperCase() !== ngo.countryCode ? defaultCurrencyForCountry(countryCode) : ngo.payoutCurrency)).toUpperCase();

  // Payout currency cannot change once money has been allocated or paid out: totals would mix currencies.
  if (payoutCurrency !== ngo.payoutCurrency) {
    const [allocations, payouts] = await Promise.all([
      prisma.donationAllocation.count({ where: { ngoId: ngo.id } }),
      prisma.nGOPayout.count({ where: { ngoId: ngo.id } }),
    ]);
    if (allocations > 0 || payouts > 0) {
      throw new HttpError(409, "Your payout currency can't be changed after you have received donations. Contact support.");
    }
  }

  const updated = await prisma.nGOProfile.update({
    where: { id: ngo.id },
    data: {
      organizationName,
      legalName: legalName || null,
      registrationNumber: registrationNumber || null,
      description: description || null,
      mission: mission || null,
      vision: vision || null,
      website: website || null,
      phone: phone || null,
      address: address || null,
      city: city || null,
      state: state || null,
      country: country || countryName(countryCode),
      countryCode,
      payoutCurrency,
      registrationAuthority: registrationAuthority || null,
      // India-only credentials are cleared for NGOs elsewhere.
      darpanId: countryCode === "IN" ? darpanId?.toUpperCase() || null : null,
      has12A: countryCode === "IN" ? Boolean(has12A) : false,
      has80G: countryCode === "IN" ? Boolean(has80G) : false,
      csr1Number: countryCode === "IN" ? csr1Number?.toUpperCase() || null : null,
      establishedYear: establishedYear ?? null,
      minimumDonationPaise:
        minimumDonation == null
          ? null
          : rupeesToPaise(String(minimumDonation), payoutCurrency),
      logoUrl: logoUrl || null,
      ...(galleryUrls !== undefined ? { galleryUrls } : {}),
    },
  });

  res.json({
    success: true,
    message: "Organization profile updated successfully.",
    data: serializeProfile(updated),
  });
});

export const uploadNGOLogo = asyncHandler(async (req, res) => {
  const ngo = await getNGOForUser(req.user.id);

  if (!ngo) {
    res.status(404);
    throw new Error("NGO profile not found.");
  }

  if (!req.file) {
    res.status(400);
    throw new Error("Please select an image file to upload.");
  }

  const uploaded = await uploadToCloudinary(req.file.buffer, {
    folder: "sevasphere/ngo-logos",
    resourceType: "image",
    mimeType: req.file.mimetype,
  });

  const updated = await prisma.nGOProfile.update({
    where: { id: ngo.id },
    data: { logoUrl: uploaded.secureUrl },
  });

  res.json({
    success: true,
    message: "Organization logo uploaded successfully.",
    data: serializeProfile(updated),
  });
});
