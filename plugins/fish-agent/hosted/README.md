# Hosted Fish Agent

This is the hosted Streamable HTTP implementation for a public ChatGPT/Codex plugin. It reuses the existing Agent tool implementations and Fish Audio's OAuth account connection. The service and packaging are implemented; **production deployment and the existing OAuth backend integration are pending API backend access**. No production hostname or new OAuth capability has been provisioned by this change.

## Architecture

ChatGPT signs the user into Fish Audio's existing OAuth consent screen. It sends a resource-bound OAuth token to the hosted MCP endpoint. Each request validates that token with the trusted authorization backend; API tool calls exchange it for a Fish API credential delegated to the same account. There is no shared API key, credential database, session store, or automatic mutation retry. Per-request MCP instances prevent concurrent accounts from sharing credentials.

The service advertises 22 tools. Hosted preview returns the signed-in Fish console's **draft** preview link. Published loopback previews remain a desktop-only capability. No voice session is minted by opening a link or listing tools.

## Backend integration required

The existing public OAuth metadata at `https://api.fish.audio/.well-known/oauth-authorization-server` advertises Fish's consent page, token endpoint, dynamic client registration and S256 PKCE. The current protected resource metadata identifies `https://api.fish.audio/mcp` with scope `mcp`.

**Do not assume tokens issued for that existing resource authorize a new Agent endpoint.** The API owner must register the final Agent resource URL and scope, ensure the consent screen describes Agent read/write/test/publish access, and preserve the selected user/team and API object ownership checks. The current discovery document does not advertise introspection or token exchange; this implementation does not claim those capabilities already exist.

The standalone deployment integrates with standard OAuth endpoints:

1. **RFC 7662 introspection**: authenticate the MCP service using `client_secret_basic`. Return `active`, exact `iss`, `aud` containing the configured Agent MCP resource, numeric `exp`, optional numeric `nbf`, nonempty `sub` and `client_id`, and the granted `scope`. Revoked grants must become inactive. Validation fails closed on missing or invalid fields.
2. **RFC 8693 token exchange**: authenticate the same service client and accept the validated user's access token as `subject_token`. Return a distinct, short-lived Bearer token for the configured upstream Fish API resource. Restrict exchanges to the intended resource and the original user's/team's granted permissions. The response must include `access_token`, `token_type`, `issued_token_type`, and positive numeric `expires_in`. The downstream Fish API must validate it and enforce ownership on every Agent operation.
3. Preserve Fish's existing authorization-code + S256 PKCE, refresh/revocation, redirect validation, and DCR behavior. Honor the Agent `resource` parameter at authorization and token issuance. The account connection must work for two distinct test accounts without cross-account reads or writes.

If the backend uses internal authorization functions instead, mount `createHostedHandler(config, { authorize, createApi })` behind those functions. `authorize(token)` must validate signature or introspection, issuer, audience, expiry, grant revocation, scopes and the selected account before returning a request-local identity. `identity.upstreamToken()` must return a delegated Fish API credential. `createApi` may instead call internal Agent handlers with that validated identity. Never forward an MCP-audience token to the public REST API or use an operator key. `handler.mjs` and `oauth.mjs` keep this boundary explicit so the API team can use its existing auth implementation.

## Run and deploy

Use Node 22 or 24. From `plugins/fish-agent`:

```sh
npm ci
npm run test:hosted
docker build -t fish-agent-hosted .
docker run --rm --env-file /secure/path/fish-agent.env -p 8080:8080 fish-agent-hosted
```

Provide these values through the deployment's secret/config manager (no values belong in the public repository):

| Variable | Required value |
| --- | --- |
| `FISH_AGENT_RESOURCE_URL` | Final public HTTPS MCP URL, including its path |
| `FISH_OAUTH_ISSUER` | Exact issuer; expected Fish deployment: `https://api.fish.audio` |
| `FISH_AGENT_OAUTH_SCOPE` | Scope registered by the API team for this resource |
| `FISH_OAUTH_INTROSPECTION_URL` | API team's authenticated introspection endpoint |
| `FISH_OAUTH_EXCHANGE_URL` | API team's token endpoint supporting user token exchange |
| `FISH_AGENT_UPSTREAM_RESOURCE` | Audience/resource registered for the downstream Agent API |
| `FISH_AGENT_OAUTH_CLIENT_ID` | Service client registered for introspection/exchange |
| `FISH_AGENT_OAUTH_CLIENT_SECRET` | Service secret, delivered through a secret manager |
| `PORT` | Optional internal HTTP port; default 8080 |
| `FISH_AGENT_ALLOWED_ORIGINS` | Optional comma-separated exact HTTPS browser origins; the resource origin is allowed by default |
| `OPENAI_APPS_CHALLENGE` | Optional exact domain-verification token from the submission portal |

Terminate TLS at the ingress and preserve the public `Host` header. The service rejects arbitrary hosts/origins and ignores forwarded-host headers. Restrict the plain HTTP port to the ingress/private network. `/healthz` checks process liveness only; it does not prove OAuth or Fish API readiness. Configure the health probe's Host header to the resource hostname.

The server enforces a 1 MiB JSON limit, header/body timeouts, and no-store responses. Add ingress connection/concurrency and per-account rate limits, request-duration limits, credential/body log redaction, and monitoring in the hosting project. The container runs as a non-root user and contains no credentials. Stateless POST requests can run on multiple replicas; GET streaming and DELETE sessions return 405. No sticky routing is needed.

## Public plugin package

After the API team confirms the final public URLs, create a public configuration JSON containing `resource`, `scope`, `authorizationUrl`, `tokenUrl`, and `registrationUrl`. Fish's existing public OAuth URLs are `https://fish.audio/oauth/authorize`, `https://api.fish.audio/oauth/token`, and `https://api.fish.audio/oauth/register`; the Agent resource and scope must be confirmed separately.

```sh
npm run package:hosted -- /path/to/public-submission-config.json
```

This generates `artifacts/hosted/fish-agent-0.3.0-rc.1-hosted.zip` with hosted metadata, OAuth DCR settings, icon, license, data-handling notice, and hosted skills. It excludes the local launcher, runtime code, local key instructions, and desktop-only flag. The generator rejects secret/config fields outside its public allowlist and validates the portable manifests. The local marketplace entry is unchanged until the hosted endpoint is operational.

## Before marketplace submission

- Complete the backend integration and deploy to the final stable HTTPS endpoint. Do not upload a package using a placeholder endpoint.
- Verify discovery, ChatGPT OAuth consent, token refresh, disconnect/revocation, and real tools with two separate Fish accounts. Confirm both positive ownership and denied cross-account access. Mock tests are not evidence of production OAuth compatibility.
- Run the five positive and three negative review cases with a dedicated sample account and permitted credits. Record a walkthrough. Keep reviewer credentials outside the ZIP.
- Publish the domain-verification challenge, upload the ZIP under Fish Audio's verified publisher identity, complete the endpoint/tool scans, and submit for review. Public listing requires approval and a separate publication step.

References: [OpenAI OAuth](https://developers.openai.com/plugins/build/auth), [submission requirements](https://developers.openai.com/plugins/deploy/submission), [Fish Agents](https://docs.fish.audio/agents/overview).
