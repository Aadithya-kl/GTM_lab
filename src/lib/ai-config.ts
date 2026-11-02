// Which model the AI features call, read from env. Pure so it can be tested.

type Env = Record<string, string | undefined>;

export type AiConfig =
  | { provider: "gateway"; modelId: string }
  | {
      provider: "bedrock";
      modelId: string;
      region: string;
      auth: { apiKey: string } | { accessKeyId: string; secretAccessKey: string };
    };

// Bedrock when AI_PROVIDER says so, or when it's unset and a Bedrock model is configured.
export function aiProvider(env: Env): AiConfig["provider"] {
  const chosen = env.AI_PROVIDER?.trim().toLowerCase();
  if (chosen === "bedrock" || chosen === "gateway") return chosen;
  return env.BEDROCK_MODEL_ID ? "bedrock" : "gateway";
}

export function aiConfig(env: Env): AiConfig | { error: string } {
  if (aiProvider(env) === "gateway") {
    // On Vercel the OIDC token arrives per request (header), not as an env var.
    if (!env.AI_GATEWAY_API_KEY && !env.VERCEL_OIDC_TOKEN && !env.VERCEL) {
      return { error: "Configure AI Gateway authentication, or set BEDROCK_MODEL_ID to use Amazon Bedrock." };
    }
    if (!env.AI_GATEWAY_MODEL) return { error: "Set AI_GATEWAY_MODEL to a model ID from the AI Gateway catalog." };
    return { provider: "gateway", modelId: env.AI_GATEWAY_MODEL };
  }

  // Trimmed: a stray \r or space from a pasted value breaks the request signature.
  const setting = (name: string) => env[name]?.trim() || undefined;
  const modelId = setting("BEDROCK_MODEL_ID");
  const region = setting("BEDROCK_REGION");
  if (!modelId || !region) return { error: "Set BEDROCK_MODEL_ID and BEDROCK_REGION to use Amazon Bedrock." };
  const apiKey = setting("BEDROCK_API_KEY");
  const accessKeyId = setting("BEDROCK_ACCESS_KEY_ID");
  const secretAccessKey = setting("BEDROCK_SECRET_ACCESS_KEY");
  // A leftover credential of the other kind would quietly take over, so don't pick one.
  if (apiKey && (accessKeyId || secretAccessKey)) {
    return { error: "Set BEDROCK_ACCESS_KEY_ID and BEDROCK_SECRET_ACCESS_KEY, or BEDROCK_API_KEY, not both." };
  }
  if (accessKeyId && secretAccessKey) return { provider: "bedrock", modelId, region, auth: { accessKeyId, secretAccessKey } };
  if (apiKey) return { provider: "bedrock", modelId, region, auth: { apiKey } };
  return { error: "Set BEDROCK_ACCESS_KEY_ID and BEDROCK_SECRET_ACCESS_KEY, or BEDROCK_API_KEY, to call Amazon Bedrock." };
}
