export type GrowthTrend = 'improving' | 'stable' | 'declining';
export type Sex = 'M' | 'F';

export interface WeightReading {
  date: string;
  weight_kg: number;
}

export interface ChildInput {
  child_id: string;
  age_months: number;
  sex: Sex;
  weight_kg: number;
  height_cm: number;
  muac_cm: number;
  growth_trend: GrowthTrend;
  recent_weight_history?: WeightReading[];
  nickname?: string | null;
  avatar?: string | null;
}

export interface MealEntry {
  dish_id: string;
  dish_name: string;
  servings: number;
  serving_size_g: number;
}

export interface NutrientSummary {
  total_energy_kcal: number;
  total_protein_g: number;
  total_fat_g: number;
  total_carbs_g: number;
  total_fiber_g: number;
  total_sugar_g: number;
  total_calcium_mg: number;
  total_iron_mg: number;
  total_zinc_mg: number;
  total_vitamin_c_mg: number;
  total_thiamin_mg: number;
  total_folate_mcg: number;
  avg_glycemic_index: number;
  nova_breakdown: Record<string | number, number>;
}

export interface RuleFired {
  rule_id: string;
  antecedents: Record<string, string>;
  strength: number;
  expert_cf: number;
  conclusion_category: string;
  conclusion_level: string;
}

export interface CombinedConfidence {
  high: number;
  moderate: number;
  low: number;
}

export interface DietaryRisk {
  nutrient_gaps: string[];
  excess_nutrients: string[];
  nova_breakdown: Record<string, number>;
  avg_glycemic_index?: number | null;
}

export interface TraceMetadata {
  /** Age-appropriate WHO z-score: weight-for-height up to 5 y, BMI-for-age after */
  growth_z?: number | null;
  growth_indicator?: 'weight_for_height' | 'bmi_for_age' | null;
  bmi?: number | null;
  /** Older traces only (before growth_z) */
  weight_for_height_z?: number;
  muac_risk_band?: string;
  [key: string]: any;
}

export interface TraceObject {
  child_id: string;
  timestamp: string;
  fuzzification: Record<string, Record<string, number>>;
  rules_fired: RuleFired[];
  combined_confidence: CombinedConfidence;
  dietary_risk?: DietaryRisk | null;
  danger_signs?: DangerSign[];
  decision?: { method: string; min_cf: number; chosen_by: 'severity' | 'max_cf' | 'danger_sign' | 'none' };
  final_risk_level: string;
  final_confidence: number;
  _metadata?: TraceMetadata;
}

/** A single WHO cut-off that sets the risk level on its own (e.g. MUAC < 11.5 cm). */
export interface DangerSign {
  id: string;
  field: string;
  value: number;
  below: number;
  level: string;
  cf: number;
  reason: string;
}

export interface LLMExplanation {
  parent_message: string;
  suggested_next_step: string;
  clinician_note: string;
}

export interface AssessResponse {
  trace_id: number;
  trace: TraceObject;
  explanation: LLMExplanation;
}

export interface ChildHistoryItem {
  timestamp: string;
  final_risk_level: string;
  final_confidence: number;
  has_override: boolean;
}

export interface Dish {
  record_id: string;
  dish_name: string;
  base_ingredient?: string;
  category?: string;
  cooking_method?: string;
  fat_medium_used?: string;
  energy_kcal: number;
  protein_g: number;
  total_fat_g?: number;
  carbohydrate_g?: number;
  dietary_fiber_g?: number;
  sugars_g?: number;
  glycemic_index?: number;
  glycemic_index_est?: number;
  nova_group?: number;
}

export interface MealLogRecord {
  id: number;
  log_date: string;
  meal_slot: MealSlot | null;
  source: LogSource | null;
  meals: MealEntry[];
  nutrient_summary: NutrientSummary | null;
  created_at: string;
}

export interface ChildOverview {
  child: ChildInput;
  latest_assessment: (AssessResponse & {
    clinician_override: string | null;
    override_reason: string | null;
  }) | null;
  meal_logs: MealLogRecord[];
}

export interface MealLogResponse {
  id: number;
  child_id: string;
  date: string;
  meal_slot: MealSlot | null;
  source: LogSource;
  meals_count: number;
  nutrient_summary: NutrientSummary;
}

export interface ScanDish {
  record_id: string;
  dish_name: string;
  category: string;
  energy_kcal: number;
  protein_g: number;
  total_fat_g: number;
  carbohydrate_g: number;
  sugars_g: number;
  sodium_mg: number;
}

export interface FoodComponent {
  base_ingredient: string;
  cooking_method: string;
  fat_medium: string;
  grams: number;
  matched: boolean;
  confidence: number;
  possible_match: boolean;
  energy_kcal: number;
  dish: ScanDish | null;
}

export interface IdentifiedFood {
  name: string;
  model_confidence: number;
  components: FoodComponent[];
}

export interface MealTotals {
  energy_kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number;
  sugar_g: number;
  added_sugar_g: number;
  sodium_mg: number;
}

export interface FoodAlert {
  type: 'high_sugar' | 'high_sodium' | 'low_protein' | 'allergen' | string;
  message: string;
  value?: number | null;
  meal_limit?: number | null;
  allergen?: string | null;
  sources?: string[] | null;
}

export interface FoodScanResult {
  is_food: boolean;
  model: string;
  latency_ms: number;
  items: IdentifiedFood[];
  unmatched: string[];
  totals: MealTotals;
  alerts: FoodAlert[];
}

export interface ScanSummaryResult {
  totals: MealTotals;
  alerts: FoodAlert[];
}

export interface PackagedProduct {
  record_id: string;
  barcode: string;
  dish_name: string;
  category: string;
  energy_kcal: number;
  protein_g: number;
  total_fat_g: number;
  carbohydrate_g: number;
  dietary_fiber_g: number;
  sugars_g: number;
  added_sugars_g: number | null;
  sodium_mg: number;
  nova_group: number;
  serving_g: number;
  allergens: string[];
  source: string;
  fetched_at: string;
}

export interface PackagedLookupResult {
  product: PackagedProduct;
  cached: boolean;
  serving_totals: MealTotals;
  alerts: FoodAlert[];
}

export type Role = 'parent' | 'clinician';

export interface Me {
  user_id: string;
  email: string | null;
  role: Role;
}

export interface ChildListItem {
  child_id: string;
  age_months: number;
  sex: Sex;
  nickname: string | null;
  avatar: string | null;
  updated_at: string;
  latest_risk: string | null;
}

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

// Tracked nutrients, as named in backend/config/intake.yaml
export type IntakeNutrientKey = 'energy' | 'protein' | 'iron' | 'calcium' | 'fiber' | 'vitamin_c' | 'sugar';

export interface IntakeTarget {
  target: number;
  unit: string;
  kind: 'need' | 'limit';
  label: string;
}

export type IntakeStatus = 'low' | 'good' | 'high' | 'ok' | 'over';

export interface IntakeAmount {
  amount: number;
  pct: number;
  status: IntakeStatus;
}

export interface IntakeDay {
  date: string;
  logged: boolean;
  // Dish names per slot; 'other' holds logs saved without a slot
  slots: Record<string, string[]>;
  // How much of each nutrient each meal gave: slot -> nutrient -> amount
  slot_amounts: Record<string, Record<string, number>>;
  nutrients: Record<string, IntakeAmount>;
  nutrient_summary: NutrientSummary | null;
}

export interface IntakeResponse {
  child_id: string;
  age_months: number;
  age_group: string;
  meal_slots: MealSlot[];
  targets: Record<string, IntakeTarget>;
  status_bands: { low_below_pct: number; high_above_pct: number };
  kid_mode: {
    power_unlock_pct: number;
    foods: KidFood[];
    portions: KidPortion[];
    zen: { energy_min_pct: number; energy_max_pct: number };
  };
  days: IntakeDay[];
  today: IntakeDay;
  period: {
    days: number;
    days_logged: number;
    average: Record<string, IntakeAmount> | null;
  };
  // What to add next today, aimed at the lowest nutrients (backend/config/suggestions.yaml)
  suggestions: FoodSuggestion[];
}

export interface FoodSuggestion {
  nutrient: string;
  food_key: string;
  label: string;
  emoji: string;
  dish_id: string;
  grams: number;
  kcal: number;
  gives_pct: number; // % of today's target for `nutrient` in one portion
  also_helps: string[];
}

export type LogSource = 'child' | 'parent';

// Everyday foods a child can tap in kid mode (backend/config/intake.yaml)
export interface KidFood {
  key: string;
  emoji: string;
  label: string;
  dish_id: string;
  grams: number;
}

export interface KidPortion {
  key: string;
  emoji: string;
  label: string;
  factor: number;
}
