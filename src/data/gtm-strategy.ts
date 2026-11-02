import { BRAND } from "../brand/index.ts";
import type { Alternative, BuyerPositioning, OfferStep } from "../brand/types.ts";
import type { PrimaryBuyer } from "./segments.ts";

// Positioning and offer content for the ICP page, from the active brand pack.
// Workshop wording to test in discovery calls and win/loss reviews.

export type { Alternative, AlternativeId, BuyerPositioning, OfferStep, Vendor } from "../brand/types.ts";

// What a buyer would do instead of the brand's product.
export const ALTERNATIVES: Alternative[] = BRAND.strategy.alternatives;

// The value proposition by who leads the deal, a segment's primary buyer: the
// party that owns the envelope, the one that runs the building and pays the
// utilities, or both.
export const BUYER_POSITIONING: Record<PrimaryBuyer, BuyerPositioning> = BRAND.strategy.buyerPositioning;

// How a deal progresses. Each step is a conversion to track by segment.
export const OFFER_LADDER: OfferStep[] = BRAND.strategy.offerLadder;

// The sales conversation in four beats.
export const TALK_TRACK: { beat: string; line: string }[] = BRAND.strategy.talkTrack;
