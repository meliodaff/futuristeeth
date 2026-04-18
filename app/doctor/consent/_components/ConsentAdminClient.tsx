"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  createConsentFormAction,
  createConsentFormVersionAction,
  setConsentFormActiveAction,
  setConsentFormRequiredAction,
  setConsentVersionActiveAction,
} from "../actions";

type ConsentVersion = {
  consent_form_version_id: string;
  display_id: string | null;
  version_label: string;
  is_active: boolean;
  effective_at: string;
  created_at: string;
};

type ConsentForm = {
  consent_form_id: string;
  display_id: string | null;
  form_key: string;
  title: string;
  description: string | null;
  is_required: boolean;
  is_active: boolean;
  created_at: string;
  versions: ConsentVersion[];
};

type ConsentPayload = {
  success?: boolean;
  data?: ConsentForm[];
  error?: string;
};

type ActionResult<T = { message: string }> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const CONSENT_CACHE_TTL_MS = 60_000;
const CONSENT_CACHE_INVALIDATED_KEY = "doctor-consent-cache-invalidated";

const consentCache = new Map<
  string,
  {
    data: ConsentForm[];
    fetchedAt: number;
  }
>();
const consentRequestInFlight = new Map<string, Promise<ConsentForm[]>>();

function mergeConsentCache(cacheKey: string, forms: ConsentForm[]) {
  consentCache.set(cacheKey, {
    data: forms,
    fetchedAt: Date.now(),
  });
}

function isConsentCacheInvalidatedAfter(fetchedAt: number) {
  if (typeof window === "undefined") return false;

  const raw = localStorage.getItem(CONSENT_CACHE_INVALIDATED_KEY);
  const ts = raw ? Number(raw) : 0;
  return Number.isFinite(ts) && ts > fetchedAt;
}

function invalidateDoctorConsentCache(cacheKey?: string) {
  if (cacheKey) {
    consentCache.delete(cacheKey);
    consentRequestInFlight.delete(cacheKey);
  } else {
    consentCache.clear();
    consentRequestInFlight.clear();
  }

  if (typeof window !== "undefined") {
    localStorage.setItem(CONSENT_CACHE_INVALIDATED_KEY, Date.now().toString());
  }
}

async function fetchConsentForms(cacheKey: string, forceRefresh = false) {
  const cached = consentCache.get(cacheKey);
  const hasFreshCache =
    !!cached &&
    Date.now() - cached.fetchedAt < CONSENT_CACHE_TTL_MS &&
    !isConsentCacheInvalidatedAfter(cached.fetchedAt);

  if (!forceRefresh && hasFreshCache && cached) {
    return cached.data;
  }

  if (!consentRequestInFlight.has(cacheKey)) {
    const request = fetch("/api/doctor/consent", {
      method: "GET",
      cache: "no-store",
    })
      .then(async (response): Promise<ConsentForm[]> => {
        const payload = (await response.json()) as ConsentPayload;

        if (!response.ok || !payload.success || !payload.data) {
          throw new Error(payload.error || "Failed to load consent forms.");
        }

        mergeConsentCache(cacheKey, payload.data);
        return payload.data;
      })
      .finally(() => {
        consentRequestInFlight.delete(cacheKey);
      });

    consentRequestInFlight.set(cacheKey, request);
  }

  return consentRequestInFlight.get(cacheKey)!;
}

const toTitleCaseWords = (value: string) =>
  value
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");

const formatDateTime = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleString();
};

const formatBooleanLabel = (value: boolean, truthy: string, falsy: string) =>
  value ? truthy : falsy;

export default function ConsentAdminClient({
  authUserId,
}: {
  authUserId: string;
}) {
  const FORMS_PAGE_SIZE = 3;
  const cacheKey = useMemo(() => `doctor-consent|${authUserId}`, [authUserId]);
  const cachedConsent = consentCache.get(cacheKey);
  const initialForms = cachedConsent?.data || [];

  const [forms, setForms] = useState<ConsentForm[]>(initialForms);
  const [loading, setLoading] = useState(initialForms.length === 0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [formsPage, setFormsPage] = useState(1);

  const [newForm, setNewForm] = useState({
    formKey: "",
    title: "",
    description: "",
    isRequired: true,
  });

  const [newVersion, setNewVersion] = useState({
    consentFormId: initialForms[0]?.consent_form_id || "",
    versionLabel: "",
    contentMarkdown: "",
    activateVersion: true,
  });

  const fieldClassName =
    "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400";

  const loadForms = useCallback(
    async (options?: { forceRefresh?: boolean }) => {
      const forceRefresh = options?.forceRefresh === true;
      const hasLoadedData = forms.length > 0;
      const shouldShowLoading = !hasLoadedData;

      if (shouldShowLoading) {
        setLoading(true);
      }

      try {
        const nextForms = await fetchConsentForms(cacheKey, forceRefresh);
        setForms(nextForms);
      } catch (loadError) {
        const nextError =
          loadError instanceof Error
            ? loadError.message
            : "Failed to load consent forms.";
        setError(nextError);
      } finally {
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    },
    [cacheKey, forms.length],
  );

  const runAction = async (
    key: string,
    task: () => Promise<ActionResult<{ message: string }>>,
  ) => {
    setBusyKey(key);
    setError(null);
    setMessage(null);

    const result = await task();

    if (!result.ok) {
      setError(result.error);
      toast.error(result.error || "Action failed.");
      setBusyKey(null);
      return;
    }

    setMessage(result.data.message || "Done.");
    toast.success(result.data.message || "Action completed.");
    invalidateDoctorConsentCache(cacheKey);
    await loadForms({ forceRefresh: true });
    setBusyKey(null);
  };

  const totalFormPages = Math.max(1, Math.ceil(forms.length / FORMS_PAGE_SIZE));
  const safeFormsPage = Math.min(formsPage, totalFormPages);
  const formsStartIndex = (safeFormsPage - 1) * FORMS_PAGE_SIZE;
  const formsEndIndex = formsStartIndex + FORMS_PAGE_SIZE;
  const paginatedForms = forms.slice(formsStartIndex, formsEndIndex);

  useEffect(() => {
    if (formsPage > totalFormPages) {
      setFormsPage(totalFormPages);
    }
  }, [formsPage, totalFormPages]);

  useEffect(() => {
    if (newVersion.consentFormId || forms.length === 0) {
      return;
    }

    setNewVersion((prev) => ({
      ...prev,
      consentFormId: forms[0].consent_form_id,
    }));
  }, [forms, newVersion.consentFormId]);

  useEffect(() => {
    void loadForms();
  }, [loadForms]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== CONSENT_CACHE_INVALIDATED_KEY) {
        return;
      }

      invalidateDoctorConsentCache(cacheKey);
      void loadForms({ forceRefresh: true });
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [cacheKey, loadForms]);

  if (loading && forms.length === 0) {
    return (
      <div className="space-y-5 animate-pulse">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="h-6 w-44 rounded bg-slate-200" />
          <div className="mt-2 h-4 w-72 rounded bg-slate-100" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="h-10 rounded bg-slate-100" />
            <div className="h-10 rounded bg-slate-100" />
            <div className="h-24 rounded bg-slate-100 sm:col-span-2" />
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="h-6 w-36 rounded bg-slate-200" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="rounded-lg border border-slate-200 p-4 space-y-3"
              >
                <div className="h-5 w-48 rounded bg-slate-100" />
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="h-4 w-2/3 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {message ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Create Consent Form
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Use a unique form key (snake_case) and a clear title patients can
          understand.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            value={newForm.formKey}
            onChange={(e) =>
              setNewForm((prev) => ({ ...prev, formKey: e.target.value }))
            }
            placeholder="form_key (example: anesthesia_consent)"
            className={fieldClassName}
          />
          <input
            value={newForm.title}
            onChange={(e) =>
              setNewForm((prev) => ({ ...prev, title: e.target.value }))
            }
            placeholder="Form title"
            className={fieldClassName}
          />
          <textarea
            value={newForm.description}
            onChange={(e) =>
              setNewForm((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Description"
            className={`${fieldClassName} sm:col-span-2`}
            rows={3}
          />
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={newForm.isRequired}
              onChange={(e) =>
                setNewForm((prev) => ({
                  ...prev,
                  isRequired: e.target.checked,
                }))
              }
            />
            Required form
          </label>
        </div>
        <button
          type="button"
          onClick={() =>
            void runAction("create-form", async () => {
              const result = await createConsentFormAction(newForm);
              if (result.ok) {
                setNewForm({
                  formKey: "",
                  title: "",
                  description: "",
                  isRequired: true,
                });
              }
              return result;
            })
          }
          disabled={busyKey === "create-form"}
          className="mt-3 rounded-lg bg-blue-500 px-4 py-2 text-sm font-bold text-white"
        >
          {busyKey === "create-form" ? "Creating..." : "Create Form"}
        </button>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Create Form Version
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Add a new legal text version. If activated, it becomes the version
          patients answer next.
        </p>
        <div className="mt-3 grid gap-3">
          <select
            value={newVersion.consentFormId}
            onChange={(e) =>
              setNewVersion((prev) => ({
                ...prev,
                consentFormId: e.target.value,
              }))
            }
            className={fieldClassName}
          >
            <option value="">Select consent form</option>
            {forms.map((form) => (
              <option key={form.consent_form_id} value={form.consent_form_id}>
                {form.title}
              </option>
            ))}
          </select>

          <input
            value={newVersion.versionLabel}
            onChange={(e) =>
              setNewVersion((prev) => ({
                ...prev,
                versionLabel: e.target.value,
              }))
            }
            placeholder="Version label (example: v1.1)"
            className={fieldClassName}
          />

          <textarea
            value={newVersion.contentMarkdown}
            onChange={(e) =>
              setNewVersion((prev) => ({
                ...prev,
                contentMarkdown: e.target.value,
              }))
            }
            placeholder="Consent text (markdown)"
            rows={6}
            className={fieldClassName}
          />

          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={newVersion.activateVersion}
              onChange={(e) =>
                setNewVersion((prev) => ({
                  ...prev,
                  activateVersion: e.target.checked,
                }))
              }
            />
            Activate immediately
          </label>
        </div>

        <button
          type="button"
          onClick={() =>
            void runAction("create-version", async () => {
              const result = await createConsentFormVersionAction(newVersion);
              if (result.ok) {
                setNewVersion((prev) => ({
                  ...prev,
                  versionLabel: "",
                  contentMarkdown: "",
                  activateVersion: true,
                }));
              }
              return result;
            })
          }
          disabled={busyKey === "create-version"}
          className="mt-3 rounded-lg bg-blue-500 px-4 py-2 text-sm font-bold text-white"
        >
          {busyKey === "create-version" ? "Saving..." : "Create Version"}
        </button>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-slate-900">Consent Forms</h2>
        <div className="mt-3 space-y-4">
          {paginatedForms.map((form) => (
            <article
              key={form.consent_form_id}
              className="rounded-lg border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {form.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Key: {form.form_key} ({toTitleCaseWords(form.form_key)})
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {form.description || "-"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    onClick={() =>
                      void runAction(`req-${form.consent_form_id}`, () =>
                        setConsentFormRequiredAction({
                          consentFormId: form.consent_form_id,
                          isRequired: !form.is_required,
                        }),
                      )
                    }
                  >
                    {form.is_required ? "Mark Optional" : "Mark Required"}
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    onClick={() =>
                      void runAction(`active-${form.consent_form_id}`, () =>
                        setConsentFormActiveAction({
                          consentFormId: form.consent_form_id,
                          isActive: !form.is_active,
                        }),
                      )
                    }
                  >
                    {form.is_active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">
                  {form.display_id || "-"}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">
                  {formatBooleanLabel(form.is_required, "Required", "Optional")}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">
                  {formatBooleanLabel(form.is_active, "Active", "Inactive")}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">
                  Created {formatDateTime(form.created_at)}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                {form.versions.map((version) => (
                  <div
                    key={version.consent_form_version_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {version.version_label}
                        {version.is_active ? " (active)" : ""}
                      </p>
                      <p className="text-xs text-slate-500">
                        Effective {formatDateTime(version.effective_at)} ·{" "}
                        {version.display_id || "-"}
                      </p>
                      <p className="text-xs text-slate-500">
                        Created {formatDateTime(version.created_at)}
                      </p>
                    </div>
                    {!version.is_active ? (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            `ver-${version.consent_form_version_id}`,
                            () =>
                              setConsentVersionActiveAction({
                                consentFormId: form.consent_form_id,
                                consentFormVersionId:
                                  version.consent_form_version_id,
                              }),
                          )
                        }
                        className="rounded-md bg-[#045458] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Set Active
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </article>
          ))}

          {forms.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              No consent forms yet.
            </div>
          ) : null}

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs text-slate-600">
              {forms.length === 0
                ? "Showing 0 of 0"
                : `Showing ${formsStartIndex + 1}-${Math.min(formsEndIndex, forms.length)} of ${forms.length}`}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFormsPage(1)}
                disabled={safeFormsPage === 1}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                First
              </button>
              <button
                type="button"
                onClick={() => setFormsPage((page) => Math.max(1, page - 1))}
                disabled={safeFormsPage === 1}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <div className="flex items-center gap-1">
                <span className="text-xs text-slate-600">
                  Page {safeFormsPage} of {totalFormPages}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFormsPage((page) => Math.min(totalFormPages, page + 1))
                }
                disabled={safeFormsPage === totalFormPages}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
              <button
                type="button"
                onClick={() => setFormsPage(totalFormPages)}
                disabled={safeFormsPage === totalFormPages}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Last
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
