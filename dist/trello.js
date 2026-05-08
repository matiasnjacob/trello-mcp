export class TrelloClient {
    baseUrl = "https://api.trello.com/1";
    key;
    token;
    boardIdOrShortLink;
    constructor(env = process.env) {
        const key = env.TRELLO_API_KEY;
        const token = env.TRELLO_TOKEN;
        const boardIdOrShortLink = env.TRELLO_BOARD_ID ?? env.TRELLO_BOARD_SHORT_LINK ?? "5YBgqebT";
        if (!key)
            throw new Error("TRELLO_API_KEY is required");
        if (!token)
            throw new Error("TRELLO_TOKEN is required");
        this.key = key;
        this.token = token;
        this.boardIdOrShortLink = boardIdOrShortLink;
    }
    async getBoard() {
        return this.request(`/boards/${this.boardIdOrShortLink}`, {
            fields: "id,name,shortLink,url",
        });
    }
    async listLists(includeClosed = false) {
        const filter = includeClosed ? "all" : "open";
        return this.request(`/boards/${this.boardIdOrShortLink}/lists`, {
            filter,
            fields: "id,name,closed,pos",
        });
    }
    async listCards(options = {}) {
        const [cards, lists] = await Promise.all([
            this.request(`/boards/${this.boardIdOrShortLink}/cards`, {
                filter: options.includeClosed ? "all" : "open",
                fields: "id,name,closed,due,idBoard,idList,idShort,shortLink,shortUrl,url",
            }),
            this.listLists(true),
        ]);
        const listNames = new Map(lists.map((list) => [list.id, list.name]));
        const query = options.query?.toLowerCase();
        return cards
            .filter((card) => !options.listId || card.idList === options.listId)
            .filter((card) => !query || card.name.toLowerCase().includes(query))
            .map((card) => this.compactCard(card, listNames.get(card.idList)));
    }
    async getCard(cardIdOrUrl) {
        const cardId = this.extractCardId(cardIdOrUrl);
        const [card, lists] = await Promise.all([
            this.request(`/cards/${cardId}`, {
                fields: "id,name,desc,closed,due,idBoard,idList,idShort,shortLink,shortUrl,url",
            }),
            this.listLists(true),
        ]);
        const listName = lists.find((list) => list.id === card.idList)?.name;
        return { ...this.compactCard(card, listName), desc: card.desc ?? "" };
    }
    async createCard(input) {
        const card = await this.request("/cards", {}, {
            method: "POST",
            body: {
                name: input.name,
                idList: input.idList,
                desc: input.desc,
                due: input.due,
                pos: input.pos ?? "bottom",
            },
        });
        const listName = (await this.listLists(true)).find((list) => list.id === card.idList)?.name;
        return this.compactCard(card, listName);
    }
    async updateCard(input) {
        const card = await this.request(`/cards/${this.extractCardId(input.cardId)}`, {}, {
            method: "PUT",
            body: {
                name: input.name,
                desc: input.desc,
                due: input.due ?? undefined,
                closed: input.closed,
            },
        });
        const listName = (await this.listLists(true)).find((list) => list.id === card.idList)?.name;
        return this.compactCard(card, listName);
    }
    async moveCard(cardId, idList) {
        const card = await this.request(`/cards/${this.extractCardId(cardId)}`, {}, {
            method: "PUT",
            body: { idList },
        });
        const listName = (await this.listLists(true)).find((list) => list.id === card.idList)?.name;
        return this.compactCard(card, listName);
    }
    async commentCard(cardId, text) {
        const action = await this.request(`/cards/${this.extractCardId(cardId)}/actions/comments`, {}, { method: "POST", body: { text } });
        return { id: action.id, text: action.data.text, cardId: this.extractCardId(cardId) };
    }
    async archiveCard(cardId) {
        return this.updateCard({ cardId, closed: true });
    }
    compactCard(card, listName) {
        return {
            id: card.id,
            name: card.name,
            url: card.url ?? card.shortUrl,
            idList: card.idList,
            listName,
            due: card.due,
            closed: card.closed,
        };
    }
    extractCardId(cardIdOrUrl) {
        const match = cardIdOrUrl.match(/trello\.com\/c\/([^/]+)/);
        return match?.[1] ?? cardIdOrUrl;
    }
    async request(path, query = {}, init = {}) {
        const url = new URL(`${this.baseUrl}${path}`);
        url.searchParams.set("key", this.key);
        url.searchParams.set("token", this.token);
        for (const [key, value] of Object.entries(query)) {
            if (value !== undefined)
                url.searchParams.set(key, String(value));
        }
        const response = await fetch(url, {
            method: init.method ?? "GET",
            headers: init.body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
            body: init.body ? JSON.stringify(removeUndefined(init.body)) : undefined,
        });
        if (!response.ok) {
            const body = await response.text();
            throw new Error(`Trello API ${response.status} ${response.statusText}: ${body}`);
        }
        return response.json();
    }
}
function removeUndefined(input) {
    return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}
