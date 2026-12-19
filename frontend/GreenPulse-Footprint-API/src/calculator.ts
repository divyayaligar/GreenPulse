
import { FootprintInput, FootprintResult } from "./types";

export async function calculateFootprint(
  input: FootprintInput
): Promise<FootprintResult> {

  // Validate input values
  const values = Object.values(input);

  if (values.some(value =>
    typeof value === "number" && (!Number.isFinite(value) || value < 0)
  )) {
    throw new Error("Input values must be non-negative numbers.");
  }

  if (input.renewablePercent > 100 || input.recyclingPercent > 100) {
    throw new Error("Percentages must be between 0 and 100.");
  }

  // Demo emission calculations (illustrative factors)
  const electricityKg =
    input.electricityKwh * 0.7 * (1 - input.renewablePercent / 100);

  const transportKg =
    input.carKm * 0.2 +
    input.bikeKm * 0.05 +
    input.busKm * 0.04 +
    input.trainKm * 0.02 +
    input.domesticFlights * 250 +
    input.internationalFlights * 900;

  const otherKg =
    input.lpgCylinders * 14 +
    input.wasteKg * 0.5 +
    input.clothingItems * 5 +
    input.meatMeals * 2;

  const totalKg = electricityKg + transportKg + otherKg;

  const breakdown = {
    electricity: Number(electricityKg.toFixed(2)),
    transport: Number(transportKg.toFixed(2)),
    other: Number(otherKg.toFixed(2))
  };

  const largestCategory = Object.entries(breakdown)
    .sort((a, b) => b[1] - a[1])[0][0];

  const suggestions: string[] = [];

  if (input.renewablePercent < 50) {
    suggestions.push("Consider increasing renewable electricity usage.");
  }

  if (input.busKm + input.trainKm < input.carKm + input.bikeKm) {
    suggestions.push("Consider using public transport for some journeys.");
  }

  if (input.recyclingPercent < 50) {
    suggestions.push("Try to improve household waste recycling.");
  }

  return {
    totalKg: Number(totalKg.toFixed(2)),
    electricityKg: breakdown.electricity,
    transportKg: breakdown.transport,
    otherKg: breakdown.other,
    breakdown,
    largestCategory,
    suggestions,
    note: "This is an educational estimate using illustrative emission factors."
  };
}
