---
summary: 'In a hosted session Node''s `fetch` ignores `HTTPS_PROXY`, so the proxy never swaps a placeholder for the saved credential and the vendor answers 400 or 401 where `curl` gets 200. Run node with `NODE_USE_ENV_PROXY=1`.'
triggers:
  output:
    - 'invalid_client'
    - 'fetch failed'
---

# Node's `fetch` skips the session proxy, and the credential it carries

A hosted session reaches the network through a proxy. A credential the operator
saves on the environment never enters the sandbox. The proxy puts it on each
request to its host, in place of the placeholder the request carries.

`curl` reads `HTTPS_PROXY`. Node's `fetch` does not by default. So the same
request gives two answers, measured on 2026-12-26 from this sandbox with Node 24
and a placeholder Basic header:

| Call to `POST https://accounts.spotify.com/api/token` | Answer |
| --- | --- |
| `curl` | 200 |
| `node measure.mjs`, plain `fetch` | 400 `invalid_client` |
| `NODE_USE_ENV_PROXY=1 node measure.mjs` | 200 |

That `fetch` skips the proxy is inferred from the third row. The session's
network policy lets the direct request through for this host, which is why the
symptom is a vendor's refusal and not a blocked connection.

## What to do

Run a measuring script with `NODE_USE_ENV_PROXY=1`, or measure with `curl`. A
400 or 401 from a vendor whose key the operator has saved is this before it is a
wrong key. Do not ask him for the key again.

See [`a-connect-403-is-the-environments-network-policy.md`](./a-connect-403-is-the-environments-network-policy.md)
for the refusal the proxy itself gives.
