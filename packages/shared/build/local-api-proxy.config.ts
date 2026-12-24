export function proxyToLocalApi(apiPort: number, sitePort: number) {
  return {
    target: `http://localhost:${process.env.PORT ?? String(apiPort)}`,
    headers: { origin: `http://localhost:${String(sitePort)}` },
  };
}
