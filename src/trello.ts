export type TrelloBoard = {
  id: string;
  name: string;
  shortLink: string;
  url: string;
};

export type TrelloList = {
  id: string;
  name: string;
  closed: boolean;
  pos: number;
};

export type TrelloCard = {
  id: string;
  name: string;
  desc?: string;
  closed: boolean;
  due: string | null;
  idBoard: string;
  idList: string;
  idShort: number;
  shortLink: string;
  shortUrl: string;
  url: string;
};

export type CompactCard = {
  id: string;
  name: string;
  url: string;
  idList: string;
  listName?: string;
  due: string | null;
  closed: boolean;
};

export class TrelloClient {
  private readonly baseUrl = "https://api.trello.com/1";
  private readonly key: string;
  private readonly token: string;
  readonly boardIdOrShortLink: string;

  constructor(env = process.env) {
    const key = env.TRELLO_API_KEY;
    const token = env.TRELLO_TOKEN;
    const boardIdOrShortLink = env.TRELLO_BOARD_ID ?? env.TRELLO_BOARD_SHORT_LINK ?? "5YBgqebT";

    if (!key) throw new Error("TRELLO_API_KEY is required");
    if (!token) throw new Error("TRELLO_TOKEN is required");

    this.key = key;
    this.token = token;
    this.boardIdOrShortLink = boardIdOrShortLink;
  }

  async getBoard(): Promise<TrelloBoard> {
    return this.request<TrelloBoard>(`/boards/${this.boardIdOrShortLink}`, {
      fields: "id,name,shortLink,url",
    });
  }

  async listLists(includeClosed = false): Promise<TrelloList[]> {
    const filter = includeClosed ? "all" : "open";
    return this.request<TrelloList[]>(`/boards/${this.boardIdOrShortLink}/lists`, {
      filter,
      fields: "id,name,closed,pos",
    });
  }

  async listCards(options: { listId?: string; includeClosed?: boolean; query?: string } = {}): Promise<CompactCard[]> {
    const [cards, lists] = await Promise.all([
      this.request<TrelloCard[]>(`/boards/${this.boardIdOrShortLink}/cards`, {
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

  async getCard(cardIdOrUrl: string): Promise<CompactCard & { desc: string }> {
    const cardId = this.extractCardId(cardIdOrUrl);
    const [card, lists] = await Promise.all([
      this.request<TrelloCard>(`/cards/${cardId}`, {
        fields: "id,name,desc,closed,due,idBoard,idList,idShort,shortLink,shortUrl,url",
      }),
      this.listLists(true),
    ]);
    const listName = lists.find((list) => list.id === card.idList)?.name;
    return { ...this.compactCard(card, listName), desc: card.desc ?? "" };
  }

  async createCard(input: {
    name: string;
    idList: string;
    desc?: string;
    due?: string;
    pos?: "top" | "bottom" | number;
  }): Promise<CompactCard> {
    const card = await this.request<TrelloCard>("/cards", {}, {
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

  async updateCard(input: {
    cardId: string;
    name?: string;
    desc?: string;
    due?: string | null;
    closed?: boolean;
  }): Promise<CompactCard> {
    const card = await this.request<TrelloCard>(`/cards/${this.extractCardId(input.cardId)}`, {}, {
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

  async moveCard(cardId: string, idList: string): Promise<CompactCard> {
    const card = await this.request<TrelloCard>(`/cards/${this.extractCardId(cardId)}`, {}, {
      method: "PUT",
      body: { idList },
    });
    const listName = (await this.listLists(true)).find((list) => list.id === card.idList)?.name;
    return this.compactCard(card, listName);
  }

  async commentCard(cardId: string, text: string): Promise<{ id: string; text: string; cardId: string }> {
    const action = await this.request<{ id: string; data: { text: string } }>(
      `/cards/${this.extractCardId(cardId)}/actions/comments`,
      {},
      { method: "POST", body: { text } },
    );
    return { id: action.id, text: action.data.text, cardId: this.extractCardId(cardId) };
  }

  async archiveCard(cardId: string): Promise<CompactCard> {
    return this.updateCard({ cardId, closed: true });
  }

  private compactCard(card: TrelloCard, listName?: string): CompactCard {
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

  private extractCardId(cardIdOrUrl: string): string {
    const match = cardIdOrUrl.match(/trello\.com\/c\/([^/]+)/);
    return match?.[1] ?? cardIdOrUrl;
  }

  private async request<T>(path: string, query: Record<string, string | number | boolean | undefined> = {}, init: { method?: string; body?: Record<string, unknown> } = {}): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    url.searchParams.set("key", this.key);
    url.searchParams.set("token", this.token);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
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

    return response.json() as Promise<T>;
  }
}

function removeUndefined(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}
