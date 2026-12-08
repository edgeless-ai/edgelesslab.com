import { captureConsentedEvent, getConsentedAnonymousId, hasAnalyticsConsent } from "./analytics-consent";

export const EXPERIMENT_ID = "landing-message-01";
export const ASSIGNMENT_KEY = "edgeless.landing-message-01";
export const INTERNAL_KEY = "edgeless.experiments.internal";
export const STOP = Date.parse("2027-03-09T00:00:00Z");
export type Variant = "control" | "treatment";
type Assignment = { id: string; variant: Variant };
const validVariant = (value: unknown): value is Variant => value === "control" || value === "treatment";

export function localPreview(): Variant | null {
  if (typeof window === "undefined" || !["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) return null;
  const value = new URL(window.location.href).searchParams.get("landing-message-preview");
  return validVariant(value) ? value : null;
}

export function eligible() {
  if (typeof window === "undefined" || window.location.hostname !== "edgelesslab.com" || window.location.protocol !== "https:" || Date.now() >= STOP || !hasAnalyticsConsent()) return false;
  if (/bot|crawler|spider|headless|slurp|preview/i.test(navigator.userAgent)) return false;
  try { return window.localStorage.getItem(INTERNAL_KEY) !== "1"; } catch { return false; }
}

function stored(id: string): Assignment | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(ASSIGNMENT_KEY) || "null");
    return value?.id === id && validVariant(value.variant) ? value : null;
  } catch { return null; }
}

let pending: Promise<Assignment | null> | null = null;
export async function assignLandingMessage(): Promise<Assignment | null> {
  if (!eligible()) return null;
  const id = getConsentedAnonymousId();
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!id || !key) return null;
  const cached = stored(id);
  if (cached) return cached;
  if (pending) return pending;
  pending = (async () => {
    try {
      const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
      const response = await fetch(`${host.replace(/\/$/, "")}/flags/?v=2`, {
        method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: key, distinct_id: id, flag_keys_to_evaluate: [EXPERIMENT_ID] }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return null;
      const result = await response.json();
      // Public flags v2 response; legacy featureFlags supported for older hosts.
      const variant = result.flags?.[EXPERIMENT_ID]?.variant ?? result.featureFlags?.[EXPERIMENT_ID];
      if (!validVariant(variant) || result.errorsWhileComputingFlags || !eligible() || getConsentedAnonymousId() !== id) return null;
      const assignment = { id, variant };
      window.localStorage.setItem(ASSIGNMENT_KEY, JSON.stringify(assignment));
      return assignment;
    } catch { return null; }
  })();
  try { return await pending; } finally { pending = null; }
}

function measure(event: string, assignment: Assignment) {
  if (!eligible() || getConsentedAnonymousId() !== assignment.id) return;
  void captureConsentedEvent(event, {
    experiment_id: EXPERIMENT_ID, variant: assignment.variant,
    experiment_visitor_id: assignment.id, experiment_hostname: "edgelesslab.com",
    experiment_internal: false, experiment_bot: false,
  });
}
export function exposeLandingMessage(assignment: Assignment) {
  if (window.location.pathname === "/") measure("landing_message_exposure", assignment);
}
export function recordServiceArrival(pathname: string) {
  if (!eligible() || !/^\/services\/private-ai-systems\/?$/.test(pathname)) return;
  const id = getConsentedAnonymousId();
  const assignment = id && stored(id);
  if (assignment) measure("landing_message_service_arrival", assignment);
}
