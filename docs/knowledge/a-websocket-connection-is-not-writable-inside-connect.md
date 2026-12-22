---
summary: 'API Gateway opens a WebSocket only once the `$connect` integration returns, so a post to that connection inside `$connect` answers 410 Gone; register and greet the connection from the first frame the browser sends on `open`.'
triggers:
  paths:
    - 'apps/*/api/src/realtime/socket.service.ts'
    - 'apps/*/api/src/realtime/realtime.service.ts'
    - 'apps/*/api/src/realtime/socket-route.core.ts'
    - 'infra/cdk/src/constructs/web-socket-channel.ts'
  output:
    - 'GoneException'
    - 'not authorized to perform: execute-api:ManageConnections'
---

# A WebSocket connection is not writable inside `$connect`

AWS says two things about this moment.

- "Until execution of the integration associated with the `$connect` route is
  completed, the upgrade request is pending and the actual connection will not
  be established"
  ([`$connect` and `$disconnect` routes](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-websocket-api-route-keys-connect-disconnect.html)).
- "You might receive an error that contains `GoneException` if you post a
  message before the connection is established, or after the client has
  disconnected"
  ([`@connections` commands](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-how-to-call-websocket-api-connections.html)).

So a 410 does not always mean the client left. A connection row written in
`$connect` can be read by a broadcast before the connection opens. Code that
closes a row on 410 then closes the row of a client that is just arriving.

The `ws` server hides this locally, because it completes the handshake before
its `connection` event fires.

## What to do instead

- Let `$connect` check who connects, and write nothing.
- Send one frame when the browser's socket fires `open`. Let the `$default`
  route write the row and broadcast.
- Expect `$disconnect` to be handled before that frame, since each runs in its
  own Lambda invocation. The first post then answers 410 and closes the row.
- Grant `ManageConnections` to every function that posts, the WebSocket
  function included. `WebSocketChannel` grants it to none.
- Hold the local handshake in the `verifyClient` option of `ws`, and answer 410
  for a socket that is not accepted, as `apps/archipel/api/src/main.dev.ts` does.
