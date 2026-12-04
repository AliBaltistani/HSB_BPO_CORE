const SYSTEM_ACTIVITY_SUMMARY_KEYS: Record<string, string> = {
  "Fiche lead créée manuellement": "summaryCreatedManual",
  "Lead created manually": "summaryCreatedManual",
  "Note ajoutée": "summaryNoteAdded",
  "Note added": "summaryNoteAdded",
  "Fiche prospect mise à jour": "summaryLeadUpdated",
  "Lead details updated": "summaryLeadUpdated",
  "Campagne et fiche mises à jour": "summaryCampaignUpdated",
  "Campaign and lead details updated": "summaryCampaignUpdated",
};

/**
 * Formats safe lead phone display while keeping MISSING and INVALID distinct.
 */
export function formatPhoneDisplayLabel(
  phoneState: string | null | undefined,
  phoneMasked: string | null | undefined,
  labels: { missing: string; invalid: string }
): string {
  if (phoneState === "VALID" && phoneMasked) {
    return phoneMasked;
  }
  return phoneState === "INVALID" ? labels.invalid : labels.missing;
}

/**
 * Resolves localized headline labels for LeadActivity entries across queues and timelines.
 */
export function resolveActivityTitle(
  activity: {
    activityType: string;
    summary: string;
    dispositionCode?: string | null;
  },
  translators: {
    tOut: (code: string) => string;
    tHist: (key: string) => string;
  }
): string {
  if (activity.dispositionCode) {
    return translators.tOut(activity.dispositionCode);
  }
  const summaryKey = SYSTEM_ACTIVITY_SUMMARY_KEYS[activity.summary];
  if (summaryKey) {
    return translators.tHist(summaryKey);
  }
  if (activity.activityType === "NOTE") {
    return activity.summary;
  }
  return translators.tHist(`type${activity.activityType}`);
}

/**
 * Resolves the Call outcome button matching a lead's current status / latest call disposition.
 */
export function resolveActiveDispositionCode(
  statusCode: string,
  activities: ReadonlyArray<{
    activityType: string;
    dispositionCode?: string | null;
  }>,
  dispositions: ReadonlyArray<{ code: string; targetStatusCode: string }>
): string {
  if (statusCode === "NEW") {
    return "";
  }
  const latestOutcome = activities.find(
    (act) => act.activityType === "CALL_OUTCOME" && act.dispositionCode
  );
  if (latestOutcome?.dispositionCode) {
    const matched = dispositions.find(
      (d) =>
        d.code === latestOutcome.dispositionCode &&
        d.targetStatusCode === statusCode
    );
    if (matched) {
      return matched.code;
    }
  }
  return dispositions.find((d) => d.targetStatusCode === statusCode)?.code ?? "";
}
