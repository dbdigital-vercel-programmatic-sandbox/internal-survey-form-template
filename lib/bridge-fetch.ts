// Client-side bridge auth helpers. `setBridgeAuthToken` is called by the
// webview auth gate after reading `getAppUserData().auth_token`; every request
// to a DB-backed webview API should use `bridgeFetch` so the token is attached.
let bridgeAuthToken: string | null = null

export function setBridgeAuthToken(token: string | null) {
  bridgeAuthToken =
    typeof token === "string" && token.trim() ? token.trim() : null
}

export function getBridgeAuthHeaders(headers?: HeadersInit) {
  const next = new Headers(headers)
  if (bridgeAuthToken) {
    next.set("Authorization", `Bearer ${bridgeAuthToken}`)
    next.set("at", bridgeAuthToken)
  }
  return next
}

export function bridgeFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  return fetch(input, {
    ...init,
    headers: getBridgeAuthHeaders(init.headers),
  })
}
