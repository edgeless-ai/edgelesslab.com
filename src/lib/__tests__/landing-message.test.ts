import { beforeEach, afterEach, expect, test, vi } from "vitest";
const consent = vi.hoisted(() => ({ accepted: false, id: "random-consented-id", generation: 0, capture: vi.fn() }));
vi.mock("../analytics-consent", () => ({ reconcileAnalyticsConsent: vi.fn(), analyticsConsentGeneration: () => consent.generation, hasAnalyticsConsent: () => consent.accepted, getConsentedAnonymousId: () => consent.accepted ? consent.id : null, captureConsentedEvent: consent.capture }));
import { assignLandingMessage, exposeLandingMessage, recordServiceArrival, localPreview, ASSIGNMENT_KEY } from "../landing-message";
const response = (variant: unknown = "treatment", enabled = true) => ({ ok: true, json: async () => ({ flags: { "landing-message-01": { variant, enabled } } }) }) as Response;
beforeEach(() => {
  vi.clearAllMocks(); consent.accepted = false; consent.id = "random-consented-id"; consent.generation = 0;
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_OFFLINE_MOCK");
  const values = new Map();
  vi.stubGlobal("window", { location: { hostname: "edgelesslab.com", protocol: "https:", pathname: "/", href: "https://edgelesslab.com/" }, localStorage: { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v) } });
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0" });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response()));
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-09T00:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test("no consent means no request, assignment storage or experiment capture", async () => {
  expect(await assignLandingMessage()).toBeNull(); await recordServiceArrival("/services/private-ai-systems");
  expect(fetch).not.toHaveBeenCalled(); expect(consent.capture).not.toHaveBeenCalled();
  expect(window.localStorage.getItem(ASSIGNMENT_KEY)).toBeNull();
});
test("OFFLINE mock binds stable assignment and arrival to matching ID; cached landing revalidates", async () => {
  consent.accepted = true;
  const assignment = await assignLandingMessage();
  expect(assignment).toEqual({ id: consent.id, variant: "treatment" });
  expect(JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string)).toMatchObject({ distinct_id: consent.id, flag_keys_to_evaluate: ["landing-message-01"] });
  expect(await assignLandingMessage()).toEqual(assignment); expect(fetch).toHaveBeenCalledTimes(2);
  exposeLandingMessage(assignment!); await recordServiceArrival("/field-notes");
  expect(consent.capture).toHaveBeenCalledTimes(1);
  window.location.pathname = "/services/private-ai-systems/";
  await recordServiceArrival(window.location.pathname);
  expect(consent.capture).toHaveBeenLastCalledWith("landing_message_service_arrival", expect.objectContaining({ experiment_visitor_id: consent.id, variant: "treatment" }), expect.any(Function));
  consent.accepted = false; await recordServiceArrival(window.location.pathname);
  expect(consent.capture).toHaveBeenCalledTimes(2);
});
test("exclude internal, bot, local and production preview overrides", async () => {
  consent.accepted = true;
  window.localStorage.setItem("edgeless.experiments.internal", "1"); expect(await assignLandingMessage()).toBeNull();
  window.localStorage.setItem("edgeless.experiments.internal", "0");
  vi.stubGlobal("navigator", { userAgent: "HeadlessChrome" }); expect(await assignLandingMessage()).toBeNull();
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0" });
  window.location.href = "https://edgelesslab.com/?landing-message-preview=treatment"; expect(localPreview()).toBeNull();
  window.location.hostname = "localhost"; expect(localPreview()).toBe("treatment"); expect(await assignLandingMessage()).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
test("revocation during request and invalid variants fail closed", async () => {
  consent.accepted = true;
  vi.mocked(fetch).mockImplementationOnce(async () => { consent.accepted = false; return response(); });
  expect(await assignLandingMessage()).toBeNull(); expect(window.localStorage.getItem(ASSIGNMENT_KEY)).toBeNull();
  consent.accepted = true; vi.mocked(fetch).mockResolvedValueOnce(response(true));
  expect(await assignLandingMessage()).toBeNull();
});
test("cached assignments and arrivals fail closed on disabled flag, errors or variant mismatch", async () => {
  consent.accepted = true; await assignLandingMessage();
  for (const invalid of [response("treatment", false), response(false), response("control"), { ok: false } as Response]) {
    vi.mocked(fetch).mockResolvedValue(invalid);
    expect(await assignLandingMessage()).toBeNull();
    window.location.pathname = "/services/private-ai-systems/";
    await recordServiceArrival(window.location.pathname);
  }
  expect(consent.capture).not.toHaveBeenCalled();
});
test("recruitment close blocks assignment/exposure; existing followup stops March9", async () => {
  consent.accepted = true;
  vi.setSystemTime(new Date("2027-03-01T23:59:59.999Z"));
  const assignment = await assignLandingMessage();
  vi.setSystemTime(new Date("2027-03-02T00:00:00Z"));
  expect(await assignLandingMessage()).toBeNull(); exposeLandingMessage(assignment!);
  expect(consent.capture).not.toHaveBeenCalled();
  window.location.pathname = "/services/private-ai-systems/";
  await recordServiceArrival(window.location.pathname);
  expect(consent.capture).toHaveBeenCalledTimes(1);
  vi.setSystemTime(new Date("2027-03-09T00:00:00Z"));
  await recordServiceArrival(window.location.pathname);
  expect(consent.capture).toHaveBeenCalledTimes(1);
});
test("identity and consent-generation races reject responses and deferred captures", async () => {
  consent.accepted = true;
  for (const change of [() => { consent.id = "replacement"; }, () => { consent.generation++; }]) {
    vi.mocked(fetch).mockImplementationOnce(async () => { change(); return response(); });
    expect(await assignLandingMessage()).toBeNull();
  }
  const assignment = await assignLandingMessage(); exposeLandingMessage(assignment!);
  const guard = consent.capture.mock.calls[0][2];
  expect(guard()).toBe(true); consent.id = "another-id"; expect(guard()).toBe(false);
});
test("arrival response after route departure cannot capture", async () => {
  consent.accepted = true; await assignLandingMessage();
  window.location.pathname = "/services/private-ai-systems/";
  vi.mocked(fetch).mockImplementationOnce(async () => { window.location.pathname = "/"; return response(); });
  await recordServiceArrival("/services/private-ai-systems/");
  expect(consent.capture).not.toHaveBeenCalled();
});
test("assignment response crossing recruitment close cannot persist or expose", async () => {
  consent.accepted = true;
  vi.setSystemTime(new Date("2027-03-01T23:59:59.999Z"));
  vi.mocked(fetch).mockImplementationOnce(async () => {
    vi.setSystemTime(new Date("2027-03-02T00:00:00Z"));
    return response();
  });
  expect(await assignLandingMessage()).toBeNull();
  expect(window.localStorage.getItem(ASSIGNMENT_KEY)).toBeNull();
  expect(consent.capture).not.toHaveBeenCalled();
});
test("service flag response rejects identity, revoke/reaccept and observation-stop races", async () => {
  consent.accepted = true;
  for (const change of [() => { consent.id = "replaced"; }, () => { consent.generation++; }, () => { vi.setSystemTime(new Date("2027-03-09T00:00:00Z")); }]) {
    window.location.pathname = "/";
    await assignLandingMessage();
    window.location.pathname = "/services/private-ai-systems/";
    vi.mocked(fetch).mockImplementationOnce(async () => { change(); return response(); });
    await recordServiceArrival(window.location.pathname);
  }
  expect(consent.capture).not.toHaveBeenCalled();
});
