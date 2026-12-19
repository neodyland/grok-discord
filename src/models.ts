import { AI_GATEWAY_API_KEY, TOKEN_PASS_API_KEY } from "./constant";

type Model = {
  id: string;
  name: string;
  type: string;
  modalities?: { input?: string[] };
};

const REFRESH_INTERVAL = 60 * 60 * 1000;
const cache = new Map<string | undefined, { models: Model[]; fetchedAt: number }>();

async function getLanguageModels(apiKey: string | undefined): Promise<Model[]> {
  const cached = cache.get(apiKey);
  if (cached && Date.now() - cached.fetchedAt < REFRESH_INTERVAL) return cached.models;
  const response = await fetch("https://ai-gateway.vercel.sh/v1/models", {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch models: ${response.status}`);
  }
  const { data } = (await response.json()) as { data: Model[] };
  const models = data.filter((model) => model.type === "language");
  cache.set(apiKey, { models, fetchedAt: Date.now() });
  return models;
}

export async function getSelectableModels() {
  const models = await getLanguageModels(TOKEN_PASS_API_KEY);
  return models.filter((model) => !model.id.endsWith("-fast"));
}

export function getAllModels() {
  return getLanguageModels(AI_GATEWAY_API_KEY);
}

export function supportsVision(model: Model) {
  return model.modalities?.input?.includes("image") ?? false;
}

export async function isVisionModel(id: string) {
  const model = (await getAllModels()).find((entry) => entry.id === id);
  return model ? supportsVision(model) : false;
}
