import type { ArchitectureManifest } from '../architecture-manifest';

export const lastLoopLepinManifest: ArchitectureManifest = {
  application: 'last-loop-lepin',
  name: 'Last Loop Lépin',
  description:
    'Race-day live dashboard for a backyard ultra: runners, loops punched at the line, the ranking that falls out of them, and the photo wall.',
  actors: [
    {
      id: 'spectator',
      icon: '👀',
      name: 'Spectator',
      description: 'Follows the live ranking and the photo wall. Signs in to nothing.',
    },
    {
      id: 'race-official',
      icon: '⏱️',
      name: 'Race official',
      description:
        'Signs in with a Google account whose email is on the organiser list, then punches each loop, edits runners, and uploads photos.',
    },
  ],
  containers: [
    {
      id: 'site',
      icon: '🖥️',
      name: 'Single page application',
      technology: 'React, Vite, TanStack Query',
      description:
        'The public dashboard, the account page and the admin screens open to organisers. Reads and writes through the API.',
      sourceContainer: 'site',
      runtime: 'browser',
      hosting: 'CloudFront in front of an S3 origin, alias last-loop-lepin.borso.fr',
    },
    {
      id: 'api',
      icon: '🔌',
      name: 'HTTP API',
      technology: 'Hono on AWS Lambda, Drizzle',
      description:
        'Every endpoint, with the admin ones gated by an account session whose email is on the organiser list. Its inferred router type is the contract the single page application compiles against.',
      sourceContainer: 'api',
      runtime: 'aws',
      hosting: 'Lambda behind an API Gateway HTTP API, eu-west-3',
    },
    {
      id: 'database',
      icon: '🗄️',
      name: 'Application database',
      technology: 'Aurora DSQL, Postgres wire protocol, Drizzle',
      description:
        'One schema per stage inside a cluster shared across stages. Holds the runners, the punches, the editions and their settings, and the accounts and their session rows.',
      sourceContainer: null,
      runtime: 'aws',
      hosting: 'Aurora DSQL, eu-west-3, one cluster per application',
    },
    {
      id: 'photos-bucket',
      icon: '🪣',
      name: 'Photo bucket',
      technology: 'Amazon S3 behind its own CloudFront distribution',
      description:
        'Holds the runner photos the official uploads. Served through PhotosCdn rather than from the API.',
      sourceContainer: null,
      runtime: 'aws',
      hosting: 'S3 in eu-west-3, fronted by photos-cdn.borso.fr in prod',
    },
    {
      id: 'infrastructure',
      icon: '🏗️',
      name: 'Infrastructure definition',
      technology: 'AWS CDK, PreviewableApp plus PhotosCdn',
      description:
        'Composes the shared constructs into this application stack. Build-time only, never reached at runtime.',
      sourceContainer: 'cdk',
      runtime: 'build',
      hosting: 'Runs in CI, never at runtime',
    },
  ],
  externals: [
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
      id: 'aws-ses',
      icon: '✉️',
      name: 'Amazon SES',
      technology: 'AWS SDK, SendEmail',
      description: 'Sends the account emails of the sign-in.',
      boundary: 'aws',
      access: 'credential',
    },
    {
      id: 'browser-scroll',
      icon: '📜',
      name: 'Element scrolling',
      technology: 'Browser scroll API',
      description:
        'Read at start-up for how far iOS slides the page, so the elements pinned to the screen do not slide with it.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-location',
      icon: '🧭',
      name: 'Page location',
      technology: 'Browser location API',
      description:
        'Reloads the page when the member accepts the new version, once an answer has a shape this one does not read.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'browser-local-storage',
      icon: '💾',
      name: 'localStorage',
      technology: 'Browser storage API',
      description:
        'Holds the chosen language, the map background, the device identifier the followed runners and the pushes hang on, and the registration requests not yet claimed by an account.',
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'web-push',
      icon: '🔔',
      name: 'Web push services',
      technology: 'VAPID-signed web push through the web-push library',
      description:
        "Delivers the seat, payment-reminder, bib and followed-runner alerts to each subscribed device through its browser vendor's push service, from the API and from the one-minute schedule. A subscription answering 404 or 410 is deleted. The VAPID key pair is one pair per stage, kept in the vapid_key_pair table.",
      boundary: 'third-party',
      access: 'credential',
    },
    {
      id: 'browser-push-manager',
      icon: '🔔',
      name: 'Notifications and PushManager',
      technology: 'Browser Notification and Push APIs',
      description:
        "Asks the visitor for the notification permission and subscribes this device with the stage's VAPID public key, then the service worker shows each push. On an iPhone it only exists once the site is installed on the home screen.",
      boundary: 'browser-platform',
      access: 'open',
    },
    {
      id: 'aws-s3',
      icon: '\u{1FAA3}',
      name: 'Amazon S3',
      technology: 'AWS SDK, presigned PUT',
      description:
        'Object storage for the runner photos the official uploads, reached only through a presigned URL so no image passes through the API.',
      boundary: 'aws',
      access: 'credential',
      realisedBy: 'photos-bucket',
    },
    {
      id: 'google-identity',
      icon: '🔑',
      name: 'Google Identity Services',
      technology: 'Sign in with Google button in the browser, google-auth-library in the Lambda',
      description:
        "Signs every runner and organiser in. The browser loads Google's script and receives an ID token, and the API checks its signature, audience, issuer, expiry and verified email against Google's published certificates before opening a session.",
      boundary: 'third-party',
      access: 'account',
    },
    {
      id: 'sentry',
      icon: '🚨',
      name: 'Sentry',
      technology:
        'Error monitoring SaaS, @sentry/react in the browser and @sentry/aws-serverless in the Lambda',
      description:
        "Receives the errors nobody saw and one trace per page load and per API request. The API's request span carries the wide event's fields, and the site sends the sentry-trace and baggage headers to its own API and nowhere else. Personal data collection stays off.",
      boundary: 'third-party',
      access: 'account',
    },
  ],
};
