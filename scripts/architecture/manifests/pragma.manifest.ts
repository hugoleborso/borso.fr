import type { ArchitectureManifest } from '../architecture-manifest';

export const pragmaManifest: ArchitectureManifest = {
  application: 'pragma',
  name: 'Pragma',
  urlOnlyScripts: ['apps/pragma/site/public/sw.js'],
  description:
    'Band enterprise resource planning: song catalogue, member instrument mastery, rehearsal and concert sessions, setlists, and a venue pipeline.',
  actors: [
    {
      id: 'band-member',
      icon: '🧑‍🎤',
      name: 'Band member',
      description:
        'Signs in with their own account, by password or by passkey, and works the catalogue, the setlists and the sessions. Every member holds the same rights: there is no administrator role.',
    },
  ],
  containers: [
    {
      id: 'site',
      hosting: 'CloudFront in front of an S3 origin, with /api/* routed to the API in prod',
      icon: '🖥️',
      name: 'Single page application',
      technology: 'React 19, Vite, TanStack Query, Tailwind',
      description:
        'The whole user interface. Reads and writes through the typed Hono RPC client, and holds no server state of its own outside the query cache.',
      sourceContainer: 'site',
      runtime: 'browser',
    },
    {
      id: 'service-worker',
      noScannedSourceNote:
        'Ships as apps/pragma/site/public/sw.js, a plain script the scan does not read. Its helpers under site/src/sw/ are counted with the single page application.',
      hosting: 'Served from the same origin as the site',
      icon: '📴',
      name: 'Service worker',
      technology: 'Plain browser script, no bundler',
      description:
        'Caches the shell and the offline manifest so a rehearsal in a basement still renders. Ships as-is from site/public/sw.js.',
      sourceContainer: null,
      runtime: 'browser',
    },
    {
      id: 'api',
      hosting: 'Lambda behind an API Gateway HTTP API, eu-west-3',
      icon: '🔌',
      name: 'HTTP API',
      technology: 'Hono on AWS Lambda',
      description:
        'Every domain endpoint, gated by a shared-password session cookie. Its inferred router type is the contract the single page application compiles against.',
      sourceContainer: 'api',
      runtime: 'aws',
    },
    {
      id: 'domain',
      hosting: 'Compiled into both sides, deployed on neither',
      icon: '🧩',
      name: 'Shared domain rules',
      technology: 'TypeScript module, no runtime of its own',
      description:
        'The rules both sides read, reachable through @domain/*. Compiled into each side rather than deployed, and carrying only rules with a real caller on both.',
      sourceContainer: 'domain',
      runtime: 'build',
    },
    {
      id: 'database',
      noScannedSourceNote:
        'Declared by the CDK stack and filled by the migrations under api/src/database/migrations/. No application source of its own.',
      hosting: 'Aurora DSQL, eu-west-3, one cluster per application',
      icon: '🗄️',
      name: 'Application database',
      technology: 'Aurora DSQL, Postgres wire protocol, Drizzle',
      description:
        'One schema per stage inside a cluster shared across stages. Holds the catalogue, the mastery matrix, the sessions and the venue pipeline, plus the admin credentials row.',
      sourceContainer: null,
      runtime: 'aws',
    },
    {
      id: 'uploads-bucket',
      noScannedSourceNote: 'Declared by the CDK stack. No application source of its own.',
      hosting: 'S3, eu-west-3',
      icon: '🪣',
      name: 'Chord chart bucket',
      technology: 'Amazon S3, presigned PUT and GET',
      description:
        'Holds uploaded chord charts. The browser transfers bytes directly against a presigned URL, so no chart passes through the API.',
      sourceContainer: null,
      runtime: 'aws',
    },
    {
      id: 'infrastructure',
      hosting: 'Runs in CI, never at runtime',
      icon: '🏗️',
      name: 'Infrastructure definition',
      technology: 'AWS CDK',
      description:
        'Composes the shared constructs into this application stack. Build-time only, never reached at runtime.',
      sourceContainer: 'cdk',
      runtime: 'build',
    },
  ],
  externals: [
    {
      id: 'calendar-providers',
      icon: '📅',
      name: 'Calendar providers',
      technology: 'HTTPS iCalendar feeds (Google, iCloud, Outlook)',
      description:
        "Serves each member's calendar from the secret iCal address the member pasted on the account page. The API reads every feed when the Sessions page asks for free slots, keeps only the busy intervals, and never returns or logs the address. Each request is limited to https on port 443 with a public host name, re-checked on every redirect, with a size limit and a time limit.",
      boundary: 'third-party',
      access: 'credential',
    },
    {
      id: 'webauthn',
      icon: '🔑',
      name: 'WebAuthn authenticator',
      technology: 'Browser credential API, verified server side by @simplewebauthn',
      description:
        "Holds a member's passkey on their own device. The site asks the browser for an assertion and the API verifies it against the public key stored at enrolment, which is the alternative to typing a password.",
      boundary: 'third-party',
      access: 'open',
    },
    {
      id: 'openstreetmap-nominatim',
      icon: '🗺️',
      name: 'Nominatim',
      technology: 'OpenStreetMap search API',
      description:
        'Answers a bar search with the places matching it, so a new bar is picked from the map rather than typed. No key and no billing account; in exchange its usage policy caps the service at one request per second, asks for an identifying User-Agent, requires results to be cached and requires attribution, all of which the adapter and the search card carry.',
      boundary: 'third-party',
      access: 'usage-policy',
    },
    {
      id: 'youtube',
      icon: '▶️',
      name: 'YouTube',
      technology: 'iframe embed',
      description: 'Renders a reference recording inside a song page.',
      boundary: 'third-party',
      access: 'open',
    },
    {
      id: 'spotify',
      icon: '🎧',
      name: 'Spotify',
      technology: 'HTTPS Web API behind client credentials, plus an iframe embed',
      description:
        "Holding a song offers to open its Spotify track. The id is resolved once when the song is saved, by asking Spotify for the ISRC Deezer returned, so the match is on the recording's own identifier rather than on its title; a song Spotify carries no track for keeps a search address. The client credentials come from an SSM parameter the API reads at cold start. Also renders a reference recording inside a song page as an iframe.",
      boundary: 'third-party',
      access: 'credential',
    },
    {
      id: 'vimeo',
      icon: '🎬',
      name: 'Vimeo',
      technology: 'iframe embed',
      description: 'Renders a reference recording inside a song page.',
      boundary: 'third-party',
      access: 'open',
    },
    {
      id: 'soundcloud',
      icon: '☁️',
      name: 'SoundCloud',
      technology: 'iframe embed',
      description: 'Renders a reference recording inside a song page.',
      boundary: 'third-party',
      access: 'open',
    },
    {
      id: 'deezer',
      icon: '🎵',
      name: 'Deezer',
      technology: 'HTTPS public search API, plus an iframe embed',
      description:
        "The catalogue's song search: the API proxies /search and keeps the track id, the album id, the album title, the duration and the ISRC. The browser then fetches each album cover straight from Deezer by album id and falls back to a tile of the song's initials when there is none, and holding a song anywhere in the application opens its Deezer track page by that same track id. Also renders a reference recording inside a song page as an iframe. No credential is involved: the search endpoint and the album image are both public.",
      boundary: 'third-party',
      access: 'open',
    },
    {
      id: 'soundslice',
      icon: '🎸',
      name: 'Soundslice',
      technology: 'iframe embed',
      description: 'Renders an interactive chord or tab chart inside a song page.',
      boundary: 'third-party',
      access: 'open',
    },
    {
      id: 'sentry',
      icon: '🚨',
      name: 'Sentry',
      technology:
        'Error monitoring SaaS, @sentry/react in the browser and @sentry/aws-serverless in the Lambda',
      description:
        'Receives the failures nobody saw and one trace per page load or navigation: a render that crashed the page, an uncaught error in the browser, any API error that reached the 500 answer, and the browser spans joined to the Lambda request span through the sentry-trace and baggage headers, which the site sends to the pragma API and nowhere else. The site also counts the product events the analytics read, such as setlist_view_changed or entry_note_saved, as Sentry metrics carrying a few non-personal attributes. Both sides start it only on a deployed stage with a project address configured, so a missing project leaves the application unchanged. Every personal data category the SDK collects by default is switched off: no user, cookie, header, body, query string or local variable leaves the process. The site build uploads its source maps with a token and deletes them before the bundle ships.',
      boundary: 'third-party',
      access: 'account',
    },
    {
      id: 'aws-dsql',
      icon: '🗄️',
      name: 'Aurora DSQL',
      technology: 'AWS SDK signer plus Postgres wire protocol',
      description:
        'Connection tokens are minted per connection by the signer rather than held, so a warm Lambda never carries an expired password.',
      boundary: 'aws',
      access: 'credential',
      realisedBy: 'database',
    },
    {
      id: 'web-push',
      icon: '🔔',
      name: 'Web push services',
      technology: 'VAPID-signed web push through the web-push library',
      description:
        "Delivers a notification to each band member's device through that browser vendor's push service, inline after the write that caused it and bounded by a deadline, so a slow or failing push service never fails the write. A subscription answering 404 or 410 is deleted. The VAPID key pair is one pair per stage, generated by the API the first time push needs it and kept in the vapid_key_pair table, which no preview clones.",
      boundary: 'third-party',
      access: 'credential',
    },
    {
      id: 'aws-ssm',
      icon: '🔐',
      name: 'SSM Parameter Store',
      technology: 'AWS SDK, GetParameter with decryption',
      description:
        'Holds the Spotify client credentials as a SecureString, read through packages/shared/secrets/parameter-store.client.ts. Chosen over a Lambda environment variable because CDK writes those into the deployed CloudFormation template in plaintext; see ADR-2026-09-15T2023.',
      boundary: 'aws',
      access: 'credential',
    },
    {
      id: 'aws-s3',
      icon: '🪣',
      name: 'Amazon S3',
      technology: 'AWS SDK, presigned URLs',
      description: 'Object storage for chord charts, reached only through presigned URLs.',
      boundary: 'aws',
      access: 'credential',
      realisedBy: 'uploads-bucket',
    },
    {
      id: 'aws-apigateway-management',
      icon: '📡',
      name: 'API Gateway management API',
      technology: 'AWS SDK, PostToConnection',
      description:
        'The only way a Lambda reaches an open WebSocket connection. The API uses it to tell every connected member which reads went stale after a write.',
      boundary: 'aws',
      access: 'credential',
    },
    {
      id: 'browser-websocket',
      icon: '🔌',
      name: 'WebSocket',
      technology: 'Browser WebSocket API',
      description:
        'Holds the live connection, opened with a ticket the API grants, and refreshes the queries that went stale after a write.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-local-storage',
      icon: '💾',
      name: 'localStorage',
      technology: 'Browser storage API',
      description:
        'Holds the chosen locale, the marker saying this browser has signed in before, and the marker saying the member dismissed the install banner on this device. Never holds an authorisation.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-media-query',
      icon: '📐',
      name: 'matchMedia',
      technology: 'Browser layout API',
      description:
        'Breakpoint reads, subscribed through useSyncExternalStore rather than copied into state.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-network-status',
      icon: '📶',
      name: 'navigator.onLine',
      technology: 'Browser network API',
      description: 'Drives the offline banner.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-service-worker',
      icon: '📴',
      name: 'Service worker registration',
      technology: 'Browser service worker API',
      description: 'Registers the offline cache at boot, and is skipped in development.',
      boundary: 'browser-platform',
      access: 'open',
      realisedBy: 'service-worker',
    },
    {
      id: 'browser-clipboard',
      icon: '📋',
      name: 'Clipboard',
      technology: 'Browser clipboard API',
      description:
        'Puts the outreach message a member copied for one bar, or an assistant install command, on the clipboard, answering whether the write happened so a refused permission is a message in the page.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-location',
      icon: '🧭',
      name: 'Page location',
      technology: 'Browser location API',
      description:
        'Reads the page origin so the Account page shows the assistant server address of the stage it runs on, leaves the page for the address an assistant registered once the member allows or denies it, and reads the previous history entry so a back link returns to its parent page instead of stacking a new one.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-dialog',
      icon: '🪟',
      name: 'HTMLDialogElement',
      technology: 'Browser dialog API',
      description:
        'Opens a native modal where it is rendered, through a ref callback rather than an effect.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-scroll',
      icon: '📜',
      name: 'Element scrolling',
      technology: 'Browser scroll API',
      description:
        'Drives the scene chart down the screen while a song is played, and brings the current setlist pill into view. Held by a ref callback, so the timer stops when the scene unmounts. The shell scroll region is also read through its scroll event, which is what tells the bottom action bar to tuck away and come back. On the Add a song page, a resize of the visual viewport lifts the focused title field to the top, so the results of the music service under it stay above the keyboard.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-page-visibility',
      icon: '👁️',
      name: 'Page visibility',
      technology: 'document.visibilityState and its change event',
      description:
        'Tells whether a member can see the page, so the message about a deleted thing leaves the phone only once it has been shown.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-resize-observer',
      icon: '📏',
      name: 'Element resize observation',
      technology: 'Browser ResizeObserver API',
      description:
        'Reports how wide the lineup column actually is on a setlist row, so the number of instrument slots it shows comes from the room it has rather than from a breakpoint. That is what lets the +N marker appear exactly when an instrument was dropped.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-wake-lock',
      icon: '🔦',
      name: 'Screen Wake Lock',
      technology: 'Browser wake lock API',
      description:
        'Keeps the screen lit while the scene is open, so a phone on a music stand does not sleep between two songs. Absent on some browsers, where the scene simply runs without it.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-media-recorder',
      icon: '🎙️',
      name: 'Microphone and MediaRecorder',
      technology: 'Browser getUserMedia and MediaRecorder APIs',
      description:
        'Records a take from the phone microphone during a practice, in whatever format the browser produces. Absent or refused, the recording sheet offers an upload instead.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-push-manager',
      icon: '🔔',
      name: 'Notifications and PushManager',
      technology: 'Browser Notification and Push APIs',
      description:
        "Asks the member for the notification permission and subscribes this device with the stage's VAPID public key, then the service worker shows each push in the device language and opens what changed when it is tapped. On an iPhone it only exists once pragma is installed on the home screen.",
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-install-prompt',
      icon: '📲',
      name: 'Install prompt',
      technology: 'Browser beforeinstallprompt and appinstalled events',
      description:
        "Keeps the install prompt Chrome on Android defers, so the install walkthrough can offer a real Install button that opens Chrome's own dialog. Safari on iOS has no such event, and the walkthrough there is drawn only.",
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-web-locks',
      icon: '🔒',
      name: 'Web Locks',
      technology: 'Browser Web Locks API',
      description:
        'Lets one tab at a time send the changes kept on the device, so two open tabs never send the same change together.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-broadcast-channel',
      icon: '📣',
      name: 'Broadcast Channel',
      technology: 'Browser Broadcast Channel API',
      description:
        'Tells the other open tabs that the changes kept on the device moved, so each tab counts the changes of all of them.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-indexeddb',
      icon: '🗄️',
      name: 'IndexedDB',
      technology: 'Browser IndexedDB',
      description:
        'Holds each recorded take and its audio on the device until it is uploaded and created, so a take made without network is sent the next time the application opens or comes back online. Holds each change the same way until the server has answered it.',
      boundary: 'browser-platform',
      access: 'open',
    },
  ],
};
