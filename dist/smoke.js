import { TrelloClient } from "./trello.js";
const trello = new TrelloClient();
async function main() {
    const board = await trello.getBoard();
    console.log(`Board: ${board.name} (${board.id})`);
    const lists = await trello.listLists();
    console.log(`Lists: ${lists.map((list) => list.name).join(", ")}`);
    if (lists.length === 0)
        throw new Error("No open Trello lists found for smoke test");
    const cards = await trello.listCards();
    console.log(`Open cards: ${cards.length}`);
    const testCard = await trello.createCard({
        name: "MCP smoke test",
        idList: lists[0].id,
        desc: "Temporary card created by trello-mcp smoke test. It will be archived automatically.",
        pos: "bottom",
    });
    console.log(`Created: ${testCard.url}`);
    const updated = await trello.updateCard({
        cardId: testCard.id,
        name: "MCP smoke test - updated",
        desc: "Temporary card updated by trello-mcp smoke test. It will be archived automatically.",
    });
    console.log(`Updated: ${updated.name}`);
    const comment = await trello.commentCard(testCard.id, "Smoke test comment from trello-mcp.");
    console.log(`Commented: ${comment.id}`);
    if (lists.length > 1) {
        const moved = await trello.moveCard(testCard.id, lists[1].id);
        console.log(`Moved to: ${moved.listName ?? lists[1].name}`);
    }
    await trello.archiveCard(testCard.id);
    console.log("Archived temporary smoke test card.");
}
main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
