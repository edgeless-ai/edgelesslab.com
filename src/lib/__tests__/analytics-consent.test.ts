import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const sdk = vi.hoisted(() => ({
  init: vi.fn(), capture: vi.fn(), opt_out_capturing: vi.fn(),
  opt_in_capturing: vi.fn(), set_config: vi.fn(), stopSessionRecording: vi.fn(),
}));
vi.mock("posthog-js", () => ({ default: sdk }));

function storage() {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_consent_test_public_key");
  const events = new EventTarget();
  vi.stubGlobal("window", {
    localStorage: storage(), sessionStorage: storage(),
    location: { href: "https://edgelesslab.com/products/test/?email=private#fragment", origin: "https://edgelesslab.com", pathname: "/products/test/", hostname: "edgelesslab.com", reload: vi.fn() },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  });
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("navigator", { sendBeacon: vi.fn(() => true) });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("optional analytics consent", () => {
  test("experiment validity is rechecked after asynchronous SDK preparation", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("accepted");
    let valid = true;
    const pending = consent.captureConsentedEvent("stale_experiment", {}, () => valid);
    valid = false;
    await pending;
    expect(sdk.capture).not.toHaveBeenCalled();
    await consent.captureConsentedEvent("valid_experiment", {}, () => true);
    expect(sdk.capture).toHaveBeenCalledWith("valid_experiment", {});
  });
  test("no choice, invalid choice and rejection send no events or beacons", async () => {
    const consent = await import("../analytics-consent");
    const analytics = await import("../analytics");
    for (const value of [null, "yes", "rejected"]) {
      if (value) window.localStorage.setItem(consent.CONSENT_STORAGE_KEY, value);
      else window.localStorage.removeItem(consent.CONSENT_STORAGE_KEY);
      await consent.captureConsentedEvent("$pageview");
      analytics.trackCTA("buy");
      analytics.trackPurchase("test", "$1");
      analytics.trackServiceCTA("book", "https://cal.com/test");
    }
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.capture).not.toHaveBeenCalled();
    expect(navigator.sendBeacon).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(1);
  });

  test("accept persists and initializes only once for events and route changes", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("accepted");
    await Promise.all([
      consent.captureConsentedEvent("$pageview", { $current_url: "/" }),
      consent.captureConsentedEvent("$pageview", { $current_url: "/about/" }),
    ]);
    expect(window.localStorage.getItem(consent.CONSENT_STORAGE_KEY)).toBe("accepted");
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.capture.mock.calls.map(([name]) => name)).toEqual(["$pageview", "$pageview"]);
    expect(sdk.init.mock.calls[0][1]).toMatchObject({
      capture_pageview: false, request_batching: false, api_transport: "fetch",
      disable_session_recording: true, disable_surveys: true,
      disable_external_dependency_loading: true,
    });
  });

  test("revocation during SDK loading drops the pending event and initialization", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("accepted");
    const pending = consent.captureConsentedEvent("should_not_send");
    consent.setAnalyticsConsent("rejected");
    await pending;
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.capture).not.toHaveBeenCalled();
  });

  test("revocation aborts SDK transports, removes identifiers and never resumes old queues", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("accepted");
    await consent.captureConsentedEvent("allowed");
    const signal = sdk.init.mock.calls[0][1].fetch_options.signal as AbortSignal;
    const beforeSend = sdk.init.mock.calls[0][1].before_send;
    window.localStorage.setItem("ph_project_posthog", "identifier");
    window.sessionStorage.setItem("ph_project_posthog", "identifier");
    window.localStorage.setItem("theme", "dark");
    window.localStorage.setItem("edgeless.landing-message-01", JSON.stringify({ id: "stable-anonymous-id", variant: "control" }));
    window.sessionStorage.setItem("edgeless.landing-message-01", "stable-anonymous-id");
    expect(consent.setAnalyticsConsent("rejected")).toBe(true);
    expect(signal.aborted).toBe(true);
    expect(sdk.opt_out_capturing).toHaveBeenCalledOnce();
    expect(window.localStorage.getItem("ph_project_posthog")).toBeNull();
    expect(window.localStorage.getItem("edgeless.landing-message-01")).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.getItem("theme")).toBe("dark");
    expect(beforeSend({ event: "queued" })).toBeNull();
    await consent.captureConsentedEvent("rejected");
    // The settings UI reloads after revocation. A stale JS instance must stay blocked even before that reload.
    consent.setAnalyticsConsent("accepted");
    await consent.captureConsentedEvent("old_queue");
    expect(beforeSend({ event: "old_queue" })).toBeNull();
    expect(sdk.capture).toHaveBeenCalledTimes(1);
  });

  test("reject then accept without loading an SDK starts normally", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("rejected");
    expect(consent.setAnalyticsConsent("accepted")).toBe(false);
    await consent.captureConsentedEvent("accepted_later");
    expect(sdk.capture).toHaveBeenCalledWith("accepted_later", undefined);
  });

  test("stale persisted PostHog identifiers are removed before any new choice", async () => {
    const consent = await import("../analytics-consent");
    window.localStorage.setItem("ph_project_posthog", "old");
    window.sessionStorage.setItem("ph_project_posthog", "old");
    consent.reconcileAnalyticsConsent();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    expect(sdk.init).not.toHaveBeenCalled();
  });

  test("stored acceptance survives a fresh module session", async () => {
    const consent = await import("../analytics-consent");
    window.localStorage.setItem(consent.CONSENT_STORAGE_KEY, "accepted");
    await consent.captureConsentedEvent("return_visit");
    expect(sdk.capture).toHaveBeenCalledWith("return_visit", undefined);
  });

  test("cross-tab rejection aborts the active SDK before another event", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("accepted");
    await consent.captureConsentedEvent("allowed");
    window.localStorage.setItem(consent.CONSENT_STORAGE_KEY, "rejected");
    expect(consent.reconcileAnalyticsConsent()).toBe(true);
    await consent.captureConsentedEvent("blocked");
    expect(sdk.capture).toHaveBeenCalledTimes(1);
    expect(sdk.init.mock.calls[0][1].fetch_options.signal.aborted).toBe(true);
  });

  test("blocked localStorage fails closed until an explicit session choice", async () => {
    const consent = await import("../analytics-consent");
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => { throw Error("blocked"); });
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => { throw Error("blocked"); });
    await consent.captureConsentedEvent("blocked");
    expect(sdk.init).not.toHaveBeenCalled();
    consent.setAnalyticsConsent("accepted");
    await consent.captureConsentedEvent("explicit");
    expect(sdk.capture).toHaveBeenCalledWith("explicit", undefined);
  });

  test("rapid cross-tab reject/reaccept invalidates a still-loading event", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("accepted");
    const pending = consent.captureConsentedEvent("old_session");
    // Storage may already hold acceptance by the time the rejection event arrives.
    consent.reconcileAnalyticsConsent("rejected");
    consent.reconcileAnalyticsConsent("accepted");
    await pending;
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.capture).not.toHaveBeenCalled();
    await consent.captureConsentedEvent("new_session");
    expect(sdk.capture).toHaveBeenCalledWith("new_session", undefined);
  });

  test("a failed storage write cannot leave persisted acceptance in effect", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("accepted");
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => { throw Error("blocked"); });
    consent.setAnalyticsConsent("rejected");
    await consent.captureConsentedEvent("must_not_send");
    expect(sdk.init).not.toHaveBeenCalled();
    expect(consent.hasAnalyticsConsent()).toBe(false);
  });

  test("accepted purchase and service events use existing ingest only after choice", async () => {
    const consent = await import("../analytics-consent");
    const analytics = await import("../analytics");
    consent.setAnalyticsConsent("accepted");
    analytics.trackPurchase("test", "$1");
    analytics.trackServiceCTA("book", "https://cal.com/test");
    expect(navigator.sendBeacon).toHaveBeenCalledTimes(2);
    expect(vi.mocked(navigator.sendBeacon).mock.calls[0][0]).toContain("e=purchase_initiated");
    expect(vi.mocked(navigator.sendBeacon).mock.calls[1][0]).toContain("e=service_cta_clicked");
    const payloads = vi.mocked(navigator.sendBeacon).mock.calls.map(([, body]) => JSON.parse(body as string));
    expect(payloads[0].anonymous_id).toMatch(/^[a-zA-Z0-9_-]{8,128}$/);
    expect(payloads[1].anonymous_id).toBe(payloads[0].anonymous_id);
    expect(payloads[0].page_url).toBe("https://edgelesslab.com/products/test/");
    consent.setAnalyticsConsent("rejected");
    expect(window.localStorage.getItem(consent.ANALYTICS_ID_KEY)).toBeNull();
  });
});

// Cookieless pageviews are sent before, during, and after the consent choice.
// ensureCookieless is private; it is exercised indirectly through the exported
// captureCookielessPageview, and the hoisted sdk mock exposes the init config.
describe("cookieless pageviews", () => {
  test("fires before any consent with cookieless_mode always", async () => {
    const consent = await import("../analytics-consent");
    await consent.captureCookielessPageview();
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init.mock.calls[0][1]).toMatchObject({
      cookieless_mode: "always",
      persistence: "memory",
      capture_pageview: false,
      autocapture: false,
      capture_performance: false,
      disable_session_recording: true,
      opt_out_persistence_by_default: true,
      request_batching: false,
      api_transport: "fetch",
    });
    expect(sdk.capture).toHaveBeenCalledTimes(1);
    expect(sdk.capture.mock.calls[0][0]).toBe("$pageview");
    expect(sdk.capture.mock.calls[0][1]).toMatchObject({ site: "main" });
  });

  test("inits the SDK only once across multiple pageviews", async () => {
    const consent = await import("../analytics-consent");
    await consent.captureCookielessPageview({ $current_url: "/a" });
    await consent.captureCookielessPageview({ $current_url: "/b" });
    await consent.captureCookielessPageview({ $current_url: "/c" });
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.capture).toHaveBeenCalledTimes(3);
  });

  test("reports the shop site on shop.edgelesslab.com", async () => {
    window.location.hostname = "shop.edgelesslab.com";
    const consent = await import("../analytics-consent");
    await consent.captureCookielessPageview();
    expect(sdk.capture.mock.calls[0][1]).toMatchObject({ site: "shop" });
  });

  test("merges caller properties onto the pageview", async () => {
    const consent = await import("../analytics-consent");
    await consent.captureCookielessPageview({ site: "main", route: "/pricing" });
    expect(sdk.capture.mock.calls[0][1]).toMatchObject({ site: "main", route: "/pricing" });
  });

  test("does not init when no PostHog key is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    const consent = await import("../analytics-consent");
    await consent.captureCookielessPageview();
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.capture).not.toHaveBeenCalled();
  });

  test("survives revocation - cookieless is consent-independent", async () => {
    const consent = await import("../analytics-consent");
    consent.setAnalyticsConsent("rejected");
    await consent.captureCookielessPageview();
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.capture).toHaveBeenCalledTimes(1);
    // Revoking consent must not retire the cookieless SDK or its transports.
    expect(sdk.opt_out_capturing).not.toHaveBeenCalled();
    expect(sdk.set_config).not.toHaveBeenCalled();
  });
});

// UTM parameter capture and attachment to consented events
describe("UTM parameter capture", () => {
  test("captures UTM params from URL on first call", async () => {
    vi.stubGlobal("window", {
      localStorage: storage(), sessionStorage: storage(),
      location: { href: "https://edgelesslab.com/?utm_source=google&utm_medium=organic&utm_campaign=brand", origin: "https://edgelesslab.com", pathname: "/", hostname: "edgelesslab.com", reload: vi.fn() },
      addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    });
    const consent = await import("../analytics-consent");
    const utm = consent.captureUtmParams();
    expect(utm).toEqual({
      utm_source: "google",
      utm_medium: "organic",
      utm_campaign: "brand",
    });
    // Cached in sessionStorage
    expect(window.sessionStorage.getItem(consent.UTM_STORAGE_KEY)).toBeTruthy();
  });

  test("returns cached UTM params on subsequent calls even after navigation", async () => {
    const sharedSession = storage();
    vi.stubGlobal("window", {
      localStorage: storage(), sessionStorage: sharedSession,
      location: { href: "https://edgelesslab.com/?utm_source=twitter&utm_medium=social", origin: "https://edgelesslab.com", pathname: "/", hostname: "edgelesslab.com", reload: vi.fn() },
      addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    });
    const consent = await import("../analytics-consent");
    // First call captures from URL
    const first = consent.captureUtmParams();
    expect(first).toEqual({ utm_source: "twitter", utm_medium: "social" });

    // Simulate navigation to a page without UTM params — same sessionStorage
    vi.stubGlobal("window", {
      localStorage: storage(), sessionStorage: sharedSession,
      location: { href: "https://edgelesslab.com/products", origin: "https://edgelesslab.com", pathname: "/products", hostname: "edgelesslab.com", reload: vi.fn() },
      addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    });
    // getUtmParams returns cached value
    const cached = consent.getUtmParams();
    expect(cached).toEqual({ utm_source: "twitter", utm_medium: "social" });
  });

  test("returns empty object when no UTM params in URL", async () => {
    vi.stubGlobal("window", {
      localStorage: storage(), sessionStorage: storage(),
      location: { href: "https://edgelesslab.com/", origin: "https://edgelesslab.com", pathname: "/", hostname: "edgelesslab.com", reload: vi.fn() },
      addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    });
    const consent = await import("../analytics-consent");
    const utm = consent.captureUtmParams();
    expect(utm).toEqual({});
  });

  test("attaches UTM params to consented events", async () => {
    vi.stubGlobal("window", {
      localStorage: storage(), sessionStorage: storage(),
      location: { href: "https://edgelesslab.com/?utm_source=google&utm_medium=cpc&utm_campaign=launch", origin: "https://edgelesslab.com", pathname: "/", hostname: "edgelesslab.com", reload: vi.fn() },
      addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    });
    const consent = await import("../analytics-consent");
    consent.captureUtmParams();
    consent.setAnalyticsConsent("accepted");
    await consent.captureConsentedEvent("cta_clicked", { cta_name: "hero_view_products" });
    expect(sdk.capture).toHaveBeenCalledWith("cta_clicked", {
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: "launch",
      cta_name: "hero_view_products",
    });
  });

  test("does not attach UTM params to cookieless pageviews", async () => {
    vi.stubGlobal("window", {
      localStorage: storage(), sessionStorage: storage(),
      location: { href: "https://edgelesslab.com/?utm_source=google", origin: "https://edgelesslab.com", pathname: "/", hostname: "edgelesslab.com", reload: vi.fn() },
      addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    });
    const consent = await import("../analytics-consent");
    consent.captureUtmParams();
    await consent.captureCookielessPageview();
    // Cookieless events should NOT include UTM params (they are anonymous)
    const call = sdk.capture.mock.calls[0][1];
    expect(call).not.toHaveProperty("utm_source");
    expect(call).toMatchObject({ site: "main" });
  });
});
