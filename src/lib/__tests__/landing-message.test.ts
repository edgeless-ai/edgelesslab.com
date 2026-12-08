import { beforeEach, afterEach, expect, test, vi } from "vitest";
const consent = vi.hoisted(() => ({ accepted: false, id: "random-consented-id", capture: vi.fn() }));
vi.mock("../analytics-consent", () => ({ hasAnalyticsConsent: () => consent.accepted, getConsentedAnonymousId: () => consent.accepted ? consent.id : null, captureConsentedEvent: consent.capture }));
import { assignLandingMessage, exposeLandingMessage, recordServiceArrival, localPreview, ASSIGNMENT_KEY } from "../landing-message";

beforeEach(() => {
  vi.clearAllMocks(); consent.accepted = false;
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_OFFLINE_MOCK");
  const values = new Map();
  vi.stubGlobal("window", { location: { hostname: "edgelesslab.com", protocol: "https:", pathname: "/", href: "https://edgelesslab.com/" }, localStorage: { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v) } });
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0" });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ flags: { "landing-message-01": { variant: "treatment" } } }) }));
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-09T00:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test("no consent means no request, identity storage or experiment capture", async () => {
  expect(await assignLandingMessage()).toBeNull(); recordServiceArrival("/services/private-ai-systems");
  expect(fetch).not.toHaveBeenCalled(); expect(consent.capture).not.toHaveBeenCalled();
  expect(window.localStorage.getItem(ASSIGNMENT_KEY)).toBeNull();
});
test("OFFLINE flags mock binds stable assignment and all events to consented ID; arrival not click", async () => {
  consent.accepted = true;
  const assignment = await assignLandingMessage();
  expect(assignment).toEqual({ id: consent.id, variant: "treatment" });
  expect(JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string)).toMatchObject({ distinct_id: consent.id, flag_keys_to_evaluate: ["landing-message-01"] });
  expect(await assignLandingMessage()).toEqual(assignment); expect(fetch).toHaveBeenCalledTimes(1);
  exposeLandingMessage(assignment!); recordServiceArrival("/field-notes");
  expect(consent.capture).toHaveBeenCalledTimes(1);
  recordServiceArrival("/services/private-ai-systems/");
  expect(consent.capture).toHaveBeenLastCalledWith("landing_message_service_arrival", expect.objectContaining({ experiment_id: "landing-message-01", experiment_visitor_id: consent.id, variant: "treatment" }));
  consent.accepted = false; recordServiceArrival("/services/private-ai-systems"); expect(consent.capture).toHaveBeenCalledTimes(2);
});
test("exclude internal, bot, local, stop and production preview overrides", async () => {
  consent.accepted = true;
  window.localStorage.setItem("edgeless.experiments.internal", "1"); expect(await assignLandingMessage()).toBeNull();
  window.localStorage.setItem("edgeless.experiments.internal", "0");
  vi.stubGlobal("navigator", { userAgent: "HeadlessChrome" }); expect(await assignLandingMessage()).toBeNull();
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0" });
  window.location.href += "?landing-message-preview=treatment"; expect(localPreview()).toBeNull();
  window.location.hostname = "localhost"; expect(localPreview()).toBe("treatment"); expect(await assignLandingMessage()).toBeNull();
  window.location.hostname = "edgelesslab.com"; vi.setSystemTime(new Date("2027-03-09T00:00:00Z")); expect(await assignLandingMessage()).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
test("revocation during request and invalid variants fail closed", async () => {
  consent.accepted = true;
  vi.mocked(fetch).mockImplementationOnce(async () => { consent.accepted = false; return { ok: true, json: async () => ({ featureFlags: { "landing-message-01": "treatment" } }) } as Response; });
  expect(await assignLandingMessage()).toBeNull(); expect(window.localStorage.getItem(ASSIGNMENT_KEY)).toBeNull();
  consent.accepted = true;
  vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ featureFlags: { "landing-message-01": true } }) } as Response);
  expect(await assignLandingMessage()).toBeNull();
});
