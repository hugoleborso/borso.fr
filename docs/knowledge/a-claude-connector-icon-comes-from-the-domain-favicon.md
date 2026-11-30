---
summary: 'claude.ai shows a custom connector''s icon from Google''s favicon service for the connector''s domain, not from the MCP serverInfo icons, so the icon needs a real /favicon.ico on that domain and can only be checked after a production deploy.'
triggers:
  output:
    - 's2/favicons'
    - 'serverInfo.*icons'
  commands:
    - 'favicon\.ico'
---

# A Claude connector's icon comes from its domain's favicon

Anthropic's connector FAQ (support.claude.com/en/articles/11596036-anthropic-mcp-directory-faq, read 2026-11-29) says claude.ai takes a connector's icon from Google's favicon service for the connector's domain. Check what it serves with `https://www.google.com/s2/favicons?domain=<host>&sz=64`. A GitHub issue (anthropics/claude-ai-mcp#152) reports that custom connectors ignore `serverInfo.icons` in the MCP `initialize` answer.

On 2026-11-29, `pragma.borso.fr` and `talos.borso.fr` both answered 404 from that service, while `borso.fr` answered 200 (measured). Both apps served their single-page HTML at `/favicon.ico`, because the site's fallback rewrites every unknown path.

So:

- serve a real icon at `/favicon.ico` on the connector's domain, from `site/public/`;
- keep `serverInfo.icons` too, since it is the MCP specification's field, but do not count on it;
- the result shows only after a production deploy and Google's refetch, whose delay is unknown. A validator marks it UNVERIFIABLE and points here.
