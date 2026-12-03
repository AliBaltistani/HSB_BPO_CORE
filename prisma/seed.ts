import { PrismaClient, DataScope, ActivityType, CallbackStatus, AppointmentStatus, Prisma } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { ALL_PERMISSION_CODES, PERMISSIONS, PERMISSION_DESCRIPTIONS } from "../src/config/permissionsRegistry";
import { ALL_SETTING_KEYS, SETTING_REGISTRY } from "../src/config/settingsRegistry";
import { normalizeAndProtectPhone, normalizeEmail } from "../src/server/crypto/phone";

const prisma = new PrismaClient();

const DEFAULT_SEED_PASSWORD = "ChangeMe!Bpo2026";

async function main() {
  const seedPassword = DEFAULT_SEED_PASSWORD;
  const defaultPasswordHash = await hash(seedPassword);

  // 1. Seed Permissions
  for (const code of ALL_PERMISSION_CODES) {
    const meta = PERMISSION_DESCRIPTIONS[code];
    await prisma.permission.upsert({
      where: { code },
      create: {
        code,
        module: meta.module,
        description: meta.description,
      },
      update: {
        module: meta.module,
        description: meta.description,
      },
    });
  }

  const allPermissions = await prisma.permission.findMany();
  const permByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

  // 2. Seed Roles
  const roleSpecs: Array<{
    code: "ADMIN" | "MANAGER" | "AGENT";
    name: string;
    dataScope: DataScope;
    description: string;
    permissions: string[];
  }> = [
    {
      code: "ADMIN",
      name: "Administrator",
      dataScope: DataScope.ALL,
      description: "Full administrative, security, campaign, and data access.",
      permissions: [...ALL_PERMISSION_CODES],
    },
    {
      code: "MANAGER",
      name: "Supervisor / Manager",
      dataScope: DataScope.TEAM,
      description: "Team and campaign management, queue reassignment, imports, and KPI dashboard.",
      permissions: [
        PERMISSIONS.WORKBENCH_ACCESS,
        PERMISSIONS.WORKBENCH_CALL_INITIATE,
        PERMISSIONS.LEADS_VIEW,
        PERMISSIONS.LEADS_VIEW_TEAM,
        PERMISSIONS.LEADS_EDIT,
        PERMISSIONS.LEADS_ASSIGN,
        PERMISSIONS.LEADS_EXPORT_MASKED,
        PERMISSIONS.CALLBACKS_MANAGE,
        PERMISSIONS.APPOINTMENTS_MANAGE,
        PERMISSIONS.PIPELINE_VIEW,
        PERMISSIONS.PIPELINE_MOVE,
        PERMISSIONS.DASHBOARD_VIEW_OWN,
        PERMISSIONS.DASHBOARD_VIEW_TEAM,
        PERMISSIONS.IMPORTS_EXECUTE,
        PERMISSIONS.IMPORTS_RESOLVE_DUPLICATES,
        PERMISSIONS.IMPORTS_REVERT,
      ],
    },
    {
      code: "AGENT",
      name: "BPO Agent",
      dataScope: DataScope.OWN,
      description: "Daily Agent Workbench, own leads queue, callbacks, appointments, and Kanban.",
      permissions: [
        PERMISSIONS.WORKBENCH_ACCESS,
        PERMISSIONS.WORKBENCH_CALL_INITIATE,
        PERMISSIONS.LEADS_VIEW,
        PERMISSIONS.LEADS_EDIT,
        PERMISSIONS.CALLBACKS_MANAGE,
        PERMISSIONS.APPOINTMENTS_MANAGE,
        PERMISSIONS.PIPELINE_VIEW,
        PERMISSIONS.PIPELINE_MOVE,
        PERMISSIONS.DASHBOARD_VIEW_OWN,
      ],
    },
  ];

  const roleIdByCode = new Map<string, bigint>();
  for (const spec of roleSpecs) {
    const role = await prisma.role.upsert({
      where: { code: spec.code },
      create: {
        code: spec.code,
        name: spec.name,
        dataScope: spec.dataScope,
        description: spec.description,
      },
      update: {
        name: spec.name,
        dataScope: spec.dataScope,
        description: spec.description,
      },
    });
    roleIdByCode.set(spec.code, role.id);

    for (const permCode of spec.permissions) {
      const permissionId = permByCode.get(permCode);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        create: { roleId: role.id, permissionId },
        update: {},
      });
    }
  }

  // 3. Seed Fictional Dev/Test Users
  const userSpecs = [
    {
      email: "admin@hsb-bpo.test",
      fullName: "Admin HSB",
      agentCode: "ADMIN01",
      sipExtension: null,
      roleCode: "ADMIN",
      locale: "fr",
    },
    {
      email: "manager@hsb-bpo.test",
      fullName: "Sophie Martin",
      agentCode: "MGR01",
      sipExtension: "PJSIP/1901",
      roleCode: "MANAGER",
      locale: "fr",
    },
    {
      email: "agent1802@hsb-bpo.test",
      fullName: "Karim Benali",
      agentCode: "1802",
      sipExtension: "PJSIP/1802",
      roleCode: "AGENT",
      locale: "fr",
    },
    {
      email: "agent1803@hsb-bpo.test",
      fullName: "Claire Dubois",
      agentCode: "1803",
      sipExtension: "PJSIP/1803",
      roleCode: "AGENT",
      locale: "fr",
    },
    {
      email: "agent1804@hsb-bpo.test",
      fullName: "Luc Moreau",
      agentCode: "1804",
      sipExtension: "PJSIP/1804",
      roleCode: "AGENT",
      locale: "fr",
    },
  ] as const;

  const userIdByEmail = new Map<string, bigint>();
  for (const u of userSpecs) {
    const roleId = roleIdByCode.get(u.roleCode)!;
    const record = await prisma.user.upsert({
      where: { email: u.email },
      create: {
        email: u.email,
        passwordHash: defaultPasswordHash,
        fullName: u.fullName,
        agentCode: u.agentCode,
        sipExtension: u.sipExtension,
        roleId,
        locale: u.locale,
        isActive: true,
      },
      update: {
        fullName: u.fullName,
        agentCode: u.agentCode,
        sipExtension: u.sipExtension,
        roleId,
      },
    });
    userIdByEmail.set(u.email, record.id);
  }

  const managerId = userIdByEmail.get("manager@hsb-bpo.test")!;
  const agent1802Id = userIdByEmail.get("agent1802@hsb-bpo.test")!;
  const agent1803Id = userIdByEmail.get("agent1803@hsb-bpo.test")!;
  const agent1804Id = userIdByEmail.get("agent1804@hsb-bpo.test")!;
  const adminId = userIdByEmail.get("admin@hsb-bpo.test")!;

  // 4. Seed Teams & Memberships
  const teamA = await prisma.team.upsert({
    where: { code: "TEAM_POLARIS_A" },
    create: {
      code: "TEAM_POLARIS_A",
      name: "Équipe Polaris A",
      managerId,
      isActive: true,
    },
    update: {
      name: "Équipe Polaris A",
      managerId,
    },
  });

  const teamB = await prisma.team.upsert({
    where: { code: "TEAM_POLARIS_B" },
    create: {
      code: "TEAM_POLARIS_B",
      name: "Équipe Polaris B",
      isActive: true,
    },
    update: {
      name: "Équipe Polaris B",
    },
  });

  for (const [teamId, userId] of [
    [teamA.id, managerId],
    [teamA.id, agent1802Id],
    [teamA.id, agent1803Id],
    [teamB.id, agent1804Id],
  ] as const) {
    await prisma.teamMember.upsert({
      where: { teamId_userId: { teamId, userId } },
      create: { teamId, userId },
      update: {},
    });
  }

  // 5. Seed Campaigns (with dynamic JSON field schemas)
  const campaignCee = await prisma.campaign.upsert({
    where: { code: "CEE_B2B" },
    create: {
      code: "CEE_B2B",
      name: "CEE Énergie B2B",
      description: "Qualification énergétique tertiaire et industrielle.",
      fieldSchema: [
        { key: "surfaceM2", label: "Surface (m²)", type: "number" },
        { key: "heatingType", label: "Type de chauffage", type: "text" },
        { key: "siret", label: "SIRET", type: "text" },
      ],
      isActive: true,
    },
    update: {
      name: "CEE Énergie B2B",
    },
  });

  const campaignInsurance = await prisma.campaign.upsert({
    where: { code: "ASSURANCE_DECENNALE" },
    create: {
      code: "ASSURANCE_DECENNALE",
      name: "Assurance Décennale BTP",
      description: "Prospection artisans et entreprises du bâtiment.",
      fieldSchema: [
        { key: "annualTurnover", label: "CA annuel (€)", type: "number" },
        { key: "tradeCode", label: "Corps de métier", type: "text" },
      ],
      isActive: true,
    },
    update: {
      name: "Assurance Décennale BTP",
    },
  });

  const campaignMedico = await prisma.campaign.upsert({
    where: { code: "MEDICO_JOB" },
    create: {
      code: "MEDICO_JOB",
      name: "Recrutement Médical",
      description: "Campagne dédiée cabinets médicaux (Équipe B).",
      fieldSchema: [
        { key: "specialty", label: "Spécialité", type: "text" },
        { key: "region", label: "Région", type: "text" },
      ],
      isActive: true,
    },
    update: {
      name: "Recrutement Médical",
    },
  });

  for (const [campaignId, teamId] of [
    [campaignCee.id, teamA.id],
    [campaignInsurance.id, teamA.id],
    [campaignInsurance.id, teamB.id],
    [campaignMedico.id, teamB.id],
  ] as const) {
    await prisma.campaignTeam.upsert({
      where: { campaignId_teamId: { campaignId, teamId } },
      create: { campaignId, teamId },
      update: {},
    });
  }

  // 6. Seed 5 Pipeline Stages
  const stageSpecs = [
    { code: "NEW", labelKey: "stages.NEW", sortOrder: 1, colorToken: "info", isTerminal: false },
    { code: "IN_PROGRESS", labelKey: "stages.IN_PROGRESS", sortOrder: 2, colorToken: "warning", isTerminal: false },
    { code: "INTERESTED", labelKey: "stages.INTERESTED", sortOrder: 3, colorToken: "success", isTerminal: false },
    { code: "APPOINTMENT_CONFIRMED", labelKey: "stages.APPOINTMENT_CONFIRMED", sortOrder: 4, colorToken: "purple", isTerminal: false },
    { code: "LOST_INVALID", labelKey: "stages.LOST_INVALID", sortOrder: 5, colorToken: "danger", isTerminal: true },
  ] as const;

  const stageByCode = new Map<string, bigint>();
  for (const st of stageSpecs) {
    const row = await prisma.pipelineStage.upsert({
      where: { code: st.code },
      create: st,
      update: {
        labelKey: st.labelKey,
        sortOrder: st.sortOrder,
        colorToken: st.colorToken,
        isTerminal: st.isTerminal,
      },
    });
    stageByCode.set(st.code, row.id);
  }

  // 7. Seed 7 Lead Statuses
  const statusSpecs = [
    { code: "NEW", labelKey: "statuses.NEW", stageCode: "NEW", colorToken: "info" },
    { code: "IN_PROGRESS", labelKey: "statuses.IN_PROGRESS", stageCode: "IN_PROGRESS", colorToken: "warning" },
    { code: "NO_ANSWER", labelKey: "statuses.NO_ANSWER", stageCode: "IN_PROGRESS", colorToken: "warning" },
    { code: "CALLBACK", labelKey: "statuses.CALLBACK", stageCode: "IN_PROGRESS", colorToken: "warning" },
    { code: "INTERESTED", labelKey: "statuses.INTERESTED", stageCode: "INTERESTED", colorToken: "success" },
    { code: "APPOINTMENT_CONFIRMED", labelKey: "statuses.APPOINTMENT_CONFIRMED", stageCode: "APPOINTMENT_CONFIRMED", colorToken: "purple" },
    { code: "LOST_INVALID", labelKey: "statuses.LOST_INVALID", stageCode: "LOST_INVALID", colorToken: "danger" },
  ] as const;

  const statusByCode = new Map<string, { id: bigint; stageId: bigint }>();
  for (const ls of statusSpecs) {
    const defaultStageId = stageByCode.get(ls.stageCode)!;
    const row = await prisma.leadStatus.upsert({
      where: { code: ls.code },
      create: {
        code: ls.code,
        labelKey: ls.labelKey,
        defaultStageId,
        colorToken: ls.colorToken,
      },
      update: {
        labelKey: ls.labelKey,
        defaultStageId,
        colorToken: ls.colorToken,
      },
    });
    statusByCode.set(ls.code, { id: row.id, stageId: defaultStageId });
  }

  // 8. Seed 6 Next Action Types
  const nextActionSpecs = [
    { code: "CALL_FIRST", labelKey: "nextActions.CALL_FIRST", sortOrder: 1 },
    { code: "CALLBACK_SCHEDULED", labelKey: "nextActions.CALLBACK_SCHEDULED", sortOrder: 2 },
    { code: "RETRY_CALL", labelKey: "nextActions.RETRY_CALL", sortOrder: 3 },
    { code: "SEND_PROPOSAL", labelKey: "nextActions.SEND_PROPOSAL", sortOrder: 4 },
    { code: "PREPARE_RDV", labelKey: "nextActions.PREPARE_RDV", sortOrder: 5 },
    { code: "NONE", labelKey: "nextActions.NONE", sortOrder: 6 },
  ] as const;

  const nextActionByCode = new Map<string, bigint>();
  for (const na of nextActionSpecs) {
    const row = await prisma.nextActionType.upsert({
      where: { code: na.code },
      create: na,
      update: { labelKey: na.labelKey, sortOrder: na.sortOrder },
    });
    nextActionByCode.set(na.code, row.id);
  }

  // 9. Seed 6 Required Client Dispositions
  const dispositionSpecs = [
    {
      code: "NO_ANSWER",
      labelKey: "outcomes.NO_ANSWER",
      targetStatus: "NO_ANSWER",
      nextAction: "RETRY_CALL",
      requiresCallback: false,
      requiresAppointment: false,
      countsAsWorked: true,
      countsAsReached: false,
      sortOrder: 1,
    },
    {
      code: "CALLBACK",
      labelKey: "outcomes.CALLBACK",
      targetStatus: "CALLBACK",
      nextAction: "CALLBACK_SCHEDULED",
      requiresCallback: true,
      requiresAppointment: false,
      countsAsWorked: true,
      countsAsReached: true,
      sortOrder: 2,
    },
    {
      code: "INTERESTED",
      labelKey: "outcomes.INTERESTED",
      targetStatus: "INTERESTED",
      nextAction: "SEND_PROPOSAL",
      requiresCallback: false,
      requiresAppointment: false,
      countsAsWorked: true,
      countsAsReached: true,
      sortOrder: 3,
    },
    {
      code: "APPOINTMENT",
      labelKey: "outcomes.APPOINTMENT",
      targetStatus: "APPOINTMENT_CONFIRMED",
      nextAction: "PREPARE_RDV",
      requiresCallback: false,
      requiresAppointment: true,
      countsAsWorked: true,
      countsAsReached: true,
      sortOrder: 4,
    },
    {
      code: "NOT_INTERESTED",
      labelKey: "outcomes.NOT_INTERESTED",
      targetStatus: "LOST_INVALID",
      nextAction: "NONE",
      requiresCallback: false,
      requiresAppointment: false,
      countsAsWorked: true,
      countsAsReached: true,
      sortOrder: 5,
    },
    {
      code: "WRONG_NUMBER",
      labelKey: "outcomes.WRONG_NUMBER",
      targetStatus: "LOST_INVALID",
      nextAction: "NONE",
      requiresCallback: false,
      requiresAppointment: false,
      countsAsWorked: true,
      countsAsReached: false,
      sortOrder: 6,
    },
  ] as const;

  for (const disp of dispositionSpecs) {
    const targetStatusId = statusByCode.get(disp.targetStatus)!.id;
    const defaultNextActionId = nextActionByCode.get(disp.nextAction)!;
    await prisma.disposition.upsert({
      where: { code: disp.code },
      create: {
        code: disp.code,
        labelKey: disp.labelKey,
        targetStatusId,
        defaultNextActionId,
        requiresCallback: disp.requiresCallback,
        requiresAppointment: disp.requiresAppointment,
        countsAsWorked: disp.countsAsWorked,
        countsAsReached: disp.countsAsReached,
        sortOrder: disp.sortOrder,
      },
      update: {
        labelKey: disp.labelKey,
        targetStatusId,
        defaultNextActionId,
        requiresCallback: disp.requiresCallback,
        requiresAppointment: disp.requiresAppointment,
        countsAsWorked: disp.countsAsWorked,
        countsAsReached: disp.countsAsReached,
        sortOrder: disp.sortOrder,
      },
    });
  }

  // 10. Seed Default System Settings (preserve existing overrides)
  for (const key of ALL_SETTING_KEYS) {
    const def = SETTING_REGISTRY[key];
    await prisma.systemSetting.upsert({
      where: { key },
      create: {
        key,
        valueJson: def.defaultValue as Prisma.InputJsonValue,
        category: def.category,
        description: def.description,
        updatedById: adminId,
      },
      update: {},
    });
  }

  // 11. Seed Sample Operational Leads Idempotently
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const twoHoursAhead = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const threeDaysAhead = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const sampleLeads = [
    {
      campaignId: campaignCee.id,
      companyName: "Entreprise Alpha",
      contactName: "Marc Laurent",
      contactRole: "Directeur Technique",
      city: "Lyon",
      postalCode: "69002",
      email: "m.laurent@alpha-exemple.test",
      phone: "+33612345601",
      statusCode: "CALLBACK",
      nextActionCode: "CALLBACK_SCHEDULED",
      ownerId: agent1802Id,
      notesSummary: "Souhaite comparer le chiffrage LED entrepôt avant vendredi.",
      extra: { surfaceM2: 3200, heatingType: "Gaz industriel", siret: "80123456700012" },
      callbackAt: oneHourAgo, // Overdue callback (Tier 1)
    },
    {
      campaignId: campaignCee.id,
      companyName: "Entreprise Bêta",
      contactName: "Julie Bernard",
      contactRole: "Gérante",
      city: "Nantes",
      postalCode: "44000",
      email: "j.bernard@beta-exemple.test",
      phone: "+33612345602",
      statusCode: "CALLBACK",
      nextActionCode: "CALLBACK_SCHEDULED",
      ownerId: agent1802Id,
      notesSummary: "Disponible cet après-midi pour valider le dossier CEE.",
      extra: { surfaceM2: 1450, heatingType: "PAC Air/Eau", siret: "80234567800021" },
      callbackAt: twoHoursAhead, // Due today callback (Tier 2)
    },
    {
      campaignId: campaignCee.id,
      companyName: "Entreprise Gamma",
      contactName: "Thomas Petit",
      contactRole: "Responsable Achats",
      city: "Toulouse",
      postalCode: "31000",
      email: "t.petit@gamma-exemple.test",
      phone: "+33612345603",
      statusCode: "NEW",
      nextActionCode: "CALL_FIRST",
      ownerId: agent1802Id,
      notesSummary: null,
      extra: { surfaceM2: 2100, heatingType: "Électrique", siret: "80345678900039" },
    },
    {
      campaignId: campaignInsurance.id,
      companyName: "Entreprise Epsilon",
      contactName: "Nadia Roux",
      contactRole: "Dirigeante BTP",
      city: "Marseille",
      postalCode: "13008",
      email: "n.roux@epsilon-exemple.test",
      phone: "+33612345604",
      statusCode: "APPOINTMENT_CONFIRMED",
      nextActionCode: "PREPARE_RDV",
      ownerId: agent1802Id,
      notesSummary: "RDV confirmé pour audit garantie décennale gros œuvre.",
      extra: { annualTurnover: 850000, tradeCode: "Maçonnerie générale" },
      appointmentAt: threeDaysAhead,
    },
    {
      campaignId: campaignCee.id,
      companyName: "Entreprise Zêta",
      contactName: "Antoine Girard",
      contactRole: "Gérant",
      city: "Lille",
      postalCode: "59000",
      email: "a.girard@zeta-exemple.test",
      phone: null, // Intentionally missing phone to verify uncallable guard
      statusCode: "NEW",
      nextActionCode: "CALL_FIRST",
      ownerId: agent1803Id,
      notesSummary: "Lead sans numéro valide - attente enrichissement.",
      extra: { surfaceM2: 900 },
    },
    {
      campaignId: campaignMedico.id,
      companyName: "Cabinet Delta",
      contactName: "Dr. Hélène Simon",
      contactRole: "Associée",
      city: "Bordeaux",
      postalCode: "33000",
      email: "h.simon@delta-exemple.test",
      phone: "+33612345606",
      statusCode: "INTERESTED",
      nextActionCode: "SEND_PROPOSAL",
      ownerId: agent1804Id,
      notesSummary: "Équipe B - intéressée par solution remplacement été.",
      extra: { specialty: "Médecine générale", region: "Nouvelle-Aquitaine" },
    },
  ];

  for (const item of sampleLeads) {
    const existing = await prisma.lead.findFirst({
      where: {
        campaignId: item.campaignId,
        companyName: item.companyName,
      },
      select: { id: true },
    });

    if (existing) {
      continue;
    }

    const protectedPhone = normalizeAndProtectPhone(item.phone, "FR", 4, 2);
    const statusMeta = statusByCode.get(item.statusCode)!;
    const nextActionTypeId = nextActionByCode.get(item.nextActionCode)!;

    await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.create({
        data: {
          campaignId: item.campaignId,
          companyName: item.companyName,
          contactName: item.contactName,
          contactRole: item.contactRole,
          city: item.city,
          postalCode: item.postalCode,
          country: "FR",
          emailNormalized: normalizeEmail(item.email),
          phoneCiphertext: protectedPhone.phoneCiphertext,
          phoneMasked: protectedPhone.phoneMasked,
          phoneHash: protectedPhone.phoneHash,
          phoneState: protectedPhone.phoneState,
          statusId: statusMeta.id,
          stageId: statusMeta.stageId,
          nextActionTypeId,
          notesSummary: item.notesSummary,
          extra: item.extra as Prisma.InputJsonValue,
          lastActivityAt: now,
          createdById: adminId,
        },
      });

      await tx.leadAssignment.create({
        data: {
          leadId: lead.id,
          agentId: item.ownerId,
          assignedById: managerId,
          isActive: true,
          activeLeadId: lead.id,
          reason: "Initial seed assignment",
        },
      });

      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          actorId: managerId,
          activityType: ActivityType.ASSIGNMENT,
          nextStatusId: statusMeta.id,
          nextStageId: statusMeta.stageId,
          toAgentId: item.ownerId,
          summary: `Lead attribué initialement (${item.companyName})`,
          notes: item.notesSummary,
        },
      });

      if ("callbackAt" in item && item.callbackAt) {
        await tx.callback.create({
          data: {
            leadId: lead.id,
            assignedToId: item.ownerId,
            scheduledAt: item.callbackAt,
            status: CallbackStatus.PENDING,
            pendingLeadId: lead.id,
            notes: item.notesSummary,
          },
        });
      }

      if ("appointmentAt" in item && item.appointmentAt) {
        await tx.appointment.create({
          data: {
            leadId: lead.id,
            agentId: item.ownerId,
            campaignId: item.campaignId,
            scheduledAt: item.appointmentAt,
            locationOrChannel: "Visio / Téléphone commercial",
            status: AppointmentStatus.CONFIRMED,
            confirmedById: item.ownerId,
            notes: item.notesSummary,
          },
        });
      }
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log("HSB BPO Core seed completed cleanly.");
  })
  .catch(async (error) => {
    console.error("Seed failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
