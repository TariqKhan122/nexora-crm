import bcrypt from "bcryptjs";
import {
  ActivityType,
  DealStage,
  LeadSource,
  LeadStatus,
  NotificationType,
  PrismaClient,
  Priority,
  TaskStatus,
  UserRole,
} from "@prisma/client";

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The synthetic demo seed is disabled in production.");
  }

  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Database already seeded — skipping duplicate synthetic seed.");
    return;
  }

  const adminEmail =
    process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ||
    "admin@nexoracrm.dev";
  const adminPassword = requireSeedPassword("SEED_ADMIN_PASSWORD");
  const repPassword = requireSeedPassword("SEED_REP_DEFAULT_PASSWORD");
  if (adminPassword === repPassword) {
    throw new Error("SEED_ADMIN_PASSWORD and SEED_REP_DEFAULT_PASSWORD must differ.");
  }

  const [adminHash, repHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash(repPassword, 12),
  ]);

  const admin = await prisma.user.create({
    data: {
      name: "Alex Mercer",
      email: adminEmail,
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  const [maya, marcus, priya] = await Promise.all([
    prisma.user.create({
      data: {
        name: "Maya Lin",
        email: "maya.lin@nexoracrm.dev",
        passwordHash: repHash,
        role: UserRole.SALES_REP,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        name: "Marcus Cole",
        email: "marcus.cole@nexoracrm.dev",
        passwordHash: repHash,
        role: UserRole.SALES_REP,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        name: "Priya Nair",
        email: "priya.nair@nexoracrm.dev",
        passwordHash: repHash,
        role: UserRole.SALES_REP,
        isActive: true,
      },
    }),
  ]);

  const reps = [maya, marcus, priya];

  const companies = await Promise.all([
    prisma.company.create({
      data: {
        name: "Northstar Logistics",
        website: "https://northstarlogistics.example.com",
        industry: "Supply Chain & Freight",
      },
    }),
    prisma.company.create({
      data: {
        name: "Veridian Health Systems",
        website: "https://veridianhealth.example.com",
        industry: "Healthcare Technology",
      },
    }),
    prisma.company.create({
      data: {
        name: "Kestrel Cloud Security",
        website: "https://kestrelsec.example.com",
        industry: "Cybersecurity SaaS",
      },
    }),
    prisma.company.create({
      data: {
        name: "Alder & Finch Manufacturing",
        website: "https://alderfinch.example.com",
        industry: "Industrial Equipment",
      },
    }),
    prisma.company.create({
      data: {
        name: "Solstice Retail Group",
        website: "https://solsticeretail.example.com",
        industry: "E-Commerce & Retail",
      },
    }),
    prisma.company.create({
      data: {
        name: "Beacon FinOps",
        website: "https://beaconfinops.example.com",
        industry: "Financial Software",
      },
    }),
  ]);

  const contacts = await Promise.all([
    prisma.contact.create({
      data: {
        name: "Elena Vance",
        email: "elena.vance@northstarlogistics.example.com",
        phone: "+1-555-0101",
        companyId: companies[0].id,
      },
    }),
    prisma.contact.create({
      data: {
        name: "Devon Brooks",
        email: "devon.brooks@veridianhealth.example.com",
        phone: "+1-555-0102",
        companyId: companies[1].id,
      },
    }),
    prisma.contact.create({
      data: {
        name: "Hannah Park",
        email: "hannah.park@kestrelsec.example.com",
        phone: "+1-555-0103",
        companyId: companies[2].id,
      },
    }),
    prisma.contact.create({
      data: {
        name: "Samuel Ortiz",
        email: "samuel.ortiz@alderfinch.example.com",
        phone: "+1-555-0104",
        companyId: companies[3].id,
      },
    }),
    prisma.contact.create({
      data: {
        name: "Claire Bennett",
        email: "claire.bennett@solsticeretail.example.com",
        phone: "+1-555-0105",
        companyId: companies[4].id,
      },
    }),
    prisma.contact.create({
      data: {
        name: "Rohan Mehta",
        email: "rohan.mehta@beaconfinops.example.com",
        phone: "+1-555-0106",
        companyId: companies[5].id,
      },
    }),
  ]);

  const leadSeeds: Array<{
    fullName: string;
    email: string;
    phone: string;
    companyIdx: number;
    contactIdx: number | null;
    source: LeadSource;
    status: LeadStatus;
    priority: Priority;
    repIdx: number;
    notes: string;
    createdDaysAgo: number;
  }> = [
    {
      fullName: "Elena Vance",
      email: "elena.vance@northstarlogistics.example.com",
      phone: "+1-555-0101",
      companyIdx: 0,
      contactIdx: 0,
      source: LeadSource.WEBSITE,
      status: LeadStatus.CONVERTED,
      priority: Priority.HIGH,
      repIdx: 0,
      notes: "Requested multi-warehouse analytics seat expansion for Q1 rollout.",
      createdDaysAgo: 42,
    },
    {
      fullName: "Devon Brooks",
      email: "devon.brooks@veridianhealth.example.com",
      phone: "+1-555-0102",
      companyIdx: 1,
      contactIdx: 1,
      source: LeadSource.REFERRAL,
      status: LeadStatus.QUALIFIED,
      priority: Priority.HIGH,
      repIdx: 0,
      notes: "Completed discovery call; HIPAA compliance checklist shared.",
      createdDaysAgo: 18,
    },
    {
      fullName: "Hannah Park",
      email: "hannah.park@kestrelsec.example.com",
      phone: "+1-555-0103",
      companyIdx: 2,
      contactIdx: 2,
      source: LeadSource.WEBSITE,
      status: LeadStatus.QUALIFIED,
      priority: Priority.HIGH,
      repIdx: 1,
      notes: "Evaluating 45 seats for outbound SDR team; budget approved.",
      createdDaysAgo: 14,
    },
    {
      fullName: "Samuel Ortiz",
      email: "samuel.ortiz@alderfinch.example.com",
      phone: "+1-555-0104",
      companyIdx: 3,
      contactIdx: 3,
      source: LeadSource.SOCIAL_MEDIA,
      status: LeadStatus.CONTACTED,
      priority: Priority.MEDIUM,
      repIdx: 1,
      notes: "Responded to LinkedIn demo campaign; scheduling technical walkthrough.",
      createdDaysAgo: 9,
    },
    {
      fullName: "Claire Bennett",
      email: "claire.bennett@solsticeretail.example.com",
      phone: "+1-555-0105",
      companyIdx: 4,
      contactIdx: 4,
      source: LeadSource.REFERRAL,
      status: LeadStatus.CONVERTED,
      priority: Priority.HIGH,
      repIdx: 2,
      notes: "Referred by existing retail partner; annual contract signed.",
      createdDaysAgo: 35,
    },
    {
      fullName: "Rohan Mehta",
      email: "rohan.mehta@beaconfinops.example.com",
      phone: "+1-555-0106",
      companyIdx: 5,
      contactIdx: 5,
      source: LeadSource.WEBSITE,
      status: LeadStatus.QUALIFIED,
      priority: Priority.MEDIUM,
      repIdx: 2,
      notes: "Interested in pipeline automation and Slack/email workflow visibility.",
      createdDaysAgo: 11,
    },
    {
      fullName: "Nadia Kowalski",
      email: "nadia.kowalski@northstarlogistics.example.com",
      phone: "+1-555-0111",
      companyIdx: 0,
      contactIdx: null,
      source: LeadSource.OTHER,
      status: LeadStatus.NEW,
      priority: Priority.MEDIUM,
      repIdx: 0,
      notes: "Met at regional operations summit; requested pricing sheet.",
      createdDaysAgo: 3,
    },
    {
      fullName: "Trevor Shaw",
      email: "trevor.shaw@veridianhealth.example.com",
      phone: "+1-555-0112",
      companyIdx: 1,
      contactIdx: null,
      source: LeadSource.WEBSITE,
      status: LeadStatus.NEW,
      priority: Priority.HIGH,
      repIdx: 1,
      notes: "Inbound enterprise contact form; needs call within 24 hours.",
      createdDaysAgo: 2,
    },
    {
      fullName: "Grace Liu",
      email: "grace.liu@kestrelsec.example.com",
      phone: "+1-555-0113",
      companyIdx: 2,
      contactIdx: null,
      source: LeadSource.SOCIAL_MEDIA,
      status: LeadStatus.CONTACTED,
      priority: Priority.LOW,
      repIdx: 2,
      notes: "Downloaded pipeline benchmarking whitepaper; initial intro email sent.",
      createdDaysAgo: 12,
    },
    {
      fullName: "Owen Gallagher",
      email: "owen.gallagher@alderfinch.example.com",
      phone: "+1-555-0114",
      companyIdx: 3,
      contactIdx: null,
      source: LeadSource.REFERRAL,
      status: LeadStatus.LOST,
      priority: Priority.LOW,
      repIdx: 0,
      notes: "Deferred CRM migration until next fiscal year.",
      createdDaysAgo: 48,
    },
    {
      fullName: "Tessa Morales",
      email: "tessa.morales@solsticeretail.example.com",
      phone: "+1-555-0115",
      companyIdx: 4,
      contactIdx: null,
      source: LeadSource.WEBSITE,
      status: LeadStatus.CONTACTED,
      priority: Priority.MEDIUM,
      repIdx: 1,
      notes: "Reviewing seat count and onboarding timeline with VP Sales.",
      createdDaysAgo: 7,
    },
    {
      fullName: "Victor Chen",
      email: "victor.chen@beaconfinops.example.com",
      phone: "+1-555-0116",
      companyIdx: 5,
      contactIdx: null,
      source: LeadSource.WEBSITE,
      status: LeadStatus.NEW,
      priority: Priority.HIGH,
      repIdx: 2,
      notes: "Requested AI email drafting demo for 20 account executives.",
      createdDaysAgo: 1,
    },
    {
      fullName: "Amara Okafor",
      email: "amara.okafor@northstarlogistics.example.com",
      phone: "+1-555-0117",
      companyIdx: 0,
      contactIdx: null,
      source: LeadSource.REFERRAL,
      status: LeadStatus.QUALIFIED,
      priority: Priority.HIGH,
      repIdx: 0,
      notes: "Approved technical evaluation for regional freight team.",
      createdDaysAgo: 15,
    },
    {
      fullName: "Liam Vance-Hall",
      email: "liam.hall@veridianhealth.example.com",
      phone: "+1-555-0118",
      companyIdx: 1,
      contactIdx: null,
      source: LeadSource.OTHER,
      status: LeadStatus.LOST,
      priority: Priority.MEDIUM,
      repIdx: 1,
      notes: "Selected incumbent vendor due to existing ERP bundle.",
      createdDaysAgo: 54,
    },
    {
      fullName: "Sophia Rossi",
      email: "sophia.rossi@kestrelsec.example.com",
      phone: "+1-555-0119",
      companyIdx: 2,
      contactIdx: null,
      source: LeadSource.WEBSITE,
      status: LeadStatus.CONTACTED,
      priority: Priority.MEDIUM,
      repIdx: 2,
      notes: "Comparing annual vs. quarterly billing options.",
      createdDaysAgo: 6,
    },
    {
      fullName: "Caleb Foster",
      email: "caleb.foster@alderfinch.example.com",
      phone: "+1-555-0120",
      companyIdx: 3,
      contactIdx: null,
      source: LeadSource.SOCIAL_MEDIA,
      status: LeadStatus.NEW,
      priority: Priority.LOW,
      repIdx: 0,
      notes: "Engaged with product launch thread; needs qualification call.",
      createdDaysAgo: 4,
    },
    {
      fullName: "Miriam Al-Mansoor",
      email: "miriam.mansoor@solsticeretail.example.com",
      phone: "+1-555-0121",
      companyIdx: 4,
      contactIdx: null,
      source: LeadSource.REFERRAL,
      status: LeadStatus.CONVERTED,
      priority: Priority.HIGH,
      repIdx: 1,
      notes: "Converted following pilot metrics review.",
      createdDaysAgo: 27,
    },
    {
      fullName: "Noah Lindqvist",
      email: "noah.lindqvist@beaconfinops.example.com",
      phone: "+1-555-0122",
      companyIdx: 5,
      contactIdx: null,
      source: LeadSource.WEBSITE,
      status: LeadStatus.QUALIFIED,
      priority: Priority.MEDIUM,
      repIdx: 2,
      notes: "Confirmed stakeholder alignment; preparing proposal deck.",
      createdDaysAgo: 10,
    },
    {
      fullName: "Isabel Duarte",
      email: "isabel.duarte@northstarlogistics.example.com",
      phone: "+1-555-0123",
      companyIdx: 0,
      contactIdx: null,
      source: LeadSource.OTHER,
      status: LeadStatus.CONTACTED,
      priority: Priority.MEDIUM,
      repIdx: 0,
      notes: "Follow-up call scheduled to verify fleet division requirements.",
      createdDaysAgo: 8,
    },
    {
      fullName: "Ethan Kim",
      email: "ethan.kim@veridianhealth.example.com",
      phone: "+1-555-0124",
      companyIdx: 1,
      contactIdx: null,
      source: LeadSource.WEBSITE,
      status: LeadStatus.NEW,
      priority: Priority.HIGH,
      repIdx: 1,
      notes: "Requested sandbox workspace and security overview.",
      createdDaysAgo: 2,
    },
  ];

  const leads = [];
  for (const item of leadSeeds) {
    const company = companies[item.companyIdx];
    const contact = item.contactIdx !== null ? contacts[item.contactIdx] : null;
    const owner = reps[item.repIdx];
    const lead = await prisma.lead.create({
      data: {
        fullName: item.fullName,
        email: item.email,
        phone: item.phone,
        companyName: company.name,
        companyId: company.id,
        contactId: contact?.id ?? null,
        source: item.source,
        status: item.status,
        priority: item.priority,
        notes: item.notes,
        assignedToId: owner.id,
        createdAt: daysAgo(item.createdDaysAgo),
      },
    });
    leads.push(lead);
  }

  const dealSeeds = [
    {
      title: "Northstar Enterprise CRM Rollout",
      estimatedValue: "48000.00",
      expectedCloseDate: daysAgo(10),
      stage: DealStage.WON,
      repIdx: 0,
      leadIdx: 0,
      companyIdx: 0,
      contactIdx: 0,
      wonAt: daysAgo(10),
      lostAt: null,
    },
    {
      title: "Veridian Clinical Sales Expansion",
      estimatedValue: "32500.00",
      expectedCloseDate: daysFromNow(14),
      stage: DealStage.NEGOTIATION,
      repIdx: 0,
      leadIdx: 1,
      companyIdx: 1,
      contactIdx: 1,
      wonAt: null,
      lostAt: null,
    },
    {
      title: "Kestrel Security SDR Suite",
      estimatedValue: "54000.00",
      expectedCloseDate: daysFromNow(21),
      stage: DealStage.PROPOSAL,
      repIdx: 1,
      leadIdx: 2,
      companyIdx: 2,
      contactIdx: 2,
      wonAt: null,
      lostAt: null,
    },
    {
      title: "Solstice Omnichannel Team License",
      estimatedValue: "29000.00",
      expectedCloseDate: daysAgo(5),
      stage: DealStage.WON,
      repIdx: 2,
      leadIdx: 4,
      companyIdx: 4,
      contactIdx: 4,
      wonAt: daysAgo(5),
      lostAt: null,
    },
    {
      title: "Beacon FinOps Automation Tier",
      estimatedValue: "21500.00",
      expectedCloseDate: daysFromNow(28),
      stage: DealStage.IN_DISCUSSION,
      repIdx: 2,
      leadIdx: 5,
      companyIdx: 5,
      contactIdx: 5,
      wonAt: null,
      lostAt: null,
    },
    {
      title: "Alder & Finch Legacy Replacement",
      estimatedValue: "18000.00",
      expectedCloseDate: daysAgo(20),
      stage: DealStage.LOST,
      repIdx: 0,
      leadIdx: 9,
      companyIdx: 3,
      contactIdx: 3,
      wonAt: null,
      lostAt: daysAgo(20),
    },
    {
      title: "Solstice Regional Expansion",
      estimatedValue: "36000.00",
      expectedCloseDate: daysAgo(18),
      stage: DealStage.WON,
      repIdx: 1,
      leadIdx: 16,
      companyIdx: 4,
      contactIdx: 4,
      wonAt: daysAgo(18),
      lostAt: null,
    },
    {
      title: "Northstar Freight Analytics Add-on",
      estimatedValue: "19500.00",
      expectedCloseDate: daysFromNow(35),
      stage: DealStage.NEW_OPPORTUNITY,
      repIdx: 0,
      leadIdx: 12,
      companyIdx: 0,
      contactIdx: 0,
      wonAt: null,
      lostAt: null,
    },
  ];

  const deals = [];
  for (const d of dealSeeds) {
    const owner = reps[d.repIdx];
    const deal = await prisma.deal.create({
      data: {
        title: d.title,
        estimatedValue: d.estimatedValue,
        expectedCloseDate: d.expectedCloseDate,
        stage: d.stage,
        assignedToId: owner.id,
        leadId: leads[d.leadIdx].id,
        companyId: companies[d.companyIdx].id,
        contactId: contacts[d.contactIdx].id,
        wonAt: d.wonAt,
        lostAt: d.lostAt,
      },
    });
    deals.push(deal);

    await prisma.dealStageHistory.create({
      data: {
        dealId: deal.id,
        fromStage: null,
        toStage: DealStage.NEW_OPPORTUNITY,
        changedById: owner.id,
        changedAt: daysAgo(25),
      },
    });

    if (d.stage !== DealStage.NEW_OPPORTUNITY) {
      await prisma.dealStageHistory.create({
        data: {
          dealId: deal.id,
          fromStage: DealStage.NEW_OPPORTUNITY,
          toStage: d.stage,
          changedById: owner.id,
          changedAt: daysAgo(4),
        },
      });
    }
  }

  await prisma.task.createMany({
    data: [
      {
        title: "Prepare redline review for Veridian legal",
        description: "Send updated MSA terms ahead of Thursday procurement call.",
        dueDate: daysFromNow(1),
        status: TaskStatus.PENDING,
        assignedToId: maya.id,
        leadId: leads[1].id,
        dealId: deals[1].id,
      },
      {
        title: "Follow up on Kestrel Security proposal deck",
        description: "Confirm seat pricing and onboarding dates with Hannah Park.",
        dueDate: daysAgo(2),
        status: TaskStatus.PENDING,
        assignedToId: marcus.id,
        leadId: leads[2].id,
        dealId: deals[2].id,
      },
      {
        title: "Schedule technical demo for Beacon FinOps",
        description: "Walk through automated qualification workflow and Gemini drafts.",
        dueDate: daysFromNow(3),
        status: TaskStatus.PENDING,
        assignedToId: priya.id,
        leadId: leads[5].id,
        dealId: deals[4].id,
      },
      {
        title: "Send Northstar kickoff checklist",
        description: "Confirm admin seat provisioning and import template.",
        dueDate: daysAgo(6),
        status: TaskStatus.COMPLETED,
        completedAt: daysAgo(6),
        assignedToId: maya.id,
        leadId: leads[0].id,
        dealId: deals[0].id,
      },
      {
        title: "Log executive check-in with Victor Chen",
        description: "Inbound high-priority AI copilot inquiry.",
        dueDate: daysFromNow(1),
        status: TaskStatus.PENDING,
        assignedToId: priya.id,
        leadId: leads[11].id,
      },
    ],
  });

  await prisma.activity.createMany({
    data: [
      {
        type: ActivityType.CALL,
        content: "Completed 30-minute discovery call with Devon Brooks regarding clinical sales team rollout.",
        createdById: maya.id,
        leadId: leads[1].id,
        dealId: deals[1].id,
        contactId: contacts[1].id,
      },
      {
        type: ActivityType.EMAIL,
        content: "Delivered formal proposal PDF for 45 SDR seats with annual discount schedule.",
        createdById: marcus.id,
        leadId: leads[2].id,
        dealId: deals[2].id,
        contactId: contacts[2].id,
      },
      {
        type: ActivityType.NOTE,
        content: "Legal sign-off completed and counter-signed order form archived.",
        createdById: priya.id,
        leadId: leads[4].id,
        dealId: deals[3].id,
        contactId: contacts[4].id,
      },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: maya.id,
        type: NotificationType.LEAD_ASSIGNED,
        title: "New lead assigned",
        message: "Nadia Kowalski (Northstar Logistics) was assigned to you.",
        linkUrl: `/leads/${leads[6].id}`,
        isRead: false,
      },
      {
        userId: marcus.id,
        type: NotificationType.TASK_OVERDUE,
        title: "Overdue follow-up task",
        message: "Follow up on Kestrel Security proposal deck is past due.",
        linkUrl: "/tasks",
        isRead: false,
      },
      {
        userId: admin.id,
        type: NotificationType.DEAL_UPDATED,
        title: "Deal closed won",
        message: "Solstice Omnichannel Team License ($29,000) moved to Won.",
        linkUrl: `/deals/${deals[3].id}`,
        isRead: false,
      },
    ],
  });

  console.log(
    `Seeded NEXORA CRM: 4 users, ${companies.length} companies, ${contacts.length} contacts, ${leads.length} leads, ${deals.length} deals.`
  );
}

function requireSeedPassword(variable: "SEED_ADMIN_PASSWORD" | "SEED_REP_DEFAULT_PASSWORD"): string {
  const value = process.env[variable];
  if (!value || value.length < 12 || /^(replace|change-me)/i.test(value)) {
    throw new Error(`${variable} must be set to a unique password with at least 12 characters before seeding.`);
  }
  return value;
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
