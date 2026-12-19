import {
  ActionRowBuilder,
  ComponentType,
  ContainerBuilder,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  type CommandInteraction,
} from "discord.js";
import { MODEL } from "../constant";
import { getSelectableModels, isVisionModel, supportsVision } from "../models";
import { getLanguage, getModel, setLanguage, setModel, type Language } from "../settings";

const DEFAULT_VALUE = "default";
const MODEL_MENU = "config-model";
const LANGUAGE_MENU = "config-language";
const VISION_EMOJI = { name: "👁️" };
const LANGUAGES: Record<Language, string> = { ja: "日本語", en: "English" };

async function render(scopeId: string, scopeName: string, disabled = false) {
  const [models, model, language, defaultVision] = await Promise.all([
    getSelectableModels(),
    getModel(scopeId),
    getLanguage(scopeId),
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
    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.StringSelect,
      time: 5 * 60 * 1000,
    });
    collector.on("collect", async (selection) => {
      const value = selection.values[0];
      if (selection.customId === MODEL_MENU) {
        await setModel(scopeId, value === DEFAULT_VALUE ? undefined : value);
      } else {
        await setLanguage(scopeId, value as Language);
      }
      await selection.update(await render(scopeId, scopeName));
    });
    collector.on("end", async () => {
      await interaction.editReply(await render(scopeId, scopeName, true));
    });
  },
};
