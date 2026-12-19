import {
  ApplicationCommandOptionType,
  MessageFlags,
  type APIApplicationCommandOption,
  type AutocompleteInteraction,
  type CommandInteraction,
} from "discord.js";
import { OWNERS } from "../constant";
import { getAllModels } from "../models";
import { setModel } from "../settings";

const options: APIApplicationCommandOption[] = [
  {
    name: "model",
    description: "AI Gateway model",
    type: ApplicationCommandOptionType.String,
    required: true,
    autocomplete: true,
  },
];

export default {
  name: "custom-model",
  description: "For admins",
  slashCommand: {
    enabled: true,
    options,
  },
  interactionRun: async (interaction: CommandInteraction) => {
    if (!interaction.isChatInputCommand()) return;
    if (!OWNERS.includes(interaction.user.id)) {
      await interaction.reply({
        content: "You don't have permission to use this command.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const id = interaction.options.getString("model", true);
    const model = (await getAllModels()).find((entry) => entry.id === id);
    if (!model) {
      await interaction.editReply(`\`${id}\` is not an available model.`);
      return;
    }
    await setModel(interaction.guildId ?? interaction.channelId, model.id);
    await interaction.editReply(
      `Model for this ${interaction.guildId ? "server" : "DM"} set to ${model.name} (\`${model.id}\`).`,
    );
  },
  autocomplete: async (interaction: AutocompleteInteraction) => {
    if (!OWNERS.includes(interaction.user.id)) {
      await interaction.respond([]);
      return;
    }
    const query = interaction.options.getFocused().toLowerCase();
    const models = await getAllModels();
    await interaction.respond(
      models
        .filter(
          (model) =>
            model.id.toLowerCase().includes(query) || model.name.toLowerCase().includes(query),
        )
        .slice(0, 25)
        .map((model) => ({ name: `${model.name} (${model.id})`.slice(0, 100), value: model.id })),
    );
  },
};
