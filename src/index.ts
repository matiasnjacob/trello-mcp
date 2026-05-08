#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { TrelloClient } from "./trello.js";

const trello = new TrelloClient();

const server = new McpServer({
  name: "trello-mcp",
  version: "1.0.0",
});

const asText = (data: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
});

server.registerTool(
  "trello_get_board",
  {
    title: "Get Trello board",
    description: "Get metadata for the configured Trello board.",
  },
  async () => asText(await trello.getBoard()),
);

server.registerTool(
  "trello_list_lists",
  {
    title: "List Trello lists",
    description: "List columns/lists on the configured Trello board.",
    inputSchema: {
      includeClosed: z.boolean().optional().describe("Include archived/closed lists."),
    },
  },
  async ({ includeClosed = false }) => asText(await trello.listLists(includeClosed)),
);

server.registerTool(
  "trello_list_cards",
  {
    title: "List Trello cards",
    description: "List cards on the configured Trello board, optionally filtered by list id or name query.",
    inputSchema: {
      listId: z.string().optional().describe("Only return cards in this Trello list id."),
      includeClosed: z.boolean().optional().describe("Include archived/closed cards."),
      query: z.string().optional().describe("Case-insensitive card name search."),
    },
  },
  async ({ listId, includeClosed = false, query }) => asText(await trello.listCards({ listId, includeClosed, query })),
);

server.registerTool(
  "trello_get_card",
  {
    title: "Get Trello card",
    description: "Get one Trello card by id, short id, or card URL.",
    inputSchema: {
      cardId: z.string().min(1).describe("Trello card id, short link, or card URL."),
    },
  },
  async ({ cardId }) => asText(await trello.getCard(cardId)),
);

server.registerTool(
  "trello_create_card",
  {
    title: "Create Trello card",
    description: "Create a card in a specific Trello list on the configured board.",
    inputSchema: {
      name: z.string().min(1).describe("Card title."),
      idList: z.string().min(1).describe("Destination Trello list id."),
      desc: z.string().optional().describe("Card description."),
      due: z.string().optional().describe("Due date as an ISO date/time string."),
      pos: z.union([z.literal("top"), z.literal("bottom"), z.number()]).optional().describe("Card position."),
    },
  },
  async (input) => asText(await trello.createCard(input)),
);

server.registerTool(
  "trello_update_card",
  {
    title: "Update Trello card",
    description: "Update basic Trello card fields. Use trello_move_card for moving lists.",
    inputSchema: {
      cardId: z.string().min(1).describe("Trello card id, short link, or card URL."),
      name: z.string().optional().describe("New card title."),
      desc: z.string().optional().describe("New card description."),
      due: z.string().nullable().optional().describe("Due date as ISO string, or null to leave unchanged."),
      closed: z.boolean().optional().describe("Whether the card should be archived/closed."),
    },
  },
  async (input) => asText(await trello.updateCard(input)),
);

server.registerTool(
  "trello_move_card",
  {
    title: "Move Trello card",
    description: "Move a Trello card to another list.",
    inputSchema: {
      cardId: z.string().min(1).describe("Trello card id, short link, or card URL."),
      idList: z.string().min(1).describe("Destination Trello list id."),
    },
  },
  async ({ cardId, idList }) => asText(await trello.moveCard(cardId, idList)),
);

server.registerTool(
  "trello_comment_card",
  {
    title: "Comment on Trello card",
    description: "Add a progress/comment note to a Trello card.",
    inputSchema: {
      cardId: z.string().min(1).describe("Trello card id, short link, or card URL."),
      text: z.string().min(1).describe("Comment text."),
    },
  },
  async ({ cardId, text }) => asText(await trello.commentCard(cardId, text)),
);

async function main() {
  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
