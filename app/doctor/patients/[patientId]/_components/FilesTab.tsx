"use client";

import { useEffect, useRef, useState } from "react";
import { IoDocumentText, IoClose, IoCloudUpload } from "react-icons/io5";
import { FaTooth } from "react-icons/fa";
import { MdPhoto } from "react-icons/md";
import { FiDownload, FiEye } from "react-icons/fi";

const FILE_BUCKET = "patient-files";

type FileItem = {
  file_id: string;
  patient_id: string;
  appointment_id: string | null;
  treatment_id: string | null;
  file_name: string;
  file_type: "xray" | "document" | "photo";
  file_url: string;
  file_size_kb: number | null;
  description: string | null;
  uploaded_by: string | null;
  uploaded_at: string;
};

type AppointmentRef = {
  appointmentId: string;
  appointmentDisplayId: string;
  appointmentDate: string;
  appointmentType: string;
};

type TreatmentRef = {
  treatmentId: string;
  treatmentDate: string;
  procedure: string;
  displayId: string;
};

type FilesTabProps = {
  patientId: string;
  appointments: AppointmentRef[];
  treatments: TreatmentRef[];
};

type UploadForm = {
  file: File | null;
  type: string;
  appointmentId: string;
  treatmentId: string;
  toothCode: string;
  description: string;
};

const BLANK_FORM: UploadForm = {
  file: null,
  type: "xray",
  appointmentId: "",
  treatmentId: "",
  toothCode: "",
  description: "",
};

const FILE_TYPES = [
  { value: "xray", label: "X-Ray" },
  { value: "document", label: "Document" },
  { value: "photo", label: "Photo" },
] as const;

const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const formatDateKey = (value: string) => {
  if (!value) return "Unknown Date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown Date";
  return date.toLocaleDateString("en-CA"); // YYYY-MM-DD for sort
};

const formatAppointmentTypeLabel = (value: string) => {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return "Appointment";
  if (normalized === "checkup") return "CheckUp";

  return normalized
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const extractToothCode = (description: string | null) => {
  if (!description) return "";
  const match = description.match(/(?:^|\n)\s*Tooth\s*:\s*([^\n]+)/i);
  return match?.[1]?.trim() || "";
};

const cleanDescription = (description: string | null) => {
  if (!description) return "";
  return description.replace(/(?:^|\n)\s*Tooth\s*:\s*([^\n]+)\s*/gi, "").trim();
};

const isImagePath = (pathOrUrl: string) =>
  /\.(jpg|jpeg|png|gif|webp|bmp)(\?.*)?$/i.test(pathOrUrl);

function FileTypeIcon({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  if (type === "xray") return <FaTooth className={className} />;
  if (type === "photo") return <MdPhoto className={className} />;
  return <IoDocumentText className={className} />;
}

function fileIconColors(type: string) {
  if (type === "xray") return "bg-blue-50 text-blue-600";
  if (type === "photo") return "bg-emerald-50 text-emerald-600";
  return "bg-slate-50 text-slate-600";
}

export default function FilesTab({
  patientId,
  appointments,
  treatments,
}: FilesTabProps) {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupBy, setGroupBy] = useState<"date" | "tooth">("date");

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string>("");

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [form, setForm] = useState<UploadForm>(BLANK_FORM);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchFiles = async () => {
    setLoading(true);
    const response = await fetch(
      `/api/patient-files/list?patientId=${encodeURIComponent(patientId)}`,
      {
        method: "GET",
        cache: "no-store",
      },
    );

    const result = (await response.json()) as {
      data?: FileItem[];
      error?: string;
    };

    if (!response.ok) {
      setUploadError(result.error || "Failed to load files.");
      setFiles([]);
      setLoading(false);
      return;
    }

    setUploadError(null);
    setFiles(result.data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  // Group files by date or tooth
  const grouped: [string, FileItem[]][] = (() => {
    const map: Record<string, FileItem[]> = {};

    for (const file of files) {
      const key =
        groupBy === "date"
          ? formatDateKey(file.uploaded_at)
          : extractToothCode(file.description) || "No Tooth Specified";

      if (!map[key]) map[key] = [];
      map[key].push(file);
    }

    const entries = Object.entries(map);
    return groupBy === "date"
      ? entries.sort(([a], [b]) => b.localeCompare(a)) // newest first
      : entries.sort(([a], [b]) => a.localeCompare(b));
  })();

  const getSignedUrl = async (fileUrl: string) => {
    if (/^https?:\/\//i.test(fileUrl)) {
      return fileUrl;
    }

    const response = await fetch("/api/patient-files/signed-url", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fileUrl }),
    });

    const result = (await response.json()) as {
      signedUrl?: string | null;
      error?: string;
    };

    if (!response.ok) {
      setUploadError(result.error || "Failed to access file.");
      return null;
    }

    return result.signedUrl ?? null;
  };

  const handlePreview = async (file: FileItem) => {
    const url = await getSignedUrl(file.file_url);
    if (!url) return;

    if (
      isImagePath(file.file_url) ||
      file.file_type === "xray" ||
      file.file_type === "photo"
    ) {
      setPreviewName(file.file_name);
      setPreviewUrl(url);
    } else {
      window.open(url, "_blank", "noreferrer");
    }
  };

  const handleDownload = async (file: FileItem) => {
    const url = await getSignedUrl(file.file_url);
    if (!url) return;

    const a = document.createElement("a");
    a.href = url;
    a.download = file.file_name;
    a.click();
  };

  const handleUpload = async () => {
    if (!form.file) return;

    setUploading(true);
    setUploadError(null);

    const body = new FormData();
    body.append("file", form.file);
    body.append("patientId", patientId);
    body.append("appointmentId", form.appointmentId);
    body.append("treatmentId", form.treatmentId);
    body.append("fileType", form.type);
    body.append("toothCode", form.toothCode);
    body.append("description", form.description);

    const response = await fetch("/api/patient-files/upload", {
      method: "POST",
      body,
    });

    const result = (await response.json()) as { error?: string };
    if (!response.ok) {
      setUploadError(result.error || "Failed to upload file.");
      setUploading(false);
      return;
    }

    setForm(BLANK_FORM);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsUploadOpen(false);
    setUploading(false);
    await fetchFiles();
  };

  const closeUpload = () => {
    if (uploading) return;
    setIsUploadOpen(false);
    setForm(BLANK_FORM);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Files &amp; Documents
        </h2>
        <div className="flex items-center gap-2">
          {/* Group toggle */}
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setGroupBy("date")}
              className={`rounded-md px-3 py-1 transition-colors cursor-pointer ${
                groupBy === "date"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              By Date
            </button>
            <button
              type="button"
              onClick={() => setGroupBy("tooth")}
              className={`rounded-md px-3 py-1 transition-colors cursor-pointer ${
                groupBy === "tooth"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              By Tooth
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <IoCloudUpload className="text-base" />
            Upload File
          </button>
        </div>
      </div>

      {/* File list */}
      {loading ? (
        <div className="space-y-5 animate-pulse">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i}>
              <div className="mb-2 h-3.5 w-28 rounded bg-slate-200" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, j) => (
                  <div
                    key={j}
                    className="h-28 rounded-xl border border-slate-200 bg-slate-100"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : files.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
          <IoDocumentText className="mx-auto mb-2 text-4xl text-slate-300" />
          <p className="text-sm font-medium text-slate-500">No files yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Upload X-rays, documents, or photos for this patient
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([groupKey, groupFiles]) => (
            <div key={groupKey}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {groupBy === "date"
                  ? formatDate(groupKey + "T00:00:00")
                  : groupKey}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {groupFiles.map((file) => {
                  const linkedAppointment = appointments.find(
                    (a) => a.appointmentId === file.appointment_id,
                  );
                  return (
                    <div
                      key={file.file_id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-300"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl ${fileIconColors(file.file_type)}`}
                        >
                          <FileTypeIcon type={file.file_type} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate text-sm font-medium text-slate-900"
                            title={file.file_name}
                          >
                            {file.file_name}
                          </p>
                          <p className="text-xs capitalize text-slate-500">
                            {file.file_type}
                          </p>
                          {extractToothCode(file.description) && (
                            <p className="text-xs text-slate-400">
                              Tooth: {extractToothCode(file.description)}
                            </p>
                          )}
                          {cleanDescription(file.description) && (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                              {cleanDescription(file.description)}
                            </p>
                          )}
                        </div>
                      </div>

                      {linkedAppointment && (
                        <p className="truncate text-xs text-slate-400">
                          Linked:{" "}
                          <span className="text-slate-600">
                            {formatAppointmentTypeLabel(
                              linkedAppointment.appointmentType,
                            )}
                          </span>{" "}
                          ({
                            linkedAppointment.appointmentDisplayId ||
                            linkedAppointment.appointmentId
                          }) {formatDate(linkedAppointment.appointmentDate)}
                        </p>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePreview(file)}
                          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          <FiEye />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(file)}
                          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          <FiDownload />
                          Download
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Image preview modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              className="absolute -right-3 -top-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-slate-700 shadow-md hover:bg-slate-100"
            >
              <IoClose />
            </button>
            <p className="mb-2 truncate text-center text-sm text-white">
              {previewName}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={previewName}
              className="max-h-[80vh] max-w-[90vw] rounded-lg object-contain"
            />
          </div>
        </div>
      )}

      {/* Upload modal */}
      {isUploadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeUpload}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Upload File
              </h3>
              <button
                type="button"
                onClick={closeUpload}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
              >
                <IoClose className="text-lg" />
              </button>
            </div>

            <div className="space-y-4">
              {/* File picker */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  File <span className="text-red-500">*</span>
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      file: e.target.files?.[0] ?? null,
                    }))
                  }
                  className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-2 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                />
              </div>

              {/* File type */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Type
                </label>
                <select
                  value={form.type}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, type: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                >
                  {FILE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Linked appointment */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Linked Appointment
                </label>
                <select
                  value={form.appointmentId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, appointmentId: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="">— None —</option>
                  {appointments.map((a) => (
                    <option key={a.appointmentId} value={a.appointmentId}>
                      {a.appointmentType} — {formatDate(a.appointmentDate)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Linked treatment */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Linked Treatment
                </label>
                <select
                  value={form.treatmentId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, treatmentId: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="">— None —</option>
                  {treatments.map((t) => (
                    <option key={t.treatmentId} value={t.treatmentId}>
                      {t.displayId || t.procedure} — {formatDate(t.treatmentDate)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tooth code */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Tooth Code{" "}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={form.toothCode}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, toothCode: e.target.value }))
                  }
                  placeholder="e.g. 11, 36, UL1"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Description{" "}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  rows={2}
                  placeholder="Add file notes or findings..."
                  className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>

              {uploadError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                  {uploadError}
                </p>
              )}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={closeUpload}
                disabled={uploading}
                className="flex-1 cursor-pointer rounded-lg border border-slate-200 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpload}
                disabled={!form.file || uploading}
                className="flex-1 cursor-pointer rounded-lg bg-slate-900 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading ? "Uploading…" : "Upload"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
