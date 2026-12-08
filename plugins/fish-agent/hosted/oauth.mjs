// Integrates an existing authorization server. This service never issues login
// tokens or accepts the operator's Fish API key as a substitute for user auth.
export class AuthorizationError extends Error {
  constructor() { super('Connect your Fish Audio account to use Fish Agent.'); }
}
export class AuthorizationUnavailable extends Error {
  constructor() { super('Fish account authorization is temporarily unavailable.'); }
}

export function createOAuthBroker(config, { fetchImpl = fetch, now = () => Date.now() } = {}) {
  const basic = Buffer.from(`${encodeURIComponent(config.clientId)}:${encodeURIComponent(config.clientSecret)}`).toString('base64');
  async function post(url, params) {
    try {
      const response = await fetchImpl(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams(params).toString(),
      });
      // Do not expose provider responses, credentials, or internal URLs to chats.
      if (response.status === 400) throw new AuthorizationError();
      if (!response.ok) throw new AuthorizationUnavailable();
      return await response.json();
    } catch (error) {
      if (error instanceof AuthorizationError || error instanceof AuthorizationUnavailable) throw error;
      throw new AuthorizationUnavailable();
    }
  }
  return async token => {
    const claims = await post(config.introspectionUrl, { token, token_type_hint: 'access_token' });
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    const scopes = typeof claims.scope === 'string' ? claims.scope.split(' ') : [];
    if (claims.active !== true || claims.iss !== config.issuer || !audience.includes(config.resource)
        || !Number.isFinite(claims.exp) || claims.exp <= now() / 1000
        || (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now() / 1000))
        || typeof claims.sub !== 'string' || !claims.sub.trim()
        || typeof claims.client_id !== 'string' || !claims.client_id.trim()
        || !scopes.includes(config.scope)) throw new AuthorizationError();
    return {
      subject: claims.sub,
      // RFC 8693: obtain a user-delegated credential for the Fish API instead of
      // passing a token intended for this MCP resource to another audience.
      async upstreamToken() {
        if (claims.exp <= now() / 1000) throw new AuthorizationError();
        const result = await post(config.exchangeUrl, {
          grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
          subject_token: token,
          subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
          requested_token_type: 'urn:ietf:params:oauth:token-type:access_token',
          resource: config.upstreamResource,
        });
        if (result.token_type?.toLowerCase() !== 'bearer'
            || result.issued_token_type !== 'urn:ietf:params:oauth:token-type:access_token'
            || typeof result.access_token !== 'string' || !result.access_token
            || /[\s\x00-\x1f\x7f]/.test(result.access_token)
            || result.access_token === token
            || !Number.isFinite(result.expires_in) || result.expires_in <= 0) throw new AuthorizationUnavailable();
        return result.access_token;
      },
    };
  };
}
