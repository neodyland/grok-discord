import { mkdirSync } from "node:fs";
import KeyvSqlite from "@keyv/sqlite";
import Keyv from "keyv";
import { MODEL } from "./constant";

mkdirSync("data", { recursive: true });

export type Language = "ja" | "en";
export type ContextMode = "off" | "smart" | "always";

function createStore<Value>(namespace: string) {
  return new Keyv<Value>({
    store: new KeyvSqlite({ uri: "sqlite://data/settings.sqlite", driver: "bun:sqlite" }),
    namespace,
  });
}

const models = createStore<string>("guild-model");
const languages = createStore<Language>("guild-language");
const contextModes = createStore<ContextMode>("guild-context-mode");

export async function getModel(scopeId: string) {
  return (await models.get(scopeId)) ?? MODEL;
}

export async function setModel(scopeId: string, model: string | undefined) {
  if (model) {
    await models.set(scopeId, model);
  } else {
    await models.delete(scopeId);
  }
}

export async function getLanguage(scopeId: string): Promise<Language> {
  return (await languages.get(scopeId)) ?? "ja";
}

export async function setLanguage(scopeId: string, language: Language) {
  await languages.set(scopeId, language);
}

export async function getContextMode(scopeId: string): Promise<ContextMode> {
  return (await contextModes.get(scopeId)) ?? "smart";
}

export async function setContextMode(scopeId: string, mode: ContextMode) {
  await contextModes.set(scopeId, mode);
}
