import { toDay } from "../format";
import type { DataStore } from "./store";

// December ends with Home nearly used up, Food over, Transport on track, and
// Leisure without a budget.
const CATEGORIES: Record<string, { budget: number | null; subcategories: string[] }> = {
  Home: { budget: 2_200_000, subcategories: ["Rent", "Utilities", "Internet"] },
  Food: { budget: 800_000, subcategories: ["Groceries", "Restaurants"] },
  Transport: { budget: 400_000, subcategories: ["Fuel", "Taxi"] },
  Leisure: { budget: null, subcategories: ["Streaming", "Going out"] },
};

type Sample = [subcategory: string, title: string, amount: number, day: number];

const NOVEMBER: Sample[] = [
  ["Rent", "November rent", 1_800_000, 1],
  ["Utilities", "Electricity and water", 240_000, 8],
  ["Internet", "Fiber plan", 95_000, 10],
  ["Groceries", "Monthly market", 620_000, 3],
  ["Restaurants", "Birthday dinner", 180_000, 21],
  ["Fuel", "Full tank", 150_000, 14],
  ["Streaming", "Movies and music", 62_000, 5],
];

const DECEMBER: Sample[] = [
  ["Rent", "December rent", 1_800_000, 1],
  ["Utilities", "Electricity and water", 255_000, 8],
  ["Internet", "Fiber plan", 95_000, 10],
  ["Groceries", "Supermarket", 310_000, 2],
  ["Groceries", "Fruit and vegetables", 48_000, 5],
  ["Groceries", "Bakery", 12_500, 6],
  ["Restaurants", "Lunch with friends", 86_000, 9],
  ["Groceries", "Butcher", 74_000, 11],
  ["Restaurants", "Coffee", 14_000, 12],
  ["Groceries", "Christmas dinner", 265_000, 16],
  ["Fuel", "Full tank", 155_000, 14],
  ["Taxi", "Airport ride", 68_000, 13],
  ["Going out", "Concert tickets", 320_000, 15],
];

/**
 * Fills an empty store with a closed November and an open December, through
 * the DataStore interface so it works with any implementation. Resolves to
 * false, changing nothing, when the store already has data.
 */
export async function loadSampleData(store: DataStore): Promise<boolean> {
  const [periods, categories] = await Promise.all([store.listPeriods(), store.listCategories()]);
  if (periods.length > 0 || categories.length > 0) return false;

  const subcategoryIds = new Map<string, number>();
  for (const [name, { budget, subcategories }] of Object.entries(CATEGORIES)) {
    const category = await store.createCategory(name);
    if (budget !== null) await store.setCategoryBudget(category.id, budget);
    for (const subcategory of subcategories) {
      subcategoryIds.set(subcategory, (await store.createSubcategory(category.id, subcategory)).id);
    }
  }

  const year = new Date().getFullYear();
  const fill = async (month: number, name: string, budget: number, samples: Sample[]) => {
    const period = await store.openPeriod({ name, budget });
    for (const [subcategory, title, amount, day] of samples) {
      await store.createExpense(period.id, {
        subcategoryId: subcategoryIds.get(subcategory)!,
        title,
        amount,
        date: toDay(new Date(year, month, day)),
      });
    }
    return period;
  };

  const november = await fill(10, `November ${year}`, 3_000_000, NOVEMBER);
  await store.closePeriod(november.id);
  await fill(11, `December ${year}`, 4_000_000, DECEMBER);
  return true;
}
