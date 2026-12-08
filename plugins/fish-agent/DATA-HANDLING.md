# Fish Agent data handling

Technical disclosure for release review. This describes the adapter; it does not replace the publisher's privacy policy or Fish Audio's terms.

## Credentials

Each user supplies their own Fish API key. Setup checks read access before saving it at `~/.config/fish-agent/api-key` with file mode `0600`. This is plaintext protected by local filesystem permissions, not an encrypted keychain. Environment overrides are supported. The adapter sends the key as an Authorization header only to `https://api.fish.audio` and rejects redirects. The package contains no credentials.

## API data

Requested prompts, agent configuration, tests, and identifiers go directly to Fish's `/v1/agent/*` API. Responses may include agent data, test/session transcripts, tool activity, and usage. These return to Codex and may become part of the chat. Consult Fish's policies and your Codex/OpenAI data controls for processing and retention.

The adapter has no analytics collector or separate hosted backend and does not intentionally persist API responses or transcripts locally. Fish stores resources according to its service configuration. API errors redact the active Fish key; arbitrary user or tool content may still contain other sensitive data.

## Browser preview

The preview binds to `127.0.0.1` at a random port and checks Host, Origin, and a per-preview token. The page loads the official widget from `unpkg.com`, pinned to `@fishaudio/agent-widget-embed@1.2.0`. After the user starts a call, the widget connects to Fish's voice infrastructure. Audio and conversation handling follow Fish and the agent configuration. The browser receives a short-lived session response, not the long-lived API key.

The page uses no-store caching and a no-referrer policy. Its URL contains a local preview token and should not be shared. Opening it creates no session. Closing the MCP process closes its preview server; users should hang up calls in the widget.

## Actions and removal

Tests can execute configured webhooks; simulations mock tools by default. Publishing affects new sessions. Tests and voice calls can incur Fish charges. The adapter does not purchase numbers, initiate outbound phone calls, delete agents, or process payments.

Uninstall through Codex. Revoke the key in Fish and remove the credential file separately if desired. Uninstalling does not delete Fish resources or previous chats.

Before publication, the publisher must supply accessible support, privacy, and terms links covering this integration.
