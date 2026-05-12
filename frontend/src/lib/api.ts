// API client for skill-station backend.
// Phase 1: thin async wrappers, one per endpoint.

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:7321";

// ---------- Types (mirror backend schema) ----------

export type Runtime = {
  vault_path: string;
  vault_exists: boolean;
  version: string;
};

export type Validation = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};

export type DeliveryRecord = {
  path: string;
  canonical_target: string;
  status: string;
  ts: string;
  error?: string;
  note?: string;
  reason?: string;
};

export type ManifestEntry = {
  source: string;
  target_clients: string[];
  backend_mode: string;
  enabled_at: string;
  last_delivery: Record<string, DeliveryRecord[]>;
};

export type SkillSummary = {
  name: string;
  dir_name: string;
  path: string;
  description: string | null;
  source: string; // "own" | "community/<repo>"
  validation: Validation;
  enabled: boolean;
  manifest_entry: ManifestEntry | null;
};

export type SkillsResp = {
  vault_exists: boolean;
  own: SkillSummary[];
  community: SkillSummary[];
  duplicates: Record<string, string[]>;
};

export type SkillDetail = SkillSummary & {
  frontmatter: Record<string, unknown>;
  body: string;
};

export type Conflict = {
  client: string;
  target_path: string;
  canonical_target: string;
  existing_kind: string;
  summary: string;
};

export type EnableReq = {
  clients: string[];
  conflict_resolution?: "backup_and_overwrite" | "skip" | null;
};

export type EnableResp = {
  ok: boolean;
  conflicts: Conflict[];
  propagated: { client: string; path: string }[];
  error?: string;
};

export type DisableReq = { clients?: string[] | null };
export type DisableResp = { ok: boolean; removed: string[]; error?: string };

export type ClientStatus = {
  name: string;
  cli_installed: boolean;
  cli_path: string | null;
  app_installed: boolean;
  skill_dirs: string[];
  skill_dirs_canonical: string[];
  notes: string;
  installed: boolean;
};

export type ReconcileClientPresence = {
  client: string;
  dir: string;
  path: string;
  hash: string;
  matches_vault_hash: boolean;
};

export type ReconcileItem = {
  name: string;
  case: number;
  summary: string;
  in_vault: boolean;
  vault_source: string | null;
  vault_hash: string | null;
  in_manifest: boolean;
  manifest_target_clients: string[];
  presences: ReconcileClientPresence[];
};

export type ReconcileGroups = {
  stable: number;
  to_adopt: number;
  to_import: number;
  conflicts: number;
  pending_delivery: number;
  drifts: number;
  zombie_manifest: number;
  orphan_manifest: number;
  extra_client: number;
  double_source: number;
};

export type ReconcilePlan = {
  items: ReconcileItem[];
  by_case: Record<string, ReconcileItem[]>;
  groups: ReconcileGroups;
  needs_attention: number;
  total: number;
};

export type OnboardingStatus = {
  completed: boolean;
  completed_at: string | null;
  skipped_steps: string[];
};

export type VaultInitReq = {
  path?: string;
  git_init?: boolean;
};

export type VaultInitResp = {
  vault: string;
  vault_path: string;
  created: string[];
  git_initialized?: boolean;
  git_note?: string;
  git_error?: string;
};

export type PreflightResp = {
  vault: {
    path: string;
    exists: boolean;
    is_git_repo: boolean;
  };
  client_count: number;
  onboarding: OnboardingStatus;
};

// ---------- HTTP core ----------

async function http<T>(
  path: string,
  init?: RequestInit & { json?: unknown }
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  let body: BodyInit | undefined = init?.body as BodyInit | undefined;
  if (init?.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    body,
    cache: "no-store",
  });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    const msg =
      (data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : null) ||
      (typeof data === "string" ? data : null) ||
      `HTTP ${res.status} ${res.statusText}`;
    throw new Error(msg);
  }
  return data as T;
}

// ---------- Endpoints ----------

export const api = {
  runtime: () => http<Runtime>("/api/runtime"),
  skills: () => http<SkillsResp>("/api/skills"),
  skill: (name: string) =>
    http<SkillDetail>(`/api/skills/${encodeURIComponent(name)}`),
  enable: (name: string, req: EnableReq) =>
    http<EnableResp>(`/api/skills/${encodeURIComponent(name)}/enable`, {
      method: "POST",
      json: req,
    }),
  disable: (name: string, req: DisableReq) =>
    http<DisableResp>(`/api/skills/${encodeURIComponent(name)}/disable`, {
      method: "POST",
      json: req,
    }),
  resync: (name: string, req: EnableReq) =>
    http<EnableResp>(`/api/skills/${encodeURIComponent(name)}/resync`, {
      method: "POST",
      json: req,
    }),
  clients: () => http<ClientStatus[]>("/api/clients"),
  manifest: () => http<Record<string, unknown>>("/api/manifest"),
  reconcileScan: () => http<ReconcilePlan>("/api/reconcile/scan"),
  onboardingStatus: () => http<OnboardingStatus>("/api/onboarding/status"),
  onboardingComplete: (skipped_steps: string[]) =>
    http<OnboardingStatus>("/api/onboarding/complete", {
      method: "POST",
      json: { skipped_steps },
    }),
  onboardingReset: () =>
    http<OnboardingStatus>("/api/onboarding/reset", { method: "POST" }),
  vaultInit: (req: VaultInitReq) =>
    http<VaultInitResp>("/api/vault/init", { method: "POST", json: req }),
  preflight: () => http<PreflightResp>("/api/health/preflight"),
};
