"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CONSENT_CHANGED_EVENT } from "@/lib/analytics-consent";
import { assignLandingMessage, exposeLandingMessage, localPreview, recordServiceArrival } from "@/lib/landing-message";

type Assignment = NonNullable<Awaited<ReturnType<typeof assignLandingMessage>>>;
export function LandingHeadline() {
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [preview, setPreview] = useState<ReturnType<typeof localPreview>>(null);
  useEffect(() => {
    let current = 0;
    const update = () => {
      const generation = ++current;
      setAssignment(null);
      const local = localPreview();
      setPreview(local);
      if (!local) void assignLandingMessage().then(value => { if (generation === current) setAssignment(value); });
    };
    update();
    window.addEventListener(CONSENT_CHANGED_EVENT, update);
    window.addEventListener("storage", update);
    return () => { current++; window.removeEventListener(CONSENT_CHANGED_EVENT, update); window.removeEventListener("storage", update); };
  }, []);
  useEffect(() => { if (assignment) exposeLandingMessage(assignment); }, [assignment]);
  const treatment = (preview ?? assignment?.variant) === "treatment";
  return <h1 data-landing-variant={preview ?? assignment?.variant ?? "unassigned"} className="max-w-3xl text-[clamp(3.65rem,7vw,7.2rem)] font-semibold leading-[0.86] tracking-[-0.055em]">
    {treatment ? <>Explore AI<br />systems.</> : <>Systems that<br />work.</>}
    <br />
    <span className="font-editorial font-normal italic" style={{ color: "var(--accent)" }}>
      {treatment ? <>See how they<br />are built.</> : <>Studies that<br />show why.</>}
    </span>
  </h1>;
}

export function LandingMessageArrival() {
  const pathname = usePathname();
  useEffect(() => {
    const arrival = () => recordServiceArrival(pathname);
    arrival();
    window.addEventListener(CONSENT_CHANGED_EVENT, arrival);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, arrival);
  }, [pathname]);
  return null;
}
