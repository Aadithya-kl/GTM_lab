import "server-only";
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import type { LanguageModel, LanguageModelCallOptions } from "ai";
import { aiConfig } from "@/lib/ai-config";

export type AiModel = { model: LanguageModel; reasoning?: LanguageModelCallOptions["reasoning"] };

// The model behind the AI features, or why it can't be called.
export function aiModel(): AiModel | { error: string } {
  const config = aiConfig(process.env);
  if ("error" in config) return config;
  if (config.provider === "gateway") return { model: config.modelId };

  // Credentials are passed explicitly so the SDK never falls back to the host's own AWS_* variables.
  // With a key pair, an empty apiKey also stops it from reading AWS_BEARER_TOKEN_BEDROCK instead.
  const auth = "apiKey" in config.auth ? config.auth : { ...config.auth, apiKey: "" };
  const bedrock = createAmazonBedrock({ region: config.region, ...auth });
  // Claude on Bedrock thinks by default, and thinking counts against the small output caps.
  return { model: bedrock(config.modelId), reasoning: "low" };
}
