export type SettingType = "string" | "number" | "boolean";

export type SettingCategory = "ui" | "queue" | "workbench" | "import" | "security" | "auth" | "telephony";

export interface SettingDefinition<T = string | number | boolean> {
  key: string;
  category: SettingCategory;
  type: SettingType;
  defaultValue: T;
  description: string;
  isPublicToClient: boolean;
}

export const SETTING_REGISTRY = {
  "ui.defaultLocale": {
    key: "ui.defaultLocale",
    category: "ui",
    type: "string",
    defaultValue: "fr",
    description: "Default application UI language code (fr or en).",
    isPublicToClient: true,
  },
  "ui.appName": {
    key: "ui.appName",
    category: "ui",
    type: "string",
    defaultValue: "HSB BPO Core",
    description: "Application display name shown in layout headers and auth screen.",
    isPublicToClient: true,
  },
  "ui.brandAccentHex": {
    key: "ui.brandAccentHex",
    category: "ui",
    type: "string",
    defaultValue: "#7A1C33",
    description: "Primary burgundy accent hex token configured for HSB BPO Core.",
    isPublicToClient: true,
  },
  "queue.defaultPageSize": {
    key: "queue.defaultPageSize",
    category: "queue",
    type: "number",
    defaultValue: 25,
    description: "Default pagination page size for lead, callback, and history tables.",
    isPublicToClient: true,
  },
  "queue.maxPageSize": {
    key: "queue.maxPageSize",
    category: "queue",
    type: "number",
    defaultValue: 100,
    description: "Maximum rows per page permitted by paginated API endpoints.",
    isPublicToClient: false,
  },
  "workbench.retryNoAnswerCooldownHours": {
    key: "workbench.retryNoAnswerCooldownHours",
    category: "workbench",
    type: "number",
    defaultValue: 4,
    description:
      "Hours after a NO_ANSWER attempt before the same lead re-enters the active dial queue.",
    isPublicToClient: true,
  },
  "workbench.callbackLeadWindowMinutes": {
    key: "workbench.callbackLeadWindowMinutes",
    category: "workbench",
    type: "number",
    defaultValue: 15,
    description: "Upcoming callback highlight window in minutes for Agent Workbench.",
    isPublicToClient: true,
  },
  "import.defaultCountryCode": {
    key: "import.defaultCountryCode",
    category: "import",
    type: "string",
    defaultValue: "FR",
    description: "Default ISO 3166-1 alpha-2 country code for phone E.164 normalization.",
    isPublicToClient: true,
  },
  "import.maxRowsPerBatch": {
    key: "import.maxRowsPerBatch",
    category: "import",
    type: "number",
    defaultValue: 5000,
    description: "Maximum row count accepted per CSV/Excel import upload.",
    isPublicToClient: true,
  },
  "import.maxFileSizeMb": {
    key: "import.maxFileSizeMb",
    category: "import",
    type: "number",
    defaultValue: 10,
    description: "Maximum upload size in megabytes per import file.",
    isPublicToClient: true,
  },
  "import.defaultDistributionStrategy": {
    key: "import.defaultDistributionStrategy",
    category: "import",
    type: "string",
    defaultValue: "round_robin_team",
    description:
      "Default lead distribution strategy (round_robin_team, specific_agent, pool_unassigned).",
    isPublicToClient: true,
  },
  "security.phoneMaskPrefixDigits": {
    key: "security.phoneMaskPrefixDigits",
    category: "security",
    type: "number",
    defaultValue: 4,
    description: "Leading visible characters in masked phone numbers (e.g. +336).",
    isPublicToClient: true,
  },
  "security.phoneMaskSuffixDigits": {
    key: "security.phoneMaskSuffixDigits",
    category: "security",
    type: "number",
    defaultValue: 2,
    description: "Trailing visible digits in masked phone numbers.",
    isPublicToClient: true,
  },
  "security.requireStrictHttps": {
    key: "security.requireStrictHttps",
    category: "security",
    type: "boolean",
    defaultValue: true,
    description: "Enforce secure cookies and HSTS headers in production.",
    isPublicToClient: false,
  },
  "auth.maxFailedLogins": {
    key: "auth.maxFailedLogins",
    category: "auth",
    type: "number",
    defaultValue: 5,
    description: "Consecutive failed credential logins before temporary account lockout.",
    isPublicToClient: false,
  },
  "auth.lockoutMinutes": {
    key: "auth.lockoutMinutes",
    category: "auth",
    type: "number",
    defaultValue: 15,
    description: "Duration in minutes of temporary login lockout after maxFailedLogins.",
    isPublicToClient: false,
  },
  "auth.sessionMaxAgeHours": {
    key: "auth.sessionMaxAgeHours",
    category: "auth",
    type: "number",
    defaultValue: 12,
    description: "Maximum lifetime in hours for authenticated BPO sessions.",
    isPublicToClient: false,
  },
  "telephony.provider": {
    key: "telephony.provider",
    category: "telephony",
    type: "string",
    defaultValue: "none",
    description:
      "Active telephony connector mode (none, astra_broker). Kept as 'none' until Phase 8 sign-off.",
    isPublicToClient: true,
  },
  "telephony.dialPrefix": {
    key: "telephony.dialPrefix",
    category: "telephony",
    type: "string",
    defaultValue: "",
    description: "Optional outbound dialing prefix forwarded by server telephony broker.",
    isPublicToClient: false,
  },
} as const satisfies Record<string, SettingDefinition>;

export type SettingKey = keyof typeof SETTING_REGISTRY;

export const ALL_SETTING_KEYS = Object.keys(SETTING_REGISTRY) as SettingKey[];

export function getDefaultSettingsMap(): Record<SettingKey, string | number | boolean> {
  const result = {} as Record<SettingKey, string | number | boolean>;
  for (const key of ALL_SETTING_KEYS) {
    result[key] = SETTING_REGISTRY[key].defaultValue;
  }
  return result;
}
