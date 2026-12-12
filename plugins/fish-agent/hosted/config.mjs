export function httpsUrl(value, name) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} must be an absolute HTTPS URL`); }
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) {
    throw new Error(`${name} must be an HTTPS URL without credentials, query, or fragment`);
  }
  return url.href;
}

export function loadConfig(env = process.env) {
  const required = name => {
    if (!env[name]?.trim()) throw new Error(`Missing ${name}`);
    return env[name].trim();
  };
  const resource = httpsUrl(required('FISH_AGENT_RESOURCE_URL'), 'FISH_AGENT_RESOURCE_URL');
  if (new URL(resource).pathname === '/') throw new Error('FISH_AGENT_RESOURCE_URL must include the MCP path');
  const issuer = required('FISH_OAUTH_ISSUER');
  httpsUrl(issuer, 'FISH_OAUTH_ISSUER');
  const scope = required('FISH_AGENT_OAUTH_SCOPE');
  if (!/^[A-Za-z0-9:_-]+$/.test(scope)) throw new Error('FISH_AGENT_OAUTH_SCOPE must be one OAuth scope');
  const port = Number(env.PORT ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  return Object.freeze({
    resource, issuer, scope, port,
    introspectionUrl: httpsUrl(required('FISH_OAUTH_INTROSPECTION_URL'), 'FISH_OAUTH_INTROSPECTION_URL'),
    exchangeUrl: httpsUrl(required('FISH_OAUTH_EXCHANGE_URL'), 'FISH_OAUTH_EXCHANGE_URL'),
    upstreamResource: httpsUrl(required('FISH_AGENT_UPSTREAM_RESOURCE'), 'FISH_AGENT_UPSTREAM_RESOURCE'),
    clientId: required('FISH_AGENT_OAUTH_CLIENT_ID'),
    clientSecret: required('FISH_AGENT_OAUTH_CLIENT_SECRET'),
    allowedOrigins: [new URL(resource).origin, ...(env.FISH_AGENT_ALLOWED_ORIGINS ?? '').split(',').filter(Boolean).map(value => {
      const url = httpsUrl(value.trim(), 'FISH_AGENT_ALLOWED_ORIGINS');
      if (new URL(url).pathname !== '/') throw new Error('Allowed origins cannot include paths');
      return new URL(url).origin;
    })],
    challenge: env.OPENAI_APPS_CHALLENGE ?? '',
  });
}
