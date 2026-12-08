type Sentry = typeof import('@sentry/node');

let sentry: Sentry | undefined;

// Server errors go to Sentry only when SENTRY_DSN is set. Prompts, code and IPs are never sent.
export async function initErrorTracking(env: Record<string, string | undefined>) {
  if (sentry || !env.SENTRY_DSN) return;
  const sdk = await import('@sentry/node');
  sdk.init({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT || 'production',
    defaultIntegrations: false,
    integrations: [
      sdk.linkedErrorsIntegration(),
      sdk.onUncaughtExceptionIntegration(),
      sdk.onUnhandledRejectionIntegration(),
    ],
    beforeSend(event) {
      delete event.request;
      delete event.user;
      return event;
    },
  });
  sentry = sdk;
}

export function reportError(error: unknown, tags: Record<string, string> = {}) {
  sentry?.captureException(error, { tags });
}
