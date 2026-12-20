import {
  ActionRowBuilder,
  ContainerBuilder,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  type CommandInteraction,
} from "discord.js";
import { MODEL } from "../constant";
import { getSelectableModels, isVisionModel, supportsVision } from "../models";
import {
  getContextMode,
  getLanguage,
  getModel,
  setContextMode,
  setLanguage,
  setModel,
  type ContextMode,
  type Language,
} from "../settings";

const DEFAULT_VALUE = "default";
const MODEL_MENU = "config-model";
const LANGUAGE_MENU = "config-language";
const CONTEXT_MENU = "config-context";
const VISION_EMOJI = { name: "👁️" };
const LANGUAGES: Record<Language, string> = { ja: "日本語", en: "English" };
const CONTEXT_MODES: Record<ContextMode, { label: string; description: string }> = {
  smart: { label: "Smart", description: "Earlier messages are read when the request needs them." },
  always: { label: "Always", description: "Earlier messages are always read." },
  off: { label: "Off", description: "Only the request message is sent." },
};

async function render(scopeId: string, scopeName: string, disabled = false) {
  const [models, model, language, contextMode, defaultVision] = await Promise.all([
    getSelectableModels(),
    getModel(scopeId),
    getLanguage(scopeId),
    getContextMode(scopeId),
    isVisionModel(MODEL),
  ]);
  const listed = models.find((entry) => entry.id === model);
  const modelLabel = listed ? listed.name : model === MODEL ? "Default" : "Custom";
  const modelMenu = new StringSelectMenuBuilder()
    .setCustomId(MODEL_MENU)
    .setPlaceholder("Model")
    .setDisabled(disabled)
    .addOptions(
      {
        label: "Default",
        description: MODEL,
        value: DEFAULT_VALUE,
        default: !listed && model === MODEL,
        ...(defaultVision && { emoji: VISION_EMOJI }),
      },
      ...models.map((entry) => ({
        label: entry.name,
        description: entry.id,
        value: entry.id,
        default: entry.id === model,
        ...(supportsVision(entry) && { emoji: VISION_EMOJI }),
      })),
    );
  const languageMenu = new StringSelectMenuBuilder()
    .setCustomId(LANGUAGE_MENU)
    .setPlaceholder("Language")
    .setDisabled(disabled)
    .addOptions(
      Object.entries(LANGUAGES).map(([value, label]) => ({
        label,
        value,
        default: value === language,
      })),
    );
  const contextMenu = new StringSelectMenuBuilder()
    .setCustomId(CONTEXT_MENU)
    .setPlaceholder("Context")
    .setDisabled(disabled)
    .addOptions(
      Object.entries(CONTEXT_MODES).map(([value, { label, description }]) => ({
        label,
        description,
        value,
        default: value === contextMode,
      })),
    );
  const container = new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents((text) =>
      text.setContent(`## Settings\nApplies to every response in ${scopeName}.`),
    )
    .addSeparatorComponents((separator) => separator)
    .addTextDisplayComponents((text) => text.setContent(`### Model\n${modelLabel} \`${model}\``))
    .addTextDisplayComponents((text) =>
      text.setContent(
        `### Models with 👁️ next to them are vision-capable, and can see attached images.`,
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(modelMenu),
    )
    .addSeparatorComponents((separator) => separator)
    .addTextDisplayComponents((text) => text.setContent(`### Language\n${LANGUAGES[language]}`))
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(languageMenu),
    )
    .addSeparatorComponents((separator) => separator)
    .addTextDisplayComponents((text) =>
      text.setContent(`### Context\n${CONTEXT_MODES[contextMode].description}`),
    )
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(contextMenu),
    );
  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2 as const,
  };
}

export default {
  name: "config",
  description: "Configure the bot for this server or DM",
  slashCommand: {
    enabled: true,
    options: [],
  },
  interactionRun: async (interaction: CommandInteraction) => {
    if (
      interaction.guildId &&
      !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)
    ) {
      await interaction.reply({
        content: "You need the Manage Server permission to use this command.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const scopeId = interaction.guildId ?? interaction.channelId;
    const scopeName = interaction.guild?.name ?? "this DM";
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const reply = await interaction.editReply(await render(scopeId, scopeName));
    const collector = reply.createMessageComponentCollector({ time: 5 * 60 * 1000 });
    collector.on("collect", async (selection) => {
      if (!selection.isStringSelectMenu()) return;
      const value = selection.values[0];
      if (selection.customId === MODEL_MENU) {
        await setModel(scopeId, value === DEFAULT_VALUE ? undefined : value);
      } else if (selection.customId === LANGUAGE_MENU) {
        await setLanguage(scopeId, value as Language);
      } else {
        await setContextMode(scopeId, value as ContextMode);
      }
      await selection.update(await render(scopeId, scopeName));
    });
    collector.on("end", async () => {
      await interaction.editReply(await render(scopeId, scopeName, true));
    });
  },
};
