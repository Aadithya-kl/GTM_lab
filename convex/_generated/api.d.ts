/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as aiBudget from "../aiBudget.js";
import type * as aiUsage from "../aiUsage.js";
import type * as crons from "../crons.js";
import type * as demo from "../demo.js";
import type * as limits from "../limits.js";
import type * as pipeline from "../pipeline.js";
import type * as quotes from "../quotes.js";
import type * as serverSecret from "../serverSecret.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  aiBudget: typeof aiBudget;
  aiUsage: typeof aiUsage;
  crons: typeof crons;
  demo: typeof demo;
  limits: typeof limits;
  pipeline: typeof pipeline;
  quotes: typeof quotes;
  serverSecret: typeof serverSecret;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
