import { experimental_decide as decide } from "ai";
import type { Message } from "discord.js";
import { getContextMode } from "../settings";

const DECISION_MODEL = "typesafe-ai/jev-1.16.0";

export async function shouldUseContext(message: Message) {
  const mode = await getContextMode(message.guildId ?? message.channelId);
  if (mode !== "smart") return mode === "always";
  const state = message.cleanContent.trim();
  if (!state) return true;
  try {
    const { answers } = await decide({
      model: DECISION_MODEL,
      state,
      questions: {
        needsContext: {
          type: "boolean",
          instructions:
            "The message was sent to an assistant in a group chat. Does answering it require reading earlier messages in the chat?",
          criteria: {
            true: "The message refers to something said earlier, to other people in the chat, or cannot be understood on its own.",
            false:
              "The message is a self-contained question or request that can be answered without the chat history.",
          },
        },
      },
    });
    return answers.needsContext.probability >= 0.5;
  } catch (error) {
    console.error("Context decision failed, using context:", error);
    return true;
  }
}
