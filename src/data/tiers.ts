import { BRAND } from "../brand/index.ts";

export type DealTier = {
  id: string;
  name: string;
  maxSqft: number; // glass ft²; last tier ignores it
  maxCost: number; // gross $; last tier ignores it
  pricePerSqft: number;
  mobilization: number;
  typicalSqft: number;
  dealsPerYear: number;
  cycle: string;
  signer: string;
  motion: string;
};

// Volume pricing from the active brand pack. Replace with the real price book.
export const TIERS_DEFAULT: DealTier[] = BRAND.pricing;
