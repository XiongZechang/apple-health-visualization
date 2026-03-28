export const DASHBOARD_MODULES = [
  "overview",
  "activity",
  "sleep-recovery",
  "heart-body",
  "workouts",
  "routes",
  "ecg"
] as const;

export type DashboardModuleId = (typeof DASHBOARD_MODULES)[number];

export type AggregationKind = "sum" | "avg" | "min" | "max" | "last";

export interface MetricDefinition {
  id: string;
  label: string;
  unit: string;
  aggregation: AggregationKind;
  description: string;
  module: DashboardModuleId;
}

export const METRIC_DEFINITIONS: MetricDefinition[] = [
  {
    id: "HKQuantityTypeIdentifierStepCount",
    label: "Steps",
    unit: "count",
    aggregation: "sum",
    description: "Daily total step count.",
    module: "activity"
  },
  {
    id: "HKQuantityTypeIdentifierDistanceWalkingRunning",
    label: "Walk + Run Distance",
    unit: "km",
    aggregation: "sum",
    description: "Daily walking and running distance.",
    module: "activity"
  },
  {
    id: "HKQuantityTypeIdentifierActiveEnergyBurned",
    label: "Active Energy",
    unit: "kcal",
    aggregation: "sum",
    description: "Daily active energy burn.",
    module: "activity"
  },
  {
    id: "HKQuantityTypeIdentifierAppleExerciseTime",
    label: "Exercise Minutes",
    unit: "min",
    aggregation: "sum",
    description: "Daily exercise minutes recorded by Apple.",
    module: "activity"
  },
  {
    id: "HKQuantityTypeIdentifierAppleStandTime",
    label: "Stand Minutes",
    unit: "min",
    aggregation: "sum",
    description: "Daily stand minutes.",
    module: "activity"
  },
  {
    id: "HKCategoryTypeIdentifierSleepAnalysis",
    label: "Sleep",
    unit: "hr",
    aggregation: "sum",
    description: "Sleep duration and stages derived from sleep analysis records.",
    module: "sleep-recovery"
  },
  {
    id: "HKQuantityTypeIdentifierRestingHeartRate",
    label: "Resting Heart Rate",
    unit: "count/min",
    aggregation: "avg",
    description: "Daily average resting heart rate.",
    module: "sleep-recovery"
  },
  {
    id: "HKQuantityTypeIdentifierHeartRateVariabilitySDNN",
    label: "HRV (SDNN)",
    unit: "ms",
    aggregation: "avg",
    description: "Heart rate variability trend.",
    module: "sleep-recovery"
  },
  {
    id: "HKQuantityTypeIdentifierRespiratoryRate",
    label: "Respiratory Rate",
    unit: "count/min",
    aggregation: "avg",
    description: "Breaths per minute during measurement windows.",
    module: "sleep-recovery"
  },
  {
    id: "HKQuantityTypeIdentifierOxygenSaturation",
    label: "Blood Oxygen",
    unit: "%",
    aggregation: "avg",
    description: "Blood oxygen saturation trend.",
    module: "sleep-recovery"
  },
  {
    id: "HKQuantityTypeIdentifierAppleSleepingWristTemperature",
    label: "Wrist Temperature",
    unit: "degC",
    aggregation: "avg",
    description: "Sleeping wrist temperature trend.",
    module: "sleep-recovery"
  },
  {
    id: "HKQuantityTypeIdentifierTimeInDaylight",
    label: "Time In Daylight",
    unit: "min",
    aggregation: "sum",
    description: "Minutes spent in daylight.",
    module: "sleep-recovery"
  },
  {
    id: "HKQuantityTypeIdentifierHeartRate",
    label: "Heart Rate",
    unit: "count/min",
    aggregation: "avg",
    description: "General heart rate samples.",
    module: "heart-body"
  },
  {
    id: "HKQuantityTypeIdentifierWalkingHeartRateAverage",
    label: "Walking Heart Rate Average",
    unit: "count/min",
    aggregation: "avg",
    description: "Average heart rate while walking.",
    module: "heart-body"
  },
  {
    id: "HKQuantityTypeIdentifierBodyMass",
    label: "Body Mass",
    unit: "kg",
    aggregation: "last",
    description: "Weight trend over time.",
    module: "heart-body"
  },
  {
    id: "HKQuantityTypeIdentifierBodyMassIndex",
    label: "BMI",
    unit: "count",
    aggregation: "last",
    description: "Body mass index trend.",
    module: "heart-body"
  },
  {
    id: "HKQuantityTypeIdentifierHeight",
    label: "Height",
    unit: "cm",
    aggregation: "last",
    description: "Height records from Apple Health.",
    module: "heart-body"
  }
];

export const METRIC_DEFINITION_MAP = new Map(
  METRIC_DEFINITIONS.map((definition) => [definition.id, definition])
);

