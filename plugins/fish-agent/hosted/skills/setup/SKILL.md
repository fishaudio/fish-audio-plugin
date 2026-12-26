---
name: setup
description: Connect Fish Agent to a Fish Audio account through OAuth and check access to voice agents.
---

# Connect Fish Agent

Use the plugin's Fish Audio account connection in ChatGPT or Codex. The user signs in and consents on Fish Audio's website. Never ask for an API key, password, or access token in chat.

Call `fish_agent_list_agents` to check access without changing anything. An empty list is a successful connection. On an authentication error, direct the user to reconnect Fish Agent in plugin settings. On an authorization-service outage, report it without asking the user to replace credentials.

Explain that Fish API credit is needed for conversation tests and voice calls. A successful connection does not authorize a test charge or publishing unrelated agents. Continue with the user's requested agent task after connection.
