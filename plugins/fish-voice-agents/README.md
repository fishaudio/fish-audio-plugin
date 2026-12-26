# Fish Audio

Build and deploy AI voice agents with the Fish Audio CLI. Create a phone receptionist, refine its greeting, review changes to a draft and run attached conversation tests. Publish a tested version when you are ready for new callers to hear it.

## Setup

Use a local session with terminal access. [Install the Fish Audio CLI](https://docs.fish.audio/cli/installation) and run `fa auth login` in your terminal. Check the selected team with `fa auth status`. This plugin was checked against CLI 0.5.2. It includes no server and installs no software.

In Claude Code, run `/plugin install fish-voice-agents --marketplace fishaudio/fish-audio-plugin`. In Codex, run `codex plugin marketplace add fishaudio/fish-audio-plugin` followed by `codex plugin add fish-voice-agents@fish-audio`.

## Try it

- List my Fish voice agents and show which ones are live. Make no changes.
- Create an unpublished draft named Harbor Cafe. Greet callers in Spanish and ask how you can help.
- Pull the draft, shorten the greeting and show me the diff before pushing.
- Review my attached tests and explain what a failing result would mean.

## Data and costs

The CLI sends requests to Fish Audio using your account. Drafts, tool settings and test conversations can appear in local files and model context. Keep them private. Never paste keys into chat. Tests can spend Fish credits. Draft pushes can affect shared resources and publishing changes the version used for new sessions.

[CLI guide](https://docs.fish.audio/cli/agents) · [Privacy](https://fish.audio/privacy/) · [Support](https://fish.audio/support/) · [MIT license](LICENSE)
