import prisma from "../config/prisma.js";

const toJSONSafe = (value) => {
  if (typeof value === "bigint") {
    return value.toString();
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map(toJSONSafe);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [
        key,
        toJSONSafe(val),
      ])
    );
  }

  return value;
};

// Fields that must never be exposed on public pages.
const PRIVATE_NGO_FIELDS = {
  reviewNote: true,
  reviewedAt: true,
  submittedAt: true,
  userId: true,
  registrationNumber: true,
  // payout wiring is never public
  razorpayAccountId: true,
  payoutProvider: true,
};

// Only published reports are public: NGO-submitted or admin-reviewed (never drafts).
const PUBLIC_REPORT_WHERE = { status: { in: ["SUBMITTED", "REVIEWED"] } };

const publicReportSelect = {
  id: true,
  title: true,
  description: true,
  peopleImpacted: true,
  amountUsedPaise: true,
  reportedAt: true,
  status: true,
  verificationLevel: true,
  beneficiaries: true,
  fundUtilization: true,
  evidence: { select: { id: true, type: true, title: true, description: true, url: true } },
};

const ngoInclude = {
  user: {
    select: {
      name: true,
    },
  },
  causes: {
    include: {
      cause: true,
    },
  },
};

export const getPublicCauses = async () => {
  return prisma.cause.findMany({
    where: {
      isActive: true,
    },
    include: {
      ngos: {
        where: {
          ngo: {
            status: "VERIFIED",
            user: {
              isActive: true,
            },
          },
        },
        select: {
          ngoId: true,
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  });
};

export const getPublicCauseBySlug = async (slug) => {
  return prisma.cause.findFirst({
    where: {
      slug,
      isActive: true,
    },
    include: {
      ngos: {
        where: {
          ngo: {
            status: "VERIFIED",
            user: {
              isActive: true,
            },
          },
        },
        include: {
          ngo: {
            omit: PRIVATE_NGO_FIELDS,
            include: ngoInclude,
          },
        },
      },
    },
  });
};

export const getPublicNGOs = async ({
  search,
  city,
  cause,
  country,
  page = 1,
  limit = 12,
}) => {
  const where = {
    status: "VERIFIED",
    user: {
      isActive: true,
    },
  };

  if (search) {
    where.OR = [
      {
        organizationName: {
          contains: search,
          mode: "insensitive",
        },
      },
      {
        description: {
          contains: search,
          mode: "insensitive",
        },
      },
    ];
  }

  if (city) {
    where.city = {
      contains: city,
      mode: "insensitive",
    };
  }

  if (cause) {
    where.causes = {
      some: {
        cause: {
          slug: cause,
          isActive: true,
        },
      },
    };
  }

  if (country && /^[A-Za-z]{2}$/.test(country)) where.countryCode = country.toUpperCase();

  const skip = (page - 1) * limit;

  const [ngos, total] = await Promise.all([
    prisma.nGOProfile.findMany({
      where,
      omit: PRIVATE_NGO_FIELDS,
      include: ngoInclude,
      orderBy: {
        organizationName: "asc",
      },
      skip,
      take: limit,
    }),

    prisma.nGOProfile.count({ where }),
  ]);

  return {
    ngos,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getPublicNGOById = async (id) => {
  const ngo = await prisma.nGOProfile.findFirst({
    where: {
      id,
      status: "VERIFIED",
      user: {
        isActive: true,
      },
    },
    omit: PRIVATE_NGO_FIELDS,
    include: {
      ...ngoInclude,
      impactReports: {
        where: PUBLIC_REPORT_WHERE,
        select: publicReportSelect,
        orderBy: {
          reportedAt: "desc",
        },
      },
    },
  });

  return ngo ? toJSONSafe(ngo) : null;
};

export const getPublicImpactStats = async () => {
  const [
    verifiedNGOs,
    activeCauses,
    donationCount,
    donationTotal,
    impactReportCount,
  ] = await Promise.all([
    prisma.nGOProfile.count({
      where: {
        status: "VERIFIED",
        user: {
          isActive: true,
        },
      },
    }),

    prisma.cause.count({
      where: {
        isActive: true,
      },
    }),

    prisma.donation.count(),

    // Donations can be in many currencies, so totals are grouped by currency instead of added together.
    prisma.donation.groupBy({
      by: ["currency"],
      _sum: {
        amountPaise: true,
      },
      where: {
        status: "COMPLETED",
      },
    }),

    prisma.impactReport.count({ where: PUBLIC_REPORT_WHERE }),
  ]);

  return {
    verifiedNGOs,
    activeCauses,
    donationCount,
    // INR total kept under its old name for existing clients; the per-currency breakdown is in totalDonatedByCurrency.
    totalDonatedPaise: donationTotal.find((r) => r.currency === "INR")?._sum.amountPaise || 0n,
    totalDonatedByCurrency: donationTotal.map((r) => ({ currency: r.currency, minor: r._sum.amountPaise || 0n })),
    impactReportCount,
  };
};

export const getPublicImpactReports = async (limit = 12) => {
  const reports = await prisma.impactReport.findMany({
    where: {
      ...PUBLIC_REPORT_WHERE,
      ngo: {
        status: "VERIFIED",
        user: {
          isActive: true,
        },
      },
    },
    select: {
      ...publicReportSelect,
      ngo: {
        select: {
          id: true,
          organizationName: true,
          city: true,
          state: true,
        },
      },
    },
    orderBy: {
      reportedAt: "desc",
    },
    take: limit,
  });

  return toJSONSafe(reports);
};

/**
 * Community map: where the verified NGOs and (anonymous) donors are.
 * Privacy: donors are never named. Each country only reports how many donors there are, and a city is only
 * shown when at least MIN_GROUP donors share it, so nobody can be singled out. Inactive users are excluded.
 */
const MIN_GROUP = 3;
export const getCommunityMap = async () => {
  const [ngos, donors] = await Promise.all([
    prisma.nGOProfile.findMany({
      where: { status: "VERIFIED", user: { isActive: true } },
      select: {
        id: true, organizationName: true, city: true, state: true, countryCode: true, logoUrl: true,
        causes: { select: { cause: { select: { name: true } } } },
      },
      orderBy: { organizationName: "asc" },
    }),
    prisma.donorProfile.findMany({
      where: { user: { isActive: true } },
      select: { countryCode: true, city: true },
    }),
  ]);

  const countries = new Map();
  const bucket = (code) => {
    const c = String(code || "").toUpperCase();
    if (!countries.has(c)) countries.set(c, { code: c, ngos: [], donorCount: 0, donorCities: new Map() });
    return countries.get(c);
  };
  for (const n of ngos) {
    bucket(n.countryCode).ngos.push({
      id: n.id,
      name: n.organizationName,
      city: n.city || null,
      state: n.state || null,
      logoUrl: n.logoUrl || null,
      causes: n.causes.map((x) => x.cause.name),
    });
  }
  for (const d of donors) {
    const b = bucket(d.countryCode);
    b.donorCount += 1;
    const city = (d.city || "").trim();
    if (city) b.donorCities.set(city, (b.donorCities.get(city) || 0) + 1);
  }

  const list = [...countries.values()].map((c) => ({
    code: c.code,
    ngoCount: c.ngos.length,
    donorCount: c.donorCount,
    ngos: c.ngos,
    // Only cities with a safe group size are listed; the rest stay inside the country total.
    donorCities: [...c.donorCities.entries()].filter(([, n]) => n >= MIN_GROUP).map(([city, count]) => ({ city, count })).sort((a, b) => b.count - a.count),
  })).sort((a, b) => b.ngoCount + b.donorCount - (a.ngoCount + a.donorCount));

  return {
    countries: list,
    totals: { ngos: ngos.length, donors: donors.length, countries: list.length },
  };
};
