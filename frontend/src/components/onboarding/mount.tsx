"use client";

// Gates whether the wizard is rendered. Polls /api/onboarding/status once on
// mount; renders the wizard only if onboarding is not yet completed.

import { useEffect, useState } from "react";

import { api } from "@/lib/api";

import { OnboardingWizard } from "./wizard";

export function OnboardingMount() {
  const [show, setShow] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .onboardingStatus()
      .then((s) => {
        if (alive) setShow(!s.completed);
      })
      .catch(() => {
        /* if backend is down we silently skip — main UI will show its own error */
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!ready || !show) return null;
  return <OnboardingWizard onClose={() => setShow(false)} />;
}
