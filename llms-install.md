# Install the Fish Audio MCP server

Fish Audio is a hosted MCP server. There is nothing to clone, build or run locally, and no API key to set.

- URL: `https://api.fish.audio/mcp`
- Transport: Streamable HTTP
- Sign-in: OAuth in the browser, with a Fish Audio account

## Cline

Add this entry to `mcpServers` in `cline_mcp_settings.json`. Keep the entries that are already there. The editor extension opens this file from **MCP Servers** > **Configure** > **Configure MCP Servers**; the Cline CLI keeps it at `~/.cline/data/settings/cline_mcp_settings.json`.

```json
{
  "mcpServers": {
    "fish-audio": {
      "type": "streamableHttp",
      "url": "https://api.fish.audio/mcp"
    }
  }
}
```

Then:

1. Start the sign-in for `fish-audio`. In the editor extension, open **MCP Servers**, then **Configure**, and click **Authenticate**. In the Cline CLI, run `cline mcp` and choose **Authorize OAuth**.
2. Sign in to Fish Audio in the browser, choose a team and approve access.
3. Call `list_my_workspaces` to check the connection. It is read-only and free.

If the server answers 401, the sign-in is not finished. Repeat step 1. Do not add an `Authorization` header or an API key.

Documentation: https://docs.fish.audio/overview/mcp
