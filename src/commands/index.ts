import type {
  APIApplicationCommandOption,
  AutocompleteInteraction,
  CommandInteraction,
} from "discord.js";
import config from "./config.ts";
import credits from "./credits.ts";
import customModel from "./custom-model.ts";
import ping from "./ping.ts";

type Command = {
  name: string;
  description: string;
  slashCommand: {
    enabled: boolean;
    options: APIApplicationCommandOption[];
  };
  interactionRun: (interaction: CommandInteraction) => Promise<void>;
  autocomplete?: (interaction: AutocompleteInteraction) => Promise<void>;
};

export const commands: Record<string, Command> = {
  ping,
  credits,
  config,
  "custom-model": customModel,
};
