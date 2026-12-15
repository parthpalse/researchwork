import { apiFetch } from './auth';
import {
  ChildInput,
  NutrientSummary,
  AssessResponse,
  Dish,
  MealEntry,
  MealLogResponse,
  ChildHistoryItem,
  FoodScanResult,
  ScanSummaryResult,
  PackagedLookupResult,
  ChildOverview,
  Me,
  ChildListItem,
  IntakeResponse,
  MealSlot,
  LogSource,
} from './types';

const BASE_URL = '/api';

export async function assessChild(
  child: ChildInput,
  nutrientSummary?: NutrientSummary | null
): Promise<AssessResponse> {
  const response = await apiFetch(`${BASE_URL}/assess`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      child,
      nutrient_summary: nutrientSummary || null,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(err || 'Failed to assess child risk');
  }

  return response.json();
}

export async function searchDishes(
  query = '',
  category = '',
  limit = 25
): Promise<Dish[]> {
  const params = new URLSearchParams();
  if (query) params.append('q', query);
  if (category) params.append('category', category);
  if (limit) params.append('limit', String(limit));

  const response = await apiFetch(`${BASE_URL}/dishes/search?${params.toString()}`);
  if (!response.ok) {
    throw new Error('Failed to search dishes');
  }

  return response.json();
}

export async function getDishCategories(): Promise<string[]> {
  const response = await apiFetch(`${BASE_URL}/dishes/categories`);
  if (!response.ok) {
    throw new Error('Failed to fetch categories');
  }

  return response.json();
}

export async function logMeals(
  childId: string,
  meals: MealEntry[],
  date?: string,
  mealSlot?: MealSlot,
  source: LogSource = 'parent'
): Promise<MealLogResponse> {
  const response = await apiFetch(`${BASE_URL}/meal-log`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      child_id: childId,
      meals,
      date,
      meal_slot: mealSlot,
      source,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(err || 'Failed to log meals');
  }

  return response.json();
}

async function errorDetail(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json();
    return typeof body.detail === 'string' ? body.detail : fallback;
  } catch {
    return fallback;
  }
}

export async function identifyFood(
  imageBase64: string,
  mimeType: string,
  ageMonths?: number
): Promise<FoodScanResult> {
  const response = await apiFetch(`${BASE_URL}/identify-food`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      image_base64: imageBase64,
      mime_type: mimeType,
      age_months: ageMonths,
    }),
  });

  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not identify the food. Please try again.'));
  }

  return response.json();
}

export async function getScanSummary(
  items: { dish_id: string; grams: number }[],
  ageMonths?: number
): Promise<ScanSummaryResult> {
  const response = await apiFetch(`${BASE_URL}/scan-summary`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      items,
      age_months: ageMonths,
    }),
  });

  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not update the meal summary.'));
  }

  return response.json();
}

export async function saveChild(child: ChildInput): Promise<{ child_id: string }> {
  const response = await apiFetch(`${BASE_URL}/child`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(child),
  });

  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not save the child details.'));
  }

  return response.json();
}

export async function getChildOverview(childId: string): Promise<ChildOverview> {
  const response = await apiFetch(`${BASE_URL}/child/${encodeURIComponent(childId)}`);
  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not load this child.'));
  }

  return response.json();
}

export async function lookupPackaged(
  barcode: string,
  ageMonths?: number
): Promise<PackagedLookupResult> {
  const params = new URLSearchParams();
  if (ageMonths !== undefined) params.append('age_months', String(ageMonths));

  const response = await apiFetch(
    `${BASE_URL}/packaged/${encodeURIComponent(barcode)}?${params.toString()}`
  );
  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not look up this barcode.'));
  }

  return response.json();
}

export async function overrideRisk(
  traceId: number,
  newRiskLevel: string,
  reason: string
): Promise<any> {
  const response = await apiFetch(`${BASE_URL}/clinician/override`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      trace_id: traceId,
      new_risk_level: newRiskLevel,
      reason,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(err || 'Failed to submit override');
  }

  return response.json();
}

export async function getChildHistory(childId: string): Promise<ChildHistoryItem[]> {
  const response = await apiFetch(`${BASE_URL}/child/${encodeURIComponent(childId)}/history`);
  if (!response.ok) {
    throw new Error('Failed to fetch child history');
  }

  return response.json();
}

export async function getChildTrace(childId: string, timestamp: string): Promise<any> {
  const response = await apiFetch(
    `${BASE_URL}/child/${encodeURIComponent(childId)}/trace/${encodeURIComponent(timestamp)}`
  );
  if (!response.ok) {
    throw new Error('Failed to fetch child trace');
  }

  return response.json();
}

export async function getMe(): Promise<Me> {
  const response = await apiFetch(`${BASE_URL}/me`);
  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not load your account.'));
  }

  return response.json();
}

export async function listChildren(): Promise<ChildListItem[]> {
  const response = await apiFetch(`${BASE_URL}/children`);
  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not load the children list.'));
  }

  return response.json();
}

// What the child has eaten each day, ending on the parent's local "today"
export async function getIntake(childId: string, today: string, days?: number): Promise<IntakeResponse> {
  const params = new URLSearchParams({ today });
  if (days) params.append('days', String(days));
  const response = await apiFetch(`${BASE_URL}/child/${encodeURIComponent(childId)}/intake?${params.toString()}`);
  if (!response.ok) {
    throw new Error(await errorDetail(response, "Could not load what the child has eaten."));
  }

  return response.json();
}

export async function deleteMealLog(logId: number): Promise<void> {
  const response = await apiFetch(`${BASE_URL}/meal-log/${logId}`, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not remove this entry.'));
  }
}

// A sample child with a realistic week of meals, owned by this parent (for demos)
export async function createDemoChild(today: string): Promise<ChildInput> {
  const response = await apiFetch(`${BASE_URL}/demo-child`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ today }),
  });
  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not create the sample child.'));
  }
  return (await response.json()).child;
}

// Remove a child with all their meals and checks
export async function deleteChild(childId: string): Promise<void> {
  const response = await apiFetch(`${BASE_URL}/child/${encodeURIComponent(childId)}`, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(await errorDetail(response, 'Could not remove this child.'));
  }
}
