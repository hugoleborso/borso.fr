---
status: open
found-in: '#pending'
right: 'the operator own claude.ai account (connector settings)'
---

# Reconnect the Pragma Claude connector at pragma-music.fr

Once the move of pragma to `pragma-music.fr` is deployed, change the Pragma connector's URL to `https://pragma-music.fr/mcp` and sign in again. The old address answers a `308`, and a redirect across origins drops the `Authorization` header, so the old connector stops working.

## Done when

A session calls `mcp__Pragma__get_me` and gets the operator's member back.
