import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { topUp } from "../src/services/walletService.js";
import { authorizePolicy, draftPolicyFromDonor, buildAuthorizationText } from "../src/services/policyService.js";
import { runAllocationWorkflow } from "../src/services/agentGraph.js";

const prisma = new PrismaClient();

const createUser = async ({ name, email, password, role }) => {
  const hashedPassword = await bcrypt.hash(password, 12);

  return prisma.user.upsert({
    where: {
      email: email.toLowerCase(),
    },
    update: {
      name,
      password: hashedPassword,
      role,
      isActive: true,
      emailVerified: true,
    },
    create: {
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role,
      isActive: true,
      emailVerified: true,
    },
  });
};

const causes = [
  {
    name: "Education",
    slug: "education",
    description: "Education and learning support for underserved communities.",
  },
  {
    name: "Healthcare",
    slug: "healthcare",
    description: "Medical assistance and accessible healthcare.",
  },
  {
    name: "Environment",
    slug: "environment",
    description: "Environmental protection and sustainability initiatives.",
  },
  {
    name: "Hunger Relief",
    slug: "hunger-relief",
    description: "Food security and nutrition assistance.",
  },
  {
    name: "Animal Welfare",
    slug: "animal-welfare",
    description: "Animal care, rescue, and protection.",
  },
];

const ngoSeeds = [
  {
    name: "Demo Seva Foundation",
    email: "ngo@sevakarma.demo",
    organizationName: "Demo Seva Foundation",
    description:
      "A demonstration organization supporting education and community development.",
    city: "Jabalpur",
    state: "Madhya Pradesh",
    causes: ["education", "hunger-relief"],
    reports: [
      {
        title: "Learning Kits for Children",
        description:
          "Provided school learning kits and educational materials to children from underserved communities.",
        peopleImpacted: 80,
        amountUsedPaise: 2500000n,
      },
    ],
  },
  {
    name: "Udaan Education Trust",
    email: "udaan@sevakarma.demo",
    organizationName: "Udaan Education Trust",
    description:
      "Works to improve access to quality education through learning resources and community programs.",
    city: "Nagpur",
    state: "Maharashtra",
    causes: ["education"],
    reports: [
      {
        title: "Community Learning Program",
        description:
          "Organized learning sessions and distributed educational materials to school students.",
        peopleImpacted: 120,
        amountUsedPaise: 4000000n,
      },
    ],
  },
  {
    name: "Swasthya Community Foundation",
    email: "swasthya@sevakarma.demo",
    organizationName: "Swasthya Community Foundation",
    description:
      "Supports community health awareness, medical camps, and access to basic healthcare.",
    city: "Pune",
    state: "Maharashtra",
    causes: ["healthcare"],
    reports: [
      {
        title: "Community Health Camp",
        description:
          "Conducted a community health awareness and basic screening camp.",
        peopleImpacted: 95,
        amountUsedPaise: 3500000n,
      },
    ],
  },
  {
    name: "Green Earth Initiative",
    email: "greenearth@sevakarma.demo",
    organizationName: "Green Earth Initiative",
    description:
      "Promotes environmental conservation, tree plantation, and sustainable communities.",
    city: "Indore",
    state: "Madhya Pradesh",
    causes: ["environment"],
    reports: [
      {
        title: "Community Tree Plantation",
        description:
          "Organized a local plantation drive and engaged community volunteers.",
        peopleImpacted: 60,
        amountUsedPaise: 1800000n,
      },
    ],
  },
  {
    name: "Annapurna Food Bank",
    email: "annapurna@sevakarma.demo",
    organizationName: "Annapurna Food Bank",
    description: "Runs community kitchens and ration drives for families facing food insecurity.",
    mission: "No family in our city should sleep hungry.",
    city: "Bhopal",
    state: "Madhya Pradesh",
    causes: ["hunger-relief"],
    minimumDonationPaise: 20000n,
    reports: [
      {
        title: "Monthly Ration Distribution",
        description: "Distributed dry ration kits to families identified through local volunteers.",
        peopleImpacted: 210,
        amountUsedPaise: 5200000n,
        status: "REVIEWED",
        verificationLevel: "ADMIN_REVIEWED",
      },
    ],
  },
  {
    name: "Paws & Care Society",
    email: "paws@sevakarma.demo",
    organizationName: "Paws & Care Society",
    description: "Rescues, treats and rehomes injured and abandoned street animals.",
    mission: "A safe and healthy life for every animal.",
    city: "Mumbai",
    state: "Maharashtra",
    causes: ["animal-welfare", "healthcare"],
    minimumDonationPaise: 10000n,
    reports: [],
  },
];

// Indian demo credentials (sample values for the demo; not real registrations).
const IN_CREDENTIALS = {
  "Demo Seva Foundation": { darpanId: "MP/2018/0123456", has12A: true, has80G: true, csr1Number: "CSR00012345", establishedYear: 2012, registrationNumber: "DEMO-IN-0001" },
  "Udaan Education Trust": { darpanId: "MH/2016/0234567", has12A: true, has80G: true, establishedYear: 2009, registrationNumber: "DEMO-IN-0002" },
  "Swasthya Community Foundation": { darpanId: "MH/2019/0345678", has12A: true, has80G: false, establishedYear: 2015, registrationNumber: "DEMO-IN-0003" },
  "Green Earth Initiative": { darpanId: "MP/2017/0456789", has12A: true, has80G: true, csr1Number: "CSR00023456", establishedYear: 2011, registrationNumber: "DEMO-IN-0004" },
  "Annapurna Food Bank": { darpanId: "MP/2020/0567890", has12A: true, has80G: true, establishedYear: 2018, registrationNumber: "DEMO-IN-0005" },
  "Paws & Care Society": { has12A: false, has80G: false, establishedYear: 2020, registrationNumber: "DEMO-IN-0006" },
};

// International demo NGOs (fictional). Money fields are minor units of each NGO's own payout currency.
// They are verified but paid out manually for now (payoutProvider MANUAL).
const intlNgoSeeds = [
  { name: "Mara Clean Water Trust", email: "maracleanwater@sevakarma.demo", organizationName: "Mara Clean Water Trust", description: "Builds and maintains boreholes and water filters for rural communities in southern Kenya.", city: "Narok", state: "Narok County", country: "Kenya", countryCode: "KE", payoutCurrency: "KES", registrationAuthority: "NGO Coordination Board (Kenya)", registrationNumber: "DEMO-KE-0001", establishedYear: 2014, causes: ["healthcare", "environment"], minimumDonationPaise: 50000n, reports: [{ title: "Five New Village Boreholes", description: "Drilled and tested five boreholes serving nearby villages.", peopleImpacted: 1800, amountUsedPaise: 120000000n }] },
  { name: "Thames Food Share", email: "thamesfoodshare@sevakarma.demo", organizationName: "Thames Food Share", description: "Redistributes surplus supermarket food to community fridges across East London.", city: "London", state: "England", country: "United Kingdom", countryCode: "GB", payoutCurrency: "GBP", registrationAuthority: "Charity Commission for England and Wales", registrationNumber: "DEMO-GB-0001", establishedYear: 2016, causes: ["hunger-relief"], minimumDonationPaise: 500n, reports: [{ title: "Winter Community Fridges", description: "Stocked twelve community fridges through the winter months.", peopleImpacted: 950, amountUsedPaise: 1850000n, status: "REVIEWED", verificationLevel: "ADMIN_REVIEWED" }] },
  { name: "Prairie Readers Project", email: "prairiereaders@sevakarma.demo", organizationName: "Prairie Readers Project", description: "Gives children in small rural schools books, tutoring and reading volunteers.", city: "Omaha", state: "Nebraska", country: "United States", countryCode: "US", payoutCurrency: "USD", registrationAuthority: "IRS (501(c)(3))", registrationNumber: "DEMO-US-0001", establishedYear: 2010, causes: ["education"], minimumDonationPaise: 500n, reports: [{ title: "Rural Library Corners", description: "Set up reading corners and trained volunteer tutors in eight schools.", peopleImpacted: 640, amountUsedPaise: 3200000n }] },
  { name: "Amazonia Viva", email: "amazoniaviva@sevakarma.demo", organizationName: "Amazonia Viva", description: "Community-led reforestation and wildlife protection along the Amazon basin.", city: "Manaus", state: "Amazonas", country: "Brazil", countryCode: "BR", payoutCurrency: "BRL", registrationAuthority: "Receita Federal (CNPJ)", registrationNumber: "DEMO-BR-0001", establishedYear: 2013, causes: ["environment", "animal-welfare"], minimumDonationPaise: 2000n, reports: [] },
  { name: "Sakura Elder Care", email: "sakuraeldercare@sevakarma.demo", organizationName: "Sakura Elder Care", description: "Home visits, meals and companionship for isolated older people in Osaka.", city: "Osaka", state: "Osaka Prefecture", country: "Japan", countryCode: "JP", payoutCurrency: "JPY", registrationAuthority: "Cabinet Office (NPO Hojin)", registrationNumber: "DEMO-JP-0001", establishedYear: 2007, causes: ["healthcare", "hunger-relief"], minimumDonationPaise: 500n, reports: [{ title: "Weekly Meal Visits", description: "Delivered meals and check-in visits to isolated older residents.", peopleImpacted: 140, amountUsedPaise: 900000n }] },
];
ngoSeeds.push(...intlNgoSeeds);

// An NGO that has applied for verification (for the admin demo).
const pendingNgo = {
  name: "Jyoti Seva Trust",
  email: "ngo.pending@sevakarma.demo",
  organizationName: "Jyoti Seva Trust",
  description: "Newly registered organization supporting rural education.",
  city: "Raipur",
  state: "Chhattisgarh",
};

const NGO_IMAGES = {
  "Demo Seva Foundation": "/images/ngos/demo-seva.jpg",
  "Udaan Education Trust": "/images/ngos/udaan.jpg",
  "Swasthya Community Foundation": "/images/ngos/swasthya.jpg",
  "Green Earth Initiative": "/images/ngos/green-earth.jpg",
  "Annapurna Food Bank": "/images/ngos/annapurna.jpg",
  "Paws & Care Society": "/images/ngos/paws.jpg",
};

const main = async () => {
  // Demo admin account
  const admin = await createUser({
    name: process.env.ADMIN_NAME || "SevaKarma Admin",
    email: process.env.ADMIN_EMAIL || "admin@sevakarma.demo",
    password: process.env.ADMIN_PASSWORD || "Admin@12345",
    role: "ADMIN",
  });

  // Demo donor account
  const donor = await createUser({
    name: "Demo Donor",
    email: process.env.DONOR_DEMO_EMAIL || "donor@sevakarma.demo",
    password: process.env.DONOR_DEMO_PASSWORD || "Donor@12345",
    role: "DONOR",
  });

  const donorProfile = await prisma.donorProfile.upsert({
    where: {
      userId: donor.id,
    },
    update: {},
    create: {
      userId: donor.id,
      city: "Jabalpur",
      state: "Madhya Pradesh",
      country: "India",
    },
  });

  await prisma.walletAccount.upsert({
    where: {
      donorId: donorProfile.id,
    },
    update: {},
    create: {
      donorId: donorProfile.id,
      balancePaise: 0,
    },
  });

  // Create causes
  for (const cause of causes) {
    await prisma.cause.upsert({
      where: {
        slug: cause.slug,
      },
      update: {
        name: cause.name,
        description: cause.description,
        isActive: true,
      },
      create: cause,
    });
  }

  // Create NGOs, their cause associations, and sample impact reports
  for (const ngoData of ngoSeeds) {
    const user = await createUser({
      name: ngoData.name,
      email: ngoData.email,
      password: "NGO@12345",
      role: "NGO",
    });

    const ngo = await prisma.nGOProfile.upsert({
      where: {
        userId: user.id,
      },
      update: {
        organizationName: ngoData.organizationName,
        logoUrl: NGO_IMAGES[ngoData.organizationName] ?? null,
        description: ngoData.description,
        mission: ngoData.mission ?? ngoData.description,
        minimumDonationPaise: ngoData.minimumDonationPaise ?? null,
        city: ngoData.city,
        state: ngoData.state,
        country: ngoData.country ?? "India",
        countryCode: ngoData.countryCode ?? "IN",
        payoutCurrency: ngoData.payoutCurrency ?? "INR",
        payoutProvider: "MANUAL",
        registrationAuthority: ngoData.registrationAuthority ?? null,
        ...(IN_CREDENTIALS[ngoData.organizationName] ?? {}),
        ...(ngoData.establishedYear ? { establishedYear: ngoData.establishedYear } : {}),
        ...(ngoData.registrationNumber ? { registrationNumber: ngoData.registrationNumber } : {}),
        status: "VERIFIED",
        verifiedAt: new Date(),
      },
      create: {
        userId: user.id,
        organizationName: ngoData.organizationName,
        logoUrl: NGO_IMAGES[ngoData.organizationName] ?? null,
        description: ngoData.description,
        mission: ngoData.mission ?? ngoData.description,
        minimumDonationPaise: ngoData.minimumDonationPaise ?? null,
        city: ngoData.city,
        state: ngoData.state,
        country: ngoData.country ?? "India",
        countryCode: ngoData.countryCode ?? "IN",
        payoutCurrency: ngoData.payoutCurrency ?? "INR",
        payoutProvider: "MANUAL",
        registrationAuthority: ngoData.registrationAuthority ?? null,
        ...(IN_CREDENTIALS[ngoData.organizationName] ?? {}),
        ...(ngoData.establishedYear ? { establishedYear: ngoData.establishedYear } : {}),
        ...(ngoData.registrationNumber ? { registrationNumber: ngoData.registrationNumber } : {}),
        status: "VERIFIED",
        verifiedAt: new Date(),
      },
    });

    for (const slug of ngoData.causes) {
      const cause = await prisma.cause.findUnique({
        where: {
          slug,
        },
      });

      if (!cause) continue;

      await prisma.nGOCause.upsert({
        where: {
          ngoId_causeId: {
            ngoId: ngo.id,
            causeId: cause.id,
          },
        },
        update: {},
        create: {
          ngoId: ngo.id,
          causeId: cause.id,
        },
      });
    }

    for (const report of ngoData.reports) {
      const existingReport = await prisma.impactReport.findFirst({
        where: {
          ngoId: ngo.id,
          title: report.title,
        },
      });

      if (!existingReport) {
        await prisma.impactReport.create({
          data: {
            ngoId: ngo.id,
            title: report.title,
            description: report.description,
            peopleImpacted: report.peopleImpacted,
            amountUsedPaise: report.amountUsedPaise,
            reportedAt: new Date(),
            status: report.status ?? "SUBMITTED",
            verificationLevel: report.verificationLevel ?? "NGO_REPORTED",
            submittedAt: new Date(),
            beneficiaries: [{ group: "Community members", count: report.peopleImpacted, note: "Demo data" }],
            fundUtilization: [{ category: "Programme delivery", amountPaise: report.amountUsedPaise.toString(), note: "Demo data" }],
          },
        });
      }
    }
  }

  // NGO awaiting verification (admin demo)
  const pendingUser = await createUser({ name: pendingNgo.name, email: pendingNgo.email, password: "NGO@12345", role: "NGO" });
  await prisma.nGOProfile.upsert({
    where: { userId: pendingUser.id },
    update: {},
    create: { userId: pendingUser.id, organizationName: pendingNgo.organizationName, description: pendingNgo.description, city: pendingNgo.city, state: pendingNgo.state, status: "SUBMITTED", submittedAt: new Date() },
  });

  // Workflow definition for the agent monitor
  await prisma.agentWorkflow.upsert({
    where: { id: "00000000-0000-4000-8000-000000000001" },
    update: {},
    create: { id: "00000000-0000-4000-8000-000000000001", name: "sevakarma-allocation", description: "Gemini-assisted, deterministic donation allocation workflow (LangGraph)", version: "1.0" },
  });

  // ---- Demo donors ----
  const causeBySlug = Object.fromEntries((await prisma.cause.findMany()).map((c) => [c.slug, c.id]));
  const ngoByName = Object.fromEntries((await prisma.nGOProfile.findMany()).map((n) => [n.organizationName, n.id]));

  // Donor 1: has preferences but has NOT authorized yet, so judges can walk through authorization.
  const donor1 = await prisma.donorProfile.update({
    where: { id: donorProfile.id },
    data: {
      preferredCauseIds: [causeBySlug.education, causeBySlug.healthcare],
      excludedCauseIds: [causeBySlug["animal-welfare"]],
      monthlyBudgetPaise: 500000n,
      maxDonationPerNgoPaise: 300000n,
      maxNgosPerAllocation: 3,
      minDonationPaise: 10000n,
    },
  });
  await prisma.walletAccount.update({ where: { donorId: donor1.id }, data: {} });
  await topUp({ walletId: (await prisma.walletAccount.findUnique({ where: { donorId: donor1.id } })).id, amountPaise: 1000000n, idempotencyKey: "seed-topup-donor1" });

  // Donor 2: already authorized; makes demo donations through the real agent workflow.
  const user2 = await createUser({ name: "Priya Sharma", email: "donor2@sevakarma.demo", password: "Donor@12345", role: "DONOR" });
  let donor2 = await prisma.donorProfile.upsert({ where: { userId: user2.id }, update: {}, create: { userId: user2.id, city: "Pune", state: "Maharashtra", country: "India" } });
  await prisma.walletAccount.upsert({ where: { donorId: donor2.id }, update: {}, create: { donorId: donor2.id } });
  donor2 = await prisma.donorProfile.update({
    where: { id: donor2.id },
    data: {
      preferredCauseIds: [causeBySlug.environment, causeBySlug["hunger-relief"], causeBySlug["animal-welfare"]],
      excludedCauseIds: [],
      monthlyBudgetPaise: 1500000n,
      maxDonationPerNgoPaise: 500000n,
      maxNgosPerAllocation: 3,
      minDonationPaise: 10000n,
      anonymous: true,
    },
  });
  const wallet2 = await prisma.walletAccount.findUnique({ where: { donorId: donor2.id } });
  await topUp({ walletId: wallet2.id, amountPaise: 2500000n, idempotencyKey: "seed-topup-donor2" });
  const auth = await buildAuthorizationText(draftPolicyFromDonor(donor2));
  const policy2 = await authorizePolicy(donor2, { confirmVersion: auth.version, confirmText: auth.text });

  for (const [i, [amount, intent]] of [[300000n, "Food and nature"], [200000n, "Help animals and hungry families"]].entries()) {
    const fresh = await prisma.donorProfile.findUnique({ where: { id: donor2.id }, include: { walletAccount: true } });
    try {
      const run = await runAllocationWorkflow({ donor: fresh, wallet: fresh.walletAccount, policy: policy2, requestedPaise: amount, intentText: intent, idempotencyKey: `seed-demo-donation-${i + 1}`, trigger: "MANUAL", userId: user2.id });
      console.log(`Seed donation ${i + 1}:`, run.execution?.status, run.duplicate ? "(already existed)" : "");
    } catch (e) {
      // Matching an international NGO needs exchange rates (network). Don't fail the whole seed over a demo donation.
      console.warn(`Seed donation ${i + 1} skipped: ${e.message}`);
    }
  }

  console.log("Demo data seeded successfully.");
  console.log("Admin:", admin.email);
  console.log("Donor:", donor.email, "(preferences set, not yet authorized)");
  console.log("Donor 2: donor2@sevakarma.demo (authorized, has donations)");
  console.log("NGO accounts:");

  for (const ngo of ngoSeeds) {
    console.log(`${ngo.organizationName}: ${ngo.email}`);
  }

  console.log("Demo NGO password: NGO@12345");
};

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });