"use client";

import { useMemo, useState } from "react";
import type { Supplier } from "./types";

export default function SuppliersView({
  suppliers,
  canApproveSuppliers = false,
  onApprovalAction,
}: {
  suppliers: Supplier[];
  canApproveSuppliers?: boolean;
  onApprovalAction?: (
    supplierId: string,
    action: "approve" | "reject",
    approvalNotes?: string,
  ) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [approvalFilter, setApprovalFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [pendingActionSupplierId, setPendingActionSupplierId] = useState<
    string | null
  >(null);
  const [rejectModalSupplier, setRejectModalSupplier] = useState<{
    supplier_id: string;
    supplier_name: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  const cities = useMemo(() => {
    return Array.from(
      new Set(suppliers.map((supplier) => supplier.city).filter(Boolean)),
    ) as string[];
  }, [suppliers]);

  const filteredSuppliers = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return suppliers.filter((supplier) => {
      const matchesSearch =
        keyword.length === 0 ||
        supplier.supplier_name.toLowerCase().includes(keyword) ||
        (supplier.display_id || "").toLowerCase().includes(keyword) ||
        (supplier.contact_person || "").toLowerCase().includes(keyword) ||
        (supplier.email || "").toLowerCase().includes(keyword);

      const matchesCity = cityFilter === "all" || supplier.city === cityFilter;

      const matchesApproval =
        approvalFilter === "all" ||
        (supplier.approval_status || "approved") === approvalFilter;

      return matchesSearch && matchesCity && matchesApproval;
    });
  }, [approvalFilter, cityFilter, search, suppliers]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search supplier, contact, email, or ID"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-80"
        />

        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-48"
        >
          <option value="all">All Cities</option>
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>

        <select
          value={approvalFilter}
          onChange={(e) =>
            setApprovalFilter(
              e.target.value as "all" | "pending" | "approved" | "rejected",
            )
          }
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-52"
        >
          <option value="all">All Approval Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredSuppliers.length === 0 ? (
          <div className="col-span-full rounded-lg border border-slate-200 bg-white p-8 text-center text-slate-600">
            No suppliers match the selected filters.
          </div>
        ) : (
          filteredSuppliers.map((supplier) => (
            <div
              key={supplier.supplier_id}
              className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300"
            >
              {(() => {
                const approvalStatus = supplier.approval_status || "approved";
                const statusClassName =
                  approvalStatus === "approved"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : approvalStatus === "rejected"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-amber-50 text-amber-700 border-amber-200";

                return (
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <h3 className="font-semibold text-slate-900">
                      {supplier.supplier_name}
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                        {supplier.display_id}
                      </span>
                      <span
                        className={`rounded border px-2 py-1 text-xs font-semibold uppercase ${statusClassName}`}
                      >
                        {approvalStatus}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-2 text-sm text-slate-600">
                {supplier.contact_person && (
                  <p>
                    <span className="font-medium text-slate-700">Contact:</span>{" "}
                    {supplier.contact_person}
                  </p>
                )}
                {supplier.email && (
                  <p>
                    <span className="font-medium text-slate-700">Email:</span>{" "}
                    {supplier.email}
                  </p>
                )}
                {supplier.phone && (
                  <p>
                    <span className="font-medium text-slate-700">Phone:</span>{" "}
                    {supplier.phone}
                  </p>
                )}
                {supplier.city && (
                  <p>
                    <span className="font-medium text-slate-700">City:</span>{" "}
                    {supplier.city}
                  </p>
                )}
                {supplier.payment_terms && (
                  <p>
                    <span className="font-medium text-slate-700">
                      Payment Terms:
                    </span>{" "}
                    {supplier.payment_terms}
                  </p>
                )}
              </div>

              {canApproveSuppliers &&
                (supplier.approval_status || "approved") === "pending" && (
                  <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={
                        pendingActionSupplierId === supplier.supplier_id ||
                        !onApprovalAction
                      }
                      onClick={async () => {
                        if (!onApprovalAction) return;

                        setPendingActionSupplierId(supplier.supplier_id);
                        try {
                          await onApprovalAction(
                            supplier.supplier_id,
                            "approve",
                          );
                        } finally {
                          setPendingActionSupplierId(null);
                        }
                      }}
                      className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={
                        pendingActionSupplierId === supplier.supplier_id ||
                        !onApprovalAction
                      }
                      onClick={() => {
                        setRejectReason("");
                        setRejectError("");
                        setRejectModalSupplier({
                          supplier_id: supplier.supplier_id,
                          supplier_name: supplier.supplier_name,
                        });
                      }}
                      className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                )}
            </div>
          ))
        )}
      </div>

      {rejectModalSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <h3 className="text-base font-semibold text-slate-900">
              Reject Supplier
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Provide a rejection reason for {rejectModalSupplier.supplier_name}
              .
            </p>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Rejection Reason
              </label>
              <textarea
                rows={4}
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  if (rejectError) setRejectError("");
                }}
                placeholder="State why this supplier is rejected"
                className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-rose-500 ${
                  rejectError
                    ? "border border-rose-400"
                    : "border border-slate-300"
                }`}
              />
              {rejectError && (
                <p className="mt-2 text-xs font-medium text-rose-700">
                  {rejectError}
                </p>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (pendingActionSupplierId) return;
                  setRejectModalSupplier(null);
                  setRejectReason("");
                  setRejectError("");
                }}
                disabled={!!pendingActionSupplierId}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!onApprovalAction || !rejectModalSupplier) return;

                  const trimmedReason = rejectReason.trim();
                  if (!trimmedReason) {
                    setRejectError("Rejection reason is required.");
                    return;
                  }

                  setPendingActionSupplierId(rejectModalSupplier.supplier_id);
                  try {
                    await onApprovalAction(
                      rejectModalSupplier.supplier_id,
                      "reject",
                      trimmedReason,
                    );
                    setRejectModalSupplier(null);
                    setRejectReason("");
                    setRejectError("");
                  } finally {
                    setPendingActionSupplierId(null);
                  }
                }}
                disabled={!!pendingActionSupplierId}
                className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingActionSupplierId ? "Submitting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
