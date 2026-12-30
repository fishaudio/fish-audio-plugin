# Fish Agent hosted data handling

Fish Agent receives OAuth access tokens from ChatGPT or Codex and validates them with Fish Audio's authorization backend for each request. An upstream Fish credential is delegated for that connected account only when a validated API tool call needs it. Tokens exist in request memory and are not saved by this service. The hosted service does not use local credential files, the developer's API key, or a shared account.

Agent configuration, prompts, tests, and conversation data requested by the user pass through the service to Fish Audio's API. Results return to the chat and are subject to the chat provider's retention settings. Fish Audio stores agent and conversation data according to its account configuration and privacy policy. This service adds no application database or analytics collection; deployment infrastructure may retain operational logs. Configure ingress and authorization logs to redact credentials and avoid logging request/response bodies.

Voice previews open Fish Audio's signed-in console. The hosted service does not stream microphone audio or start voice sessions. Calls started in Fish's console are governed by Fish's policies and can consume credits. Test tools can also consume credit and execute configured webhooks.

Disconnect the plugin to stop using the connection; the authorization backend must enforce grant revocation. Disconnecting does not delete agents, tests, or history stored in Fish Audio. Manage that data through Fish account controls.

Privacy: https://fish.audio/privacy/
Support: https://fish.audio/support/
