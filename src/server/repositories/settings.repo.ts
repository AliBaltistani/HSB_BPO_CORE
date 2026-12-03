import { Prisma } from "@prisma/client";
import {
  ALL_SETTING_KEYS,
  SETTING_REGISTRY,
  getDefaultSettingsMap,
  type SettingKey,
} from "@/config/settingsRegistry";
import { prisma } from "@/server/db/prisma";

type SettingsMap = Record<SettingKey, string | number | boolean>;

export async function getAllSettingsMap(): Promise<SettingsMap> {
  const defaults = getDefaultSettingsMap();
  const rows = await prisma.systemSetting.findMany({
    select: {
      key: true,
      valueJson: true,
    },
  });

  const result: SettingsMap = { ...defaults };
  for (const row of rows) {
    if (row.key in SETTING_REGISTRY) {
      const typedKey = row.key as SettingKey;
      const expectedType = SETTING_REGISTRY[typedKey].type;
      if (typeof row.valueJson === expectedType) {
        result[typedKey] = row.valueJson as string | number | boolean;
      }
    }
  }

  return result;
}

export async function getPublicSettingsMap(): Promise<Partial<SettingsMap>> {
  const all = await getAllSettingsMap();
  const publicMap: Partial<SettingsMap> = {};
  for (const key of ALL_SETTING_KEYS) {
    if (SETTING_REGISTRY[key].isPublicToClient) {
      publicMap[key] = all[key];
    }
  }
  return publicMap;
}

export async function getSettingValue<K extends SettingKey>(
  key: K
): Promise<(typeof SETTING_REGISTRY)[K]["defaultValue"]> {
  const def = SETTING_REGISTRY[key];
  const row = await prisma.systemSetting.findUnique({
    where: { key },
    select: { valueJson: true },
  });

  if (row && typeof row.valueJson === def.type) {
    return row.valueJson as (typeof SETTING_REGISTRY)[K]["defaultValue"];
  }
  return def.defaultValue;
}

export async function upsertSettingValue(
  key: SettingKey,
  value: string | number | boolean,
  updatedById?: bigint | null
) {
  const def = SETTING_REGISTRY[key];
  if (typeof value !== def.type) {
    throw new Error(`Invalid type for setting ${key}: expected ${def.type}`);
  }

  return prisma.systemSetting.upsert({
    where: { key },
    create: {
      key,
      valueJson: value as Prisma.InputJsonValue,
      category: def.category,
      description: def.description,
      updatedById: updatedById ?? null,
    },
    update: {
      valueJson: value as Prisma.InputJsonValue,
      updatedById: updatedById ?? null,
    },
  });
}
