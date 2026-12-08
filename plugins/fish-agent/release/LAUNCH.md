# Fish Agent launch readiness

Status: 0.2.0-rc.1 prepared and validated; not submitted or publicly published.

Publisher: official Fish Audio. OpenAI local-MCP approval: unknown.

## Distribution decision

The current implementation is a local stdio MCP plugin. It needs a local desktop chat, a user-installed Node runtime, and each user's own Fish key. The release ZIP includes a local marketplace and installer for direct distribution on macOS/Linux.

OpenAI's public directory currently limits local MCP submissions to approved partners. Confirm the submitting organization with your OpenAI representative and obtain allowlisting before submission. A hosted alternative would require deployment plus per-user OAuth: public remote MCP submissions do not accept fixed API keys/bearer tokens. Do not expose this user's saved key through a shared service.

## Prepared

- Bundled runtime with 22 tools; no npm installation required for end users.
- Launcher with explicit standard Node locations and runtime version check.
- Release installer, private credential setup, onboarding skill, troubleshooting.
- Data-handling disclosure and third-party license notices.
- Five positive and three negative reviewer scenarios in review-cases.json.
- Draft listing and walkthrough script below.
- Automated MCP/API/preview/launcher checks. Separate clean-extraction check verifies the shipped ZIP.

## Required before directory submission

1. Use the confirmed official Fish Audio publisher. Confirm its verified business identity, owning OpenAI organization/project, and submission permission.
2. Confirm local MCP allowlisting. Do not submit until the representative confirms eligibility.
3. Fish Audio publisher metadata and the existing public Fish privacy/terms URLs are included. Confirm those policies cover this integration, verify the existing Fish support URL and confirm the repository’s MIT license applies. The technical disclosure is not a substitute for a legal policy.
4. Set up a dedicated reviewer Fish account/workspace with sample agents and sufficient testing credit. Enter credentials privately in portal Review details, never in the ZIP.
5. Run all eight review cases with that account and record outcomes. End-to-end success was reported on the earlier 0.1.2 build; that is not evidence that these exact reviewer cases passed on this release candidate.
6. Record the walkthrough and host an accessible video. Add its URL to review.demo_recording_url only when available.
7. Test a clean installation on a second Mac. Linux is structurally supported but has not been verified on a Linux host; Windows is unsupported.
8. Upload the final ZIP at https://platform.openai.com/plugins using the documented desktop-only flow. Resolve scans, complete attestations, submit for review, and publish after approval.

Repository: https://github.com/fishaudio/fish-audio-plugin, under plugins/fish-agent. No public release page, directory submission, or announcement has been created.

## Draft listing

Name: Fish Agent

Short description: Build and test real-time voice agents

Description: Create Fish Audio voice agents from a brief, refine their prompts and voices, run conversation tests, inspect results, and publish reviewed versions. Preview drafts in Fish's console or talk to published agents in a local browser. Review versions and conversation history from Codex.

Requirements disclosure: Desktop only. Requires macOS/Linux, Node.js 18+, and your own Fish Audio API key. Tests and calls may use Fish API credit. Windows is not supported in this release.

Starter prompts:
- Create a draft voice agent for my business and help me test it.
- Review my agent's prompt and write a mocked conversation test.
- Open a voice preview of my published Fish agent.

Publisher: Fish Audio (confirmed). Privacy: https://fish.audio/privacy/. Terms: https://fish.audio/terms/. Support: https://fish.audio/support/. License: MIT, matching this repository. Release countries and demo video URL remain to be finalized.

## Walkthrough recording script

Use a dedicated demo workspace; hide credentials and private data throughout.

1. Show a clean local installation, select Fish Agent, and list agents.
2. Create Review Concierge and show its draft in Fish's console.
3. Edit its greeting and confirm it is still unpublished.
4. Create one mocked simulation, run once, and show the real verdict and usage.
5. Review and publish using the current draft hash; show the live version.
6. Open the preview, start a call yourself, ask about the cafe, and hang up.
7. Retrieve the transcript; demonstrate the missing-scope and unsupported-action cases using test-only resources.
8. Explain local execution, user-owned credentials, usage charges, supported OSes, and support access.

## Sources checked December 7, 2026

- https://developers.openai.com/plugins/deploy/desktop-only
- https://developers.openai.com/plugins/deploy/submission
- https://developers.openai.com/plugins/build/plugins

## Release verification

All four automated test files passed, both skills passed validation, and the extracted ZIP completed an MCP handshake with 22 tools under a minimal PATH and isolated credential home. Runtime version matched the manifest. The archive scan found no Fish API keys, private credential files, or personal absolute paths. See validation.json and the ZIP SHA-256 file. The installer was packaged but not run on a second user machine. No reviewer-account mutations were performed.
