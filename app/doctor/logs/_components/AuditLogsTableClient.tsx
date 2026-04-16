"use client";

import { useMemo, useState } from "react";

export type AuditLogsDisplayRow = {
  logId: string;
  createdAtLabel: string;
  action: string;
  actionLabel: string;
  entityType: string;
  entityLabel: string;
  entityReference: string | null;
  actorName: string;
  actorRoleLabel: string;
  actorDisplayId: string;
  severity: "info" | "warning" | "error";
  severityLabel: string;
  summaryText: string;
  metadata: Record<string, unknown>;
  previousStatus: string | null;
  nextStatus: string | null;
};

const severityBadgeClass = (severity: string) => {
  if (severity === "error") {
    return "bg-red-50 text-red-700 border-red-200";
  }
  if (severity === "warning") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  return "bg-blue-50 text-blue-700 border-blue-200";
};

const prettifyToken = (value: string) =>
  value
    .replace(/[_-]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const keyLabel = (key: string) =>
  prettifyToken(key.replace(/([a-z])([A-Z])/g, "$1 $2"));

const METADATA_DISPLAY_ORDER: Record<string, number> = {
  targetName: 1,
  targetRole: 2,
  doctor: 3,
  previousDoctor: 3,
  nextDoctor: 3,
  doctorDisplayId: 3,
  receptionistDisplayId: 3,
  targetEmail: 4,
  customerType: 1,
  lineItemsCount: 2,
  subtotal: 3,
  discountPercent: 4,
  discountAmount: 5,
  taxPercent: 6,
  taxAmount: 7,
  totalAmount: 8,
  paymentStatus: 9,
  source: 10,
};

const isIsoLikeDate = (value: string) => {
  if (!value) return false;
  const parsed = Date.parse(value);
  return !Number.isNaN(parsed) && /\d{4}-\d{2}-\d{2}/.test(value);
};

const isTimeLike = (value: string) => /^\d{2}:\d{2}(:\d{2})?$/.test(value);

const formatShortDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const formatReadableValue = (key: string, value: unknown): string => {
  if (value === null || value === undefined) return "Not provided";

  if (typeof value === "boolean") return value ? "Yes" : "No";

  if (typeof value === "number") {
    const lowerKey = key.toLowerCase();
    if (lowerKey.endsWith("percent") || lowerKey.includes("percent")) {
      return `${new Intl.NumberFormat("en-US").format(value)}%`;
    }

    return new Intl.NumberFormat("en-US").format(value);
  }

  if (typeof value === "string") {
    if (!value.trim()) return "Not provided";

    const lowerKey = key.toLowerCase();

    if (lowerKey.includes("status")) return prettifyToken(value);

    if (lowerKey === "source") return prettifyToken(value);

    if (
      lowerKey === "procedure" ||
      lowerKey.endsWith("procedure") ||
      lowerKey === "type" ||
      lowerKey.endsWith("type")
    ) {
      const normalized =
        value.trim().toLowerCase() === "root_canall" ? "root_canal" : value;
      return prettifyToken(normalized);
    }

    if (lowerKey.includes("date") && isIsoLikeDate(value)) {
      const date = new Date(value);
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      });
    }

    if (lowerKey.includes("time") && isTimeLike(value)) {
      const withSeconds = value.length === 5 ? `${value}:00` : value;
      const date = new Date(`2000-01-01T${withSeconds}`);
      return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
    }

    if (
      (lowerKey.endsWith("at") || lowerKey.includes("timestamp")) &&
      isIsoLikeDate(value)
    ) {
      const date = new Date(value);
      return date.toLocaleString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    }

    return value;
  }

  if (Array.isArray(value)) {
    if (key === "changedFields") {
      return value
        .map((item) =>
          typeof item === "string" ? keyLabel(item) : JSON.stringify(item),
        )
        .join(", ");
    }

    return value
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
      .join(", ");
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
};

const renderSummaryWithEntityNameBold = (row: AuditLogsDisplayRow) => {
  const patientNameRaw =
    typeof row.metadata?.patientName === "string"
      ? row.metadata.patientName
      : "";
  const itemNameRaw =
    typeof row.metadata?.itemName === "string" ? row.metadata.itemName : "";
  const supplierNameRaw =
    typeof row.metadata?.supplierName === "string"
      ? row.metadata.supplierName
      : "";
  const targetNameRaw =
    typeof row.metadata?.targetName === "string" ? row.metadata.targetName : "";

  const highlightedName =
    patientNameRaw.trim() ||
    targetNameRaw.trim() ||
    itemNameRaw.trim() ||
    supplierNameRaw.trim();

  if (!highlightedName || !row.summaryText.includes(highlightedName)) {
    return row.summaryText;
  }

  const [before, ...rest] = row.summaryText.split(highlightedName);
  const after = rest.join(highlightedName);

  return (
    <>
      {before}
      <strong>{highlightedName}</strong>
      {after}
    </>
  );
};

const statusBadgeClass = (status: string) => {
  const normalized = status.trim().toLowerCase();
  if (normalized === "received") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (normalized === "partially_received") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (normalized === "cancelled" || normalized === "rejected") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  if (normalized === "ordered" || normalized === "approved") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
};

const renderSummaryWithStatusHighlight = (row: AuditLogsDisplayRow) => {
  if (
    row.action === "purchase_order_updated" &&
    row.previousStatus &&
    row.nextStatus
  ) {
    return (
      <>
        {row.actorName} changed the purchase order status from{" "}
        <span
          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${statusBadgeClass(row.previousStatus)}`}
        >
          {prettifyToken(row.previousStatus)}
        </span>{" "}
        to{" "}
        <span
          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${statusBadgeClass(row.nextStatus)}`}
        >
          {prettifyToken(row.nextStatus)}
        </span>
        .
      </>
    );
  }

  return renderSummaryWithEntityNameBold(row);
};

const metadataEntries = (metadata: Record<string, unknown>) => {
  const appointmentDisplayId =
    typeof metadata?.appointmentDisplayId === "string"
      ? metadata.appointmentDisplayId.trim()
      : "";
  const paymentDisplayId =
    typeof metadata?.paymentDisplayId === "string"
      ? metadata.paymentDisplayId.trim()
      : "";
  const transactionDisplayId =
    typeof metadata?.transactionDisplayId === "string"
      ? metadata.transactionDisplayId.trim()
      : "";
  const requestDisplayId =
    typeof metadata?.requestDisplayId === "string"
      ? metadata.requestDisplayId.trim()
      : "";
  const supplierName =
    typeof metadata?.supplierName === "string"
      ? metadata.supplierName.trim()
      : "";
  const locationName =
    typeof metadata?.locationName === "string"
      ? metadata.locationName.trim()
      : "";
  const targetRole =
    typeof metadata?.targetRole === "string" ? metadata.targetRole.trim() : "";
  const doctorName =
    typeof metadata?.doctorName === "string" ? metadata.doctorName.trim() : "";
  const previousDoctorName =
    typeof metadata?.previousDoctorName === "string"
      ? metadata.previousDoctorName.trim()
      : "";
  const nextDoctorName =
    typeof metadata?.nextDoctorName === "string"
      ? metadata.nextDoctorName.trim()
      : "";
  const targetUserDisplayId =
    typeof metadata?.targetUserDisplayId === "string"
      ? metadata.targetUserDisplayId.trim()
      : "";
  const doctorDisplayId =
    typeof metadata?.doctorDisplayId === "string"
      ? metadata.doctorDisplayId.trim()
      : "";
  const receptionistDisplayId =
    typeof metadata?.receptionistDisplayId === "string"
      ? metadata.receptionistDisplayId.trim()
      : "";
  const targetStaffDisplayId =
    typeof metadata?.targetStaffDisplayId === "string"
      ? metadata.targetStaffDisplayId.trim()
      : "";
  const selectedStaffDisplayId =
    targetRole === "doctor"
      ? doctorDisplayId || targetStaffDisplayId || targetUserDisplayId
      : targetRole === "receptionist"
        ? receptionistDisplayId || targetStaffDisplayId || targetUserDisplayId
        : targetStaffDisplayId || targetUserDisplayId;

  const entries = Object.entries(metadata || {})
    .filter(([key, value]) => {
      if (key === "appointmentDisplayId") return false;
      if (key === "paymentDisplayId") return false;
      if (key === "transactionDisplayId") return false;
      if (key === "requestDisplayId") return false;
      if (key === "doctorName") return false;
      if (key === "previousDoctorName") return false;
      if (key === "nextDoctorName") return false;
      if (key === "targetUserId") return false;
      if (key === "targetUserDisplayId") return false;
      if (key === "targetStaffDisplayId") return false;
      if (key === "locationId") return false;
      if (key === "locationDisplayId") return false;
      return value !== undefined && value !== null && value !== "";
    })
    .map(([key, value]) => {
      if (key === "appointmentId" && appointmentDisplayId) {
        return [key, appointmentDisplayId] as [string, unknown];
      }
      if (key === "paymentId" && paymentDisplayId) {
        return [key, paymentDisplayId] as [string, unknown];
      }
      if (key === "transactionId" && transactionDisplayId) {
        return [key, transactionDisplayId] as [string, unknown];
      }
      if (key === "requestId" && requestDisplayId) {
        return [key, requestDisplayId] as [string, unknown];
      }
      if (key === "supplierId" && supplierName) {
        return [key, supplierName] as [string, unknown];
      }
      if (key === "locationId" && locationName) {
        return [key, locationName] as [string, unknown];
      }
      if (key === "doctorId" && doctorName) {
        return ["doctor", doctorName] as [string, unknown];
      }
      if (key === "previousDoctorId" && previousDoctorName) {
        return ["previousDoctor", previousDoctorName] as [string, unknown];
      }
      if (key === "nextDoctorId" && nextDoctorName) {
        return ["nextDoctor", nextDoctorName] as [string, unknown];
      }
      return [key, value] as [string, unknown];
    });

  const hasDoctorDisplayId = entries.some(([key]) => key === "doctorDisplayId");
  const hasReceptionistDisplayId = entries.some(
    ([key]) => key === "receptionistDisplayId",
  );

  if (selectedStaffDisplayId) {
    if (targetRole === "doctor" && !hasDoctorDisplayId) {
      entries.push(["doctorDisplayId", selectedStaffDisplayId]);
    }
    if (targetRole === "receptionist" && !hasReceptionistDisplayId) {
      entries.push(["receptionistDisplayId", selectedStaffDisplayId]);
    }
  }

  return entries.sort(([leftKey], [rightKey]) => {
    const leftRank = METADATA_DISPLAY_ORDER[leftKey] ?? Number.MAX_SAFE_INTEGER;
    const rightRank =
      METADATA_DISPLAY_ORDER[rightKey] ?? Number.MAX_SAFE_INTEGER;

    if (leftRank !== rightRank) return leftRank - rightRank;

    return leftKey.localeCompare(rightKey);
  });
};

export default function AuditLogsTableClient({
  rows,
}: {
  rows: AuditLogsDisplayRow[];
}) {
  const [selectedRow, setSelectedRow] = useState<AuditLogsDisplayRow | null>(
    null,
  );

  const selectedMetadata = useMemo(
    () => metadataEntries(selectedRow?.metadata || {}),
    [selectedRow],
  );

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Timestamp
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Action
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Entity
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Actor
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Severity
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Summary
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-sm text-slate-600"
                >
                  No logs found for the selected filters.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.logId}
                  className="border-b border-slate-100 last:border-b-0 cursor-pointer hover:bg-slate-50"
                  onClick={() => setSelectedRow(row)}
                  title="Click to view details"
                >
                  <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">
                    {row.createdAtLabel}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-slate-900">
                    {row.actionLabel}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    <div className="space-y-0.5">
                      <div>{row.entityLabel}</div>
                      {row.entityReference ? (
                        <div className="text-xs text-slate-500">
                          Ref: {row.entityReference}
                        </div>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    <div className="space-y-0.5">
                      <div>{row.actorName}</div>
                      <div className="text-xs text-slate-500">
                        {row.actorRoleLabel}
                        {row.actorDisplayId ? ` • ${row.actorDisplayId}` : ""}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${severityBadgeClass(row.severity)}`}
                    >
                      {row.severityLabel}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {row.action === "appointment_status_changed" &&
                    row.previousStatus &&
                    row.nextStatus
                      ? row.previousStatus.toLowerCase() === "pending" &&
                        row.nextStatus.toLowerCase() === "confirmed"
                        ? renderSummaryWithStatusHighlight(row)
                        : (() => {
                            const patientName =
                              typeof row.metadata?.patientName === "string"
                                ? row.metadata.patientName.trim()
                                : "";

                            return (
                              <>
                                {row.actorName} changed the appointment status
                                {patientName ? (
                                  <>
                                    {" for "}
                                    <strong>{patientName}</strong>
                                  </>
                                ) : row.entityReference ? (
                                  <>
                                    {" for appointment "}
                                    <strong>{row.entityReference}</strong>
                                  </>
                                ) : null}
                                {" from "}
                                <strong>
                                  {prettifyToken(row.previousStatus)}
                                </strong>
                                {" to "}
                                <strong>{prettifyToken(row.nextStatus)}</strong>
                                .
                              </>
                            );
                          })()
                      : renderSummaryWithStatusHighlight(row)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedRow ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedRow(null)}
        >
          <div
            className="w-full max-w-2xl rounded-xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Log Details
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedRow.createdAtLabel}
                </p>
              </div>
              <button
                onClick={() => setSelectedRow(null)}
                className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="space-y-4 px-5 py-4 max-h-[70vh] overflow-y-auto">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Summary
                </p>
                <p className="text-sm text-slate-800 mt-1">
                  {renderSummaryWithStatusHighlight(selectedRow)}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                  Metadata
                </p>
                {selectedMetadata.length === 0 ? (
                  <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-600">
                    No extra details were recorded for this action.
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <table className="w-full">
                      <tbody>
                        {selectedMetadata.map(([key, value]) => (
                          <tr
                            key={key}
                            className="border-b border-slate-100 last:border-b-0"
                          >
                            <td className="w-1/3 px-3 py-2 text-xs font-medium text-slate-500 bg-slate-50">
                              {keyLabel(key)}
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-800">
                              {key === "itemName" ? (
                                <strong>
                                  {formatReadableValue(key, value)}
                                </strong>
                              ) : (
                                formatReadableValue(key, value)
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
