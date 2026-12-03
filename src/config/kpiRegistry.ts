export interface KpiDefinition {
  id: string;
  labelKey: string;
  unit: "count" | "percent";
  description: string;
}

export const KPI_REGISTRY: readonly KpiDefinition[] = [
  {
    id: "totalAssigned",
    labelKey: "dashboard.kpi.totalAssigned",
    unit: "count",
    description: "Active leads currently owned within selected scope.",
  },
  {
    id: "uniqueWorked",
    labelKey: "dashboard.kpi.uniqueWorked",
    unit: "count",
    description: "Distinct leads with at least one call or status activity in date range.",
  },
  {
    id: "interestedCount",
    labelKey: "dashboard.kpi.interested",
    unit: "count",
    description: "Leads currently qualified as Interested or moved to Interested stage.",
  },
  {
    id: "appointmentsCount",
    labelKey: "dashboard.kpi.appointments",
    unit: "count",
    description: "Scheduled or confirmed RDV appointments in selected scope.",
  },
  {
    id: "pendingCallbacks",
    labelKey: "dashboard.kpi.pendingCallbacks",
    unit: "count",
    description: "Active pending callbacks across selected leads.",
  },
  {
    id: "dueTodayCallbacks",
    labelKey: "dashboard.kpi.dueTodayCallbacks",
    unit: "count",
    description: "Pending callbacks due between now and end of business day (Europe/Paris).",
  },
  {
    id: "overdueCallbacks",
    labelKey: "dashboard.kpi.overdueCallbacks",
    unit: "count",
    description: "Pending callbacks whose scheduled time is strictly in the past.",
  },
  {
    id: "qualificationRate",
    labelKey: "dashboard.kpi.qualificationRate",
    unit: "percent",
    description: "Percentage of worked leads resulting in Interested or Appointment.",
  },
] as const;

export function computeSafeRatio(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  const pct = (numerator / denominator) * 100;
  return Number.isFinite(pct) ? Math.round(pct * 10) / 10 : 0;
}
