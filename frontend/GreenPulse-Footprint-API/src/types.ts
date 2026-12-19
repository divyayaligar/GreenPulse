
export interface FootprintInput {
  electricityKwh: number;
  renewablePercent: number;
  lpgCylinders: number;

  carKm: number;
  bikeKm: number;
  busKm: number;
  trainKm: number;

  domesticFlights: number;
  internationalFlights: number;

  diet: "mixed" | "vegetarian" | "vegan";
  meatMeals: number;

  wasteKg: number;
  recyclingPercent: number;
  clothingItems: number;
}

export interface FootprintResult {
  totalKg: number;
  electricityKg: number;
  transportKg: number;
  otherKg: number;
  breakdown: Record<string, number>;
  largestCategory: string;
  suggestions: string[];
  note: string;
}
