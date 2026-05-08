# Trello MCP Server

Local OpenCode MCP server for reading and updating cards on a Trello board.

## Environment

Set these variables in your shell. Do not commit real secrets.

```sh
export TRELLO_API_KEY="your_api_key_here"
export TRELLO_TOKEN="your_token_here"
export TRELLO_BOARD_SHORT_LINK="5YBgqebT"
```

## Build

```sh
npm install
npm run build
```

## Smoke Test

This creates a temporary card, updates it, comments on it, optionally moves it, then archives it.

```sh
npm run smoke
```

## OpenCode Config

Add this to the global OpenCode config at `~/.config/opencode/opencode.json`.

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "trello": {
      "type": "local",
      "command": ["node", "/Users/matiasbinagora/Projects/trello-mcp/dist/index.js"],
      "enabled": true,
      "environment": {
        "TRELLO_API_KEY": "{env:TRELLO_API_KEY}",
        "TRELLO_TOKEN": "{env:TRELLO_TOKEN}",
        "TRELLO_BOARD_SHORT_LINK": "5YBgqebT"
      }
    }
  }
}
```

## Tools

- `trello_get_board`
- `trello_list_lists`
- `trello_list_cards`
- `trello_get_card`
- `trello_create_card`
- `trello_update_card`
- `trello_move_card`
- `trello_comment_card`

No delete-card tool is exposed in v1.
