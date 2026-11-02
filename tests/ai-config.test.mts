import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { aiConfig, aiProvider } from "../src/lib/ai-config.ts";

const bedrock = { BEDROCK_MODEL_ID: "us.anthropic.claude-haiku-5-5", BEDROCK_REGION: "us-east-1" };
const errorOf = (config: ReturnType<typeof aiConfig>) => ("error" in config ? config.error : "");

describe("AI provider config", () => {
  test("uses Bedrock once a Bedrock model is set, unless AI_PROVIDER says otherwise", () => {
    assert.equal(aiProvider({}), "gateway");
    assert.equal(aiProvider(bedrock), "bedrock");
    assert.equal(aiProvider({ ...bedrock, AI_PROVIDER: "gateway" }), "gateway");
    assert.equal(aiProvider({ AI_PROVIDER: " Bedrock " }), "bedrock");
    assert.equal(aiProvider({ ...bedrock, AI_PROVIDER: "" }), "bedrock");
  });

  test("Bedrock signs with an access key pair or sends an API key, and refuses both", () => {
    const pair = { ...bedrock, BEDROCK_ACCESS_KEY_ID: "id", BEDROCK_SECRET_ACCESS_KEY: "secret" };
    assert.deepEqual(aiConfig(pair), { provider: "bedrock", ...modelAndRegion(), auth: { accessKeyId: "id", secretAccessKey: "secret" } });
    assert.deepEqual(aiConfig({ ...bedrock, BEDROCK_API_KEY: "key" }), { provider: "bedrock", ...modelAndRegion(), auth: { apiKey: "key" } });
    assert.match(errorOf(aiConfig({ ...pair, BEDROCK_API_KEY: "key" })), /not both/);
    assert.match(errorOf(aiConfig({ ...bedrock, BEDROCK_API_KEY: "key", BEDROCK_SECRET_ACCESS_KEY: "secret" })), /not both/);
  });

  test("trims pasted values so a stray carriage return can't break the signature", () => {
    const pasted = { ...bedrock, BEDROCK_ACCESS_KEY_ID: " id\r\n", BEDROCK_SECRET_ACCESS_KEY: "secret\r", BEDROCK_API_KEY: " " };
    assert.deepEqual(aiConfig(pasted), { provider: "bedrock", ...modelAndRegion(), auth: { accessKeyId: "id", secretAccessKey: "secret" } });
  });

  test("names the missing setting instead of calling a half-configured provider", () => {
    assert.match(errorOf(aiConfig({ AI_PROVIDER: "bedrock" })), /BEDROCK_MODEL_ID and BEDROCK_REGION/);
    assert.match(errorOf(aiConfig({ BEDROCK_MODEL_ID: "us.anthropic.claude-haiku-5-5" })), /BEDROCK_REGION/);
    assert.match(errorOf(aiConfig(bedrock)), /BEDROCK_ACCESS_KEY_ID and BEDROCK_SECRET_ACCESS_KEY/);
    assert.match(errorOf(aiConfig({ ...bedrock, BEDROCK_ACCESS_KEY_ID: "id" })), /BEDROCK_SECRET_ACCESS_KEY/);
  });

  test("keeps the AI Gateway path when no Bedrock model is set", () => {
    assert.deepEqual(aiConfig({ VERCEL: "1", AI_GATEWAY_MODEL: "openai/gpt-5-mini" }), { provider: "gateway", modelId: "openai/gpt-5-mini" });
    assert.match(errorOf(aiConfig({ AI_GATEWAY_MODEL: "openai/gpt-5-mini" })), /AI Gateway authentication/);
    assert.match(errorOf(aiConfig({ AI_GATEWAY_API_KEY: "key" })), /AI_GATEWAY_MODEL/);
  });
});

function modelAndRegion() {
  return { modelId: bedrock.BEDROCK_MODEL_ID, region: bedrock.BEDROCK_REGION };
}
