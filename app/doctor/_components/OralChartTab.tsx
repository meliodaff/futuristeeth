"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

type OralChart = {
  chartId: string;
  displayId: string;
  numberingSystem: string;
  notes: string;
  examDate: string;
  periodontalStatus: string;
  occlusionClassification: string;
  overjetMm: number | null;
  overbiteMm: number | null;
  midlineDeviationMm: number | null;
  hasCrossbite: boolean;
  applianceOrthodontic: boolean;
  applianceStayplate: boolean;
  applianceOther: string;
  tmdClenching: boolean;
  tmdClicking: boolean;
  tmdTrismus: boolean;
  tmdMuscleSpasm: boolean;
  intraoralNotes: string;
  updatedAt: string;
};

type Tooth = {
  toothRecordId: string;
  toothCode: number | null;
  isPrimary: boolean;
  notes: string;
};

type Surface = {
  toothRecordId: string;
  surface: string;
  condition: string;
  fillingMaterial: string;
};

type Procedure = {
  toothRecordId: string;
  surface: string;
  fillingMaterial: string;
  fillingQuantity: number | null;
  treatmentId: string;
  treatmentName: string;
  performedAt: string;
};

type Finding = {
  toothCode: number | null;
  surface: string;
  code: string;
  note: string;
};

type FindingFormRow = {
  id: string;
  code: string;
  surface: string;
  note: string;
};

type SurfaceFormRow = {
  surface: string;
  enabled: boolean;
  condition: string;
  fillingMaterial: string;
};

type OralChartTabProps = {
  patientId: string;
  oralChart: OralChart | null;
  oralTeeth: Tooth[];
  oralSurfaceConditions: Surface[];
  oralProcedures: Procedure[];
  oralFindings: Finding[];
};

type HistoryEventInput = {
  chartId: string;
  entityType: "chart" | "tooth";
  changeType: "update" | "upsert";
  toothCode?: number | null;
  previousData: unknown;
  nextData: unknown;
};

type HistoryRow = {
  history_id?: string | null;
  chart_id?: string | null;
  entity_type?: "chart" | "tooth" | null;
  change_type?: "update" | "upsert" | null;
  tooth_code?: number | null;
  previous_data?: unknown;
  next_data?: unknown;
  changed_at?: string | null;
};

type PerioRecord = {
  perio_id?: string | null;
  display_id?: string | null;
  tooth_record_id?: string | null;
  appointment_id?: string | null;
  recorded_by?: string | null;
  pocket_depth_mm?: number[] | null;
  bleeding_points?: boolean[] | null;
  recession_mm?: number[] | null;
  furcation_grade?: number | null;
  recorded_at?: string | null;
  tooth_records?: {
    tooth_code?: number | null;
    patient_id?: string | null;
  } | null;
};

type SaveToothApiResponse = {
  data?: {
    chartId: string;
    tooth: Tooth;
    surfaces: Surface[];
    findings: Finding[];
  };
  error?: string;
};

const SURFACE_OPTIONS = [
  "mesial",
  "distal",
  "buccal",
  "lingual",
  "occlusal",
  "incisal",
];

const SURFACE_CONDITION_OPTIONS = [
  "sound_tooth",
  "colored_composite_filling",
  "caries_decay",
  "fractured_tooth",
  "missing_tooth",
  "root_canal_treated",
  "periodontitis",
  "tooth_extraction",
  "supraerrupted_tooth",
  "root_fragment",
  "pontic",
  "complete_denture",
  "partial_denture",
  "white_spot_lesion",
  "cavitated_lesion",
  "early_childhood_caries",
  "mild_gingivitis",
  "moderate_gingivitis",
  "severe_gingivitis",
  "anug",
  "mobility_1",
  "mobility_2",
  "mobility_3",
  "abrasion",
  "attrition",
  "abfraction",
  "erosion",
  "dental_implant",
  "mini_dental_implant",
  "amalgam_filling",
  "pit_and_fissure_sealants",
  "glass_ionomer_filling",
  "temporary_filling",
  "jacket_crown",
  "porcelain_fused_to_metal_crown",
  "plastic_crowns",
  "zirconia_crown",
  "metal_crown",
  "rotated_tooth",
  "microdontia",
  "macrodontia",
  "anodontia",
  "hyperdontia_supernumerary",
];

const FILLING_MATERIAL_OPTIONS = [
  "composite",
  "amalgam",
  "gold",
  "ceramic",
  "glass_ionomer",
];

const CODE_OPTIONS = [
  "D",
  "M",
  "F",
  "X",
  "XO",
  "RF",
  "MO",
  "IM",
  "J",
  "A",
  "AB",
  "P",
  "I",
  "FX",
  "S",
  "RM",
  "O",
  "CM",
  "SP",
];

const OCCLUSION_OPTIONS = ["", "class_i", "class_ii", "class_iii"];
const OCCLUSION_LABELS: Record<string, string> = {
  class_i: "Class I",
  class_ii: "Class II",
  class_iii: "Class III",
};
const PERIO_OPTIONS = [
  "",
  "gingivitis",
  "early_periodontitis",
  "moderate_periodontitis",
  "advanced_periodontitis",
];

const TOOTH_ROWS = [
  Array.from({ length: 16 }, (_, index) => index + 1),
  Array.from({ length: 16 }, (_, index) => index + 17),
  Array.from({ length: 16 }, (_, index) => index + 33),
];
const TOOTH_CODE_OPTIONS = Array.from(
  new Set(TOOTH_ROWS.filter((_, index) => index !== 1).flat()),
);

const SURFACE_WHEEL_SEGMENTS = [
  { surface: "buccal", startAngle: 315, endAngle: 405, label: "B" },
  { surface: "distal", startAngle: 45, endAngle: 135, label: "D" },
  { surface: "lingual", startAngle: 135, endAngle: 225, label: "L" },
  { surface: "mesial", startAngle: 225, endAngle: 315, label: "M" },
];

const polarToCartesian = (
  centerX: number,
  centerY: number,
  radius: number,
  angleInDegrees: number,
) => {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;

  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
};

const describeRingSegment = (
  centerX: number,
  centerY: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number,
) => {
  const arcAngle = endAngle - startAngle;
  const largeArcFlag = arcAngle > 180 ? 1 : 0;

  const startOuter = polarToCartesian(
    centerX,
    centerY,
    outerRadius,
    startAngle,
  );
  const endOuter = polarToCartesian(centerX, centerY, outerRadius, endAngle);
  const startInner = polarToCartesian(centerX, centerY, innerRadius, endAngle);
  const endInner = polarToCartesian(centerX, centerY, innerRadius, startAngle);

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${startInner.x} ${startInner.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${endInner.x} ${endInner.y}`,
    "Z",
  ].join(" ");
};

const prettify = (value: string) =>
  value
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const getOcclusionLabel = (value: string) =>
  OCCLUSION_LABELS[value] || prettify(value);

const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const formatDateTime = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatMm = (value: number | null) => {
  if (value === null) return "-";
  return `${value.toFixed(2)} mm`;
};

const parseNumberArrayText = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => Number(item))
    .filter((num) => Number.isFinite(num));

const parseBooleanArrayText = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .map((item) => ["1", "true", "yes", "y", "t"].includes(item));

const STATUS_SLOT_NOTE_PREFIX = "__slot:";

const getStatusSlotIndexFromNote = (note?: string | null) => {
  if (!note) return null;
  if (!note.startsWith(STATUS_SLOT_NOTE_PREFIX)) return null;
  const raw = note.slice(STATUS_SLOT_NOTE_PREFIX.length).trim();
  const slot = Number(raw);
  if (slot === 1) return 0;
  if (slot === 2) return 1;
  return null;
};

const makeStatusSlotNote = (slotIndex: number) =>
  `${STATUS_SLOT_NOTE_PREFIX}${slotIndex + 1}`;

const isStatusSlotNote = (note?: string | null) =>
  getStatusSlotIndexFromNote(note) !== null;

const getStatusSlotsFromFindings = (findings: Finding[]) => {
  const slotCodes = ["", ""];
  const usedIndexes = new Set<number>();

  findings.forEach((item, index) => {
    if (item.surface) return;
    const slotIndex = getStatusSlotIndexFromNote(item.note);
    if (slotIndex !== null && !slotCodes[slotIndex]) {
      slotCodes[slotIndex] = String(item.code || "");
      usedIndexes.add(index);
    }
  });

  findings.forEach((item, index) => {
    if (item.surface) return;
    if (usedIndexes.has(index)) return;
    if (!slotCodes[0]) {
      slotCodes[0] = String(item.code || "");
      usedIndexes.add(index);
      return;
    }
    if (!slotCodes[1]) {
      slotCodes[1] = String(item.code || "");
      usedIndexes.add(index);
    }
  });

  return slotCodes;
};

const makeFindingRow = (seed?: Partial<FindingFormRow>): FindingFormRow => ({
  id: crypto.randomUUID(),
  code: seed?.code || "",
  surface: seed?.surface || "",
  note: seed?.note || "",
});

const STATUS_COLOR_GROUPS = [
  {
    label: "Blue",
    className: "bg-blue-100 text-blue-700",
    codes: ["SOUND", "CO"],
  },
  {
    label: "Red",
    className: "bg-red-100 text-red-700",
    codes: ["C", "F", "M", "RCT", "PERIO", "EXO", "SUPRA", "RF"],
  },
  {
    label: "Peach",
    className: "bg-orange-100 text-orange-700",
    codes: ["P", "CD", "PD"],
  },
  {
    label: "Magenta",
    className: "bg-fuchsia-100 text-fuchsia-700",
    codes: ["WSL", "CL", "ECC"],
  },
  {
    label: "Pink",
    className: "bg-pink-100 text-pink-700",
    codes: ["GI1", "GI2", "GI3", "ANUG"],
  },
  {
    label: "Orange",
    className: "bg-amber-100 text-amber-700",
    codes: ["MOB1", "MOB2", "MOB3"],
  },
  {
    label: "Aqua",
    className: "bg-cyan-100 text-cyan-700",
    codes: ["AB", "AT", "AF", "ER"],
  },
  {
    label: "Bluegray",
    className: "bg-slate-200 text-slate-700",
    codes: ["DI", "MDI"],
  },
  {
    label: "Gray",
    className: "bg-gray-200 text-gray-700",
    codes: ["AM"],
  },
  {
    label: "Yellow",
    className: "bg-yellow-100 text-yellow-800",
    codes: ["PFS"],
  },
  {
    label: "Skyblue",
    className: "bg-sky-100 text-sky-700",
    codes: ["GI", "TF"],
  },
  {
    label: "Green",
    className: "bg-emerald-100 text-emerald-700",
    codes: ["JC", "PFM"],
  },
  {
    label: "Yellowgreen",
    className: "bg-lime-100 text-lime-700",
    codes: ["PC"],
  },
  {
    label: "Bluegreen",
    className: "bg-teal-100 text-teal-700",
    codes: ["ZIRC"],
  },
  {
    label: "Silver",
    className: "bg-zinc-200 text-zinc-700",
    codes: ["MC"],
  },
  {
    label: "Teal",
    className: "bg-teal-200 text-teal-800",
    codes: ["RT", "MIC", "MAC", "ANO", "HYP"],
  },
];

const SURFACE_COLOR_CLASSES: Record<string, string> = {
  blue: "fill-blue-200 stroke-blue-700",
  red: "fill-red-200 stroke-red-700",
  peach: "fill-orange-200 stroke-orange-700",
  magenta: "fill-fuchsia-200 stroke-fuchsia-700",
  pink: "fill-pink-200 stroke-pink-700",
  orange: "fill-amber-200 stroke-amber-700",
  aqua: "fill-cyan-200 stroke-cyan-700",
  bluegray: "fill-slate-300 stroke-slate-700",
  gray: "fill-gray-300 stroke-gray-700",
  yellow: "fill-yellow-200 stroke-yellow-700",
  skyblue: "fill-sky-200 stroke-sky-700",
  green: "fill-emerald-200 stroke-emerald-700",
  yellowgreen: "fill-lime-200 stroke-lime-700",
  bluegreen: "fill-teal-200 stroke-teal-700",
  silver: "fill-zinc-300 stroke-zinc-700",
  teal: "fill-teal-300 stroke-teal-800",
};

const SURFACE_BADGE_CLASSES: Record<string, string> = {
  blue: "bg-blue-100 text-blue-700",
  red: "bg-red-100 text-red-700",
  peach: "bg-orange-100 text-orange-700",
  magenta: "bg-fuchsia-100 text-fuchsia-700",
  pink: "bg-pink-100 text-pink-700",
  orange: "bg-amber-100 text-amber-700",
  aqua: "bg-cyan-100 text-cyan-700",
  bluegray: "bg-slate-200 text-slate-700",
  gray: "bg-gray-200 text-gray-700",
  yellow: "bg-yellow-100 text-yellow-800",
  skyblue: "bg-sky-100 text-sky-700",
  green: "bg-emerald-100 text-emerald-700",
  yellowgreen: "bg-lime-100 text-lime-700",
  bluegreen: "bg-teal-100 text-teal-700",
  silver: "bg-zinc-200 text-zinc-700",
  teal: "bg-teal-200 text-teal-800",
};

const LEGACY_SURFACE_CONDITION_TO_CODE: Record<string, string> = {
  healthy: "SOUND",
  caries: "C",
  filling: "CO",
  fracture: "F",
  sealant: "PFS",
  missing: "M",
};

const SURFACE_CONDITION_TO_STATUS_CODE: Record<string, string> = {
  sound_tooth: "SOUND",
  colored_composite_filling: "CO",
  caries_decay: "C",
  fractured_tooth: "F",
  missing_tooth: "M",
  root_canal_treated: "RCT",
  periodontitis: "PERIO",
  tooth_extraction: "EXO",
  supraerrupted_tooth: "SUPRA",
  root_fragment: "RF",
  pontic: "P",
  complete_denture: "CD",
  partial_denture: "PD",
  white_spot_lesion: "WSL",
  cavitated_lesion: "CL",
  early_childhood_caries: "ECC",
  mild_gingivitis: "GI1",
  moderate_gingivitis: "GI2",
  severe_gingivitis: "GI3",
  anug: "ANUG",
  mobility_1: "MOB1",
  mobility_2: "MOB2",
  mobility_3: "MOB3",
  abrasion: "AB",
  attrition: "AT",
  abfraction: "AF",
  erosion: "ER",
  dental_implant: "DI",
  mini_dental_implant: "MDI",
  amalgam_filling: "AM",
  pit_and_fissure_sealants: "PFS",
  glass_ionomer_filling: "GI",
  temporary_filling: "TF",
  jacket_crown: "JC",
  porcelain_fused_to_metal_crown: "PFM",
  plastic_crowns: "PC",
  zirconia_crown: "ZIRC",
  metal_crown: "MC",
  rotated_tooth: "RT",
  microdontia: "MIC",
  macrodontia: "MAC",
  anodontia: "ANO",
  hyperdontia_supernumerary: "HYP",
};

const normalizeStatusCode = (value: string) =>
  value.replace(/[^a-z0-9]/gi, "").toUpperCase();

function normalizeSurfaceColor(value: string): string {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  if (normalized in SURFACE_COLOR_CLASSES) return normalized;
  const normalizedCode = normalizeStatusCode(normalized);
  if (STATUS_CODE_SET.has(normalizedCode)) {
    return getSurfaceColorFromStatusCode(normalizedCode);
  }
  if (normalized in SURFACE_CONDITION_TO_STATUS_CODE) {
    return getSurfaceColorFromStatusCode(
      SURFACE_CONDITION_TO_STATUS_CODE[normalized],
    );
  }
  if (normalized in LEGACY_SURFACE_CONDITION_TO_CODE) {
    return getSurfaceColorFromStatusCode(
      LEGACY_SURFACE_CONDITION_TO_CODE[normalized],
    );
  }
  return "blue";
}

function normalizeSurfaceCondition(value: string): string {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  const normalizedCode = normalizeStatusCode(normalized);
  if (STATUS_CODE_SET.has(normalizedCode)) {
    return normalizedCode.toLowerCase();
  }
  if (SURFACE_CONDITION_OPTIONS.includes(normalized)) return normalized;
  if (normalized in SURFACE_CONDITION_TO_STATUS_CODE) return normalized;
  if (normalized in LEGACY_SURFACE_CONDITION_TO_CODE) {
    return LEGACY_SURFACE_CONDITION_TO_CODE[normalized].toLowerCase();
  }
  return "sound_tooth";
}

const getSurfaceBadgeClasses = (color: string) =>
  SURFACE_BADGE_CLASSES[normalizeSurfaceColor(color)] ||
  "bg-slate-100 text-slate-600";

const getSurfaceConditionFromStatusCode = (code: string) => {
  const normalized = normalizeStatusCode(code);
  for (const [key, value] of Object.entries(SURFACE_CONDITION_TO_STATUS_CODE)) {
    if (value === normalized) return key;
  }
  return "sound_tooth";
};

const getSurfaceColorFromStatusCode = (code: string): string => {
  const normalized = normalizeStatusCode(code);
  for (const group of STATUS_COLOR_GROUPS) {
    if (group.codes.includes(normalized)) {
      return normalizeSurfaceColor(group.label);
    }
  }
  return "blue";
};

const STATUS_CODE_LABELS: Record<string, string> = {
  SOUND: "Sound Tooth",
  CO: "Colored Composite Filling",
  C: "Caries/Decay",
  F: "Fractured Tooth",
  M: "Missing Tooth",
  RCT: "Root Canal Treated",
  PERIO: "Periodontitis",
  EXO: "Tooth Extraction",
  SUPRA: "Supraerrupted Tooth",
  RF: "Root Fragment",
  P: "Pontic",
  CD: "Complete Denture",
  PD: "Partial Denture",
  WSL: "White Spot Lesion",
  CL: "Cavitated Lesion",
  ECC: "Early Childhood Caries",
  GI1: "Mild Gingivitis",
  GI2: "Moderate Gingivitis",
  GI3: "Severe Gingivitis",
  ANUG: "Acute Necrotizing Ulcerative Gingivitis",
  MOB1: "Mobility 1",
  MOB2: "Mobility 2",
  MOB3: "Mobility 3",
  AB: "Abrasion",
  AT: "Attrition",
  AF: "Abfraction",
  ER: "Erosion",
  DI: "Dental Implant",
  MDI: "Mini Dental Implant",
  AM: "Amalgam Filling",
  PFS: "Pit and Fissure Sealants",
  GI: "Glass Ionomer Filling",
  TF: "Temporary Filling",
  JC: "Jacket Crown",
  PFM: "Porcelain Fused-to-Metal Crown",
  PC: "Plastic Crowns",
  ZIRC: "Zirconia Crown",
  MC: "Metal Crown",
  RT: "Rotated Tooth",
  MIC: "Microdontia",
  MAC: "Macrodontia",
  ANO: "Anodontia",
  HYP: "Hyperdontia/Supernumerary",
};

const getStatusLabel = (code: string) => {
  const normalized = normalizeStatusCode(code);
  return STATUS_CODE_LABELS[normalized] || code;
};

const getSurfaceConditionLabel = (value: string) => {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  const mappedCode = SURFACE_CONDITION_TO_STATUS_CODE[normalized];
  if (mappedCode) return getStatusLabel(mappedCode);
  return prettify(normalized || "sound_tooth");
};

const getStatusClasses = (code: string) => {
  if (!code) return "bg-white text-slate-400";
  const normalized = normalizeStatusCode(code);
  for (const group of STATUS_COLOR_GROUPS) {
    if (group.codes.includes(normalized)) {
      return group.className;
    }
  }
  return "bg-white text-slate-500";
};

const STATUS_CODE_SET = new Set(
  STATUS_COLOR_GROUPS.flatMap((group) =>
    group.codes.map((code) => normalizeStatusCode(code)),
  ),
);

const isAllowedFindingCode = (code: string) => {
  if (!code) return false;
  if (CODE_OPTIONS.includes(code)) return true;
  return STATUS_CODE_SET.has(normalizeStatusCode(code));
};

const getStatusDisplayLabel = (code: string) => {
  if (!code) return "";
  const normalized = normalizeStatusCode(code);
  if (normalized === "SOUND") return "✓";
  return code;
};

const getDefaultToothForm = (
  toothCode?: number | null,
  selectedSurface?: string,
) => ({
  toothRecordId: "",
  toothCode: toothCode ?? null,
  isPrimary: typeof toothCode === "number" ? toothCode >= 51 : false,
  notes: "",
  surfaces: SURFACE_OPTIONS.map((surface) => ({
    surface,
    enabled: surface === selectedSurface,
    condition: "",
    fillingMaterial: "",
  })),
  findings: [makeFindingRow(), makeFindingRow()],
});

function ToothSurfaceGrid({
  toothMap,
  surfacesByTooth,
  surfaceColorByTooth,
  statusByTooth,
  stagedStatusByTooth,
  pendingStatusByTooth,
  pendingSurfaceByTooth,
  onAutoSaveStatus,
  onSelectTooth,
  onSaveSurfaceStatus,
}: {
  toothMap: Map<number, Tooth>;
  surfacesByTooth: Map<number, Set<string>>;
  surfaceColorByTooth: Map<number, Map<string, string>>;
  statusByTooth: Map<number, string[]>;
  stagedStatusByTooth: Record<number, string[]>;
  pendingStatusByTooth: Record<number, boolean[]>;
  pendingSurfaceByTooth: Record<number, Record<string, boolean>>;
  onAutoSaveStatus: (
    toothCode: number,
    slotIndex: number,
    code: string,
  ) => void;
  onSelectTooth: (toothCode: number) => void;
  onSaveSurfaceStatus: (
    toothCode: number,
    surface: string,
    code: string,
  ) => void;
}) {
  const [statusPicker, setStatusPicker] = useState<null | {
    toothCode: number;
    slotIndex: number;
    step: "group" | "code";
    groupIndex?: number;
  }>(null);
  const [surfacePicker, setSurfacePicker] = useState<null | {
    toothCode: number;
    surface: string;
    step: "group" | "code";
    groupIndex?: number;
  }>(null);

  const closeStatusPicker = () => setStatusPicker(null);
  const closeSurfacePicker = () => setSurfacePicker(null);

  const openStatusPicker = (toothCode: number, slotIndex: number) => {
    setStatusPicker({ toothCode, slotIndex, step: "group" });
  };
  const openSurfacePicker = (toothCode: number, surface: string) => {
    setSurfacePicker({ toothCode, surface, step: "group" });
  };

  const selectStatusGroup = (groupIndex: number) => {
    if (!statusPicker) return;
    setStatusPicker({
      toothCode: statusPicker.toothCode,
      slotIndex: statusPicker.slotIndex,
      step: "code",
      groupIndex,
    });
  };
  const selectSurfaceGroup = (groupIndex: number) => {
    if (!surfacePicker) return;
    setSurfacePicker({
      toothCode: surfacePicker.toothCode,
      surface: surfacePicker.surface,
      step: "code",
      groupIndex,
    });
  };

  const selectStatusCode = (code: string) => {
    if (!statusPicker) return;
    onAutoSaveStatus(statusPicker.toothCode, statusPicker.slotIndex, code);
    closeStatusPicker();
  };
  const selectSurfaceCode = (code: string) => {
    if (!surfacePicker) return;
    onSaveSurfaceStatus(surfacePicker.toothCode, surfacePicker.surface, code);
    closeSurfacePicker();
  };
  const renderSurfaceWheel = (
    toothCode: number,
    activeSurfaces: Set<string>,
    colorBySurface: Map<string, string>,
  ) => {
    const centerSurface = "occlusal";
    const centerActive = activeSurfaces.has(centerSurface);
    const centerColor = normalizeSurfaceColor(
      colorBySurface.get(centerSurface) || "",
    );
    const pendingBySurface = pendingSurfaceByTooth[toothCode] || {};
    const centerPending = Boolean(pendingBySurface[centerSurface]);

    const ringInnerRadius = 22;
    const ringOuterRadius = 46;
    const spinnerRadius = 40;

    return (
      <svg
        viewBox="0 0 100 100"
        className="h-11 w-11"
        aria-label={`Select surfaces for tooth ${toothCode}`}
      >
        <circle
          cx="50"
          cy="50"
          r="45"
          className="fill-transparent stroke-slate-600"
        />
        {SURFACE_WHEEL_SEGMENTS.map((segment) => {
          const isActive = activeSurfaces.has(segment.surface);
          const isPending = Boolean(pendingBySurface[segment.surface]);
          const color = normalizeSurfaceColor(
            colorBySurface.get(segment.surface) || "",
          );
          const spinnerPoint = polarToCartesian(
            50,
            50,
            spinnerRadius,
            (segment.startAngle + segment.endAngle) / 2,
          );
          const path = describeRingSegment(
            50,
            50,
            ringInnerRadius,
            ringOuterRadius,
            segment.startAngle,
            segment.endAngle,
          );

          return (
            <g key={segment.surface}>
              <path
                d={path}
                className={
                  isPending
                    ? "fill-slate-300 stroke-slate-600 pointer-events-none"
                    : isActive
                      ? SURFACE_COLOR_CLASSES[color]
                      : "fill-transparent stroke-slate-600"
                }
                role="button"
                tabIndex={isPending ? -1 : 0}
                aria-label={`Select ${prettify(segment.surface)} surface for tooth ${toothCode}`}
                aria-disabled={isPending}
                onClick={(event) => {
                  event.stopPropagation();
                  if (isPending) return;
                  openSurfacePicker(toothCode, segment.surface);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.stopPropagation();
                    if (isPending) return;
                    openSurfacePicker(toothCode, segment.surface);
                  }
                }}
              />
              {isPending ? (
                <g transform={`translate(${spinnerPoint.x} ${spinnerPoint.y})`}>
                  <circle r="4.5" className="fill-slate-200" />
                  <circle
                    r="3.2"
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="2"
                    strokeDasharray="10 5"
                    strokeLinecap="round"
                  >
                    <animateTransform
                      attributeName="transform"
                      attributeType="XML"
                      type="rotate"
                      from="0 0 0"
                      to="360 0 0"
                      dur="0.9s"
                      repeatCount="indefinite"
                    />
                  </circle>
                </g>
              ) : null}
            </g>
          );
        })}
        <circle
          cx="50"
          cy="50"
          r="20"
          className={
            centerPending
              ? "fill-slate-300 stroke-slate-600 pointer-events-none"
              : centerActive
                ? SURFACE_COLOR_CLASSES[centerColor]
                : "fill-transparent stroke-slate-600"
          }
          role="button"
          tabIndex={centerPending ? -1 : 0}
          aria-label={`Select ${prettify(centerSurface)} surface for tooth ${toothCode}`}
          aria-disabled={centerPending}
          onClick={(event) => {
            event.stopPropagation();
            if (centerPending) return;
            openSurfacePicker(toothCode, centerSurface);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              event.stopPropagation();
              if (centerPending) return;
              openSurfacePicker(toothCode, centerSurface);
            }
          }}
        />
      </svg>
    );
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
      <div>
        <p className="text-sm font-semibold text-slate-900">
          Oral Chart Surfaces
        </p>
        <p className="text-xs text-slate-600">
          Click a tooth to edit it, or choose a surface to preselect it.
        </p>
      </div>

      <div className="space-y-2">
        {TOOTH_ROWS.map((row, rowIndex) =>
          rowIndex === 1 ? null : (
            <div
              key={`tooth-row-${rowIndex + 1}`}
              className={`grid grid-cols-[repeat(8,minmax(0,1fr))_0.35fr_repeat(8,minmax(0,1fr))] gap-2 ${
                rowIndex === 0 ? "pt-2" : rowIndex === 2 ? "pb-2" : ""
              }`}
            >
              {row.slice(0, 8).map((toothCode) => {
                const tooth = toothMap.get(toothCode);
                const activeSurfaces =
                  surfacesByTooth.get(toothCode) || new Set();
                const colorBySurface =
                  surfaceColorByTooth.get(toothCode) || new Map();
                const savedStatusSlots = statusByTooth.get(toothCode) || [];
                const statusSlots =
                  stagedStatusByTooth[toothCode] ?? savedStatusSlots;
                const isStatusPending =
                  pendingStatusByTooth[toothCode]?.some(Boolean) || false;
                const isTopRow = rowIndex === 0;
                const isBottomRow = rowIndex === 2;
                const isMiddleRow = rowIndex === 1;

                const showTopStack = isTopRow || isBottomRow;

                return (
                  <div
                    key={toothCode}
                    onClick={() => onSelectTooth(toothCode)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectTooth(toothCode);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    className="group relative flex w-full flex-col items-center gap-1 rounded-md border border-slate-200 bg-white py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500 hover:shadow"
                    title={
                      tooth
                        ? `Edit tooth ${toothCode}`
                        : `Add tooth ${toothCode}`
                    }
                  >
                    <span className="text-xs font-semibold text-slate-700">
                      {toothCode}
                    </span>
                    {showTopStack ? (
                      <div className="flex flex-col items-center gap-1">
                        <div
                          className={`relative overflow-hidden rounded border border-slate-400 shadow-sm divide-y divide-slate-300 ${
                            isStatusPending
                              ? "bg-slate-300 opacity-90"
                              : "bg-white"
                          }`}
                        >
                          {[0, 1].map((index) => {
                            const code = statusSlots[index] || "";
                            const isPending =
                              pendingStatusByTooth[toothCode]?.[index] || false;

                            return (
                              <div
                                key={`${toothCode}-status-${index}`}
                                className="relative"
                              >
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    if (isPending) return;
                                    openStatusPicker(toothCode, index);
                                  }}
                                  className={`flex h-4 w-9 items-center justify-center text-[8px] font-semibold leading-none ${
                                    isPending
                                      ? "cursor-not-allowed opacity-60"
                                      : "hover:bg-slate-200"
                                  } ${getStatusClasses(code)}`}
                                  title={
                                    isPending
                                      ? `Saving status for tooth ${toothCode}`
                                      : code
                                        ? `Edit ${code} for tooth ${toothCode}`
                                        : `Add status for tooth ${toothCode}`
                                  }
                                >
                                  {isPending ? (
                                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-500 border-t-transparent" />
                                  ) : (
                                    getStatusDisplayLabel(code)
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    <img
                      src={`/teeth/${toothCode}.svg`}
                      alt={`Tooth ${toothCode}`}
                      className="h-[144px] w-full object-contain"
                      loading="lazy"
                    />

                    {!isMiddleRow &&
                      renderSurfaceWheel(
                        toothCode,
                        activeSurfaces,
                        colorBySurface,
                      )}
                  </div>
                );
              })}

              <div aria-hidden="true" className="w-full" />

              {row.slice(8).map((toothCode) => {
                const tooth = toothMap.get(toothCode);
                const activeSurfaces =
                  surfacesByTooth.get(toothCode) || new Set();
                const colorBySurface =
                  surfaceColorByTooth.get(toothCode) || new Map();
                const savedStatusSlots = statusByTooth.get(toothCode) || [];
                const statusSlots =
                  stagedStatusByTooth[toothCode] ?? savedStatusSlots;
                const isStatusPending =
                  pendingStatusByTooth[toothCode]?.some(Boolean) || false;
                const isTopRow = rowIndex === 0;
                const isBottomRow = rowIndex === 2;
                const isMiddleRow = rowIndex === 1;

                const showTopStack = isTopRow || isBottomRow;

                return (
                  <div
                    key={toothCode}
                    onClick={() => onSelectTooth(toothCode)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectTooth(toothCode);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    className="group relative flex w-full flex-col items-center gap-1 rounded-md border border-slate-200 bg-white py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500 hover:shadow"
                    title={
                      tooth
                        ? `Edit tooth ${toothCode}`
                        : `Add tooth ${toothCode}`
                    }
                  >
                    <span className="text-xs font-semibold text-slate-700">
                      {toothCode}
                    </span>
                    {showTopStack ? (
                      <div className="flex flex-col items-center gap-1">
                        <div
                          className={`relative overflow-hidden rounded border border-slate-400 shadow-sm divide-y divide-slate-300 ${
                            isStatusPending
                              ? "bg-slate-300 opacity-90"
                              : "bg-white"
                          }`}
                        >
                          {[0, 1].map((index) => {
                            const code = statusSlots[index] || "";
                            const isPending =
                              pendingStatusByTooth[toothCode]?.[index] || false;

                            return (
                              <div
                                key={`${toothCode}-status-${index}`}
                                className="relative"
                              >
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    if (isPending) return;
                                    openStatusPicker(toothCode, index);
                                  }}
                                  className={`flex h-4 w-9 items-center justify-center text-[8px] font-semibold leading-none ${
                                    isPending
                                      ? "cursor-not-allowed opacity-60"
                                      : "hover:bg-slate-200"
                                  } ${getStatusClasses(code)}`}
                                  title={
                                    isPending
                                      ? `Saving status for tooth ${toothCode}`
                                      : code
                                        ? `Edit ${code} for tooth ${toothCode}`
                                        : `Add status for tooth ${toothCode}`
                                  }
                                >
                                  {isPending ? (
                                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-500 border-t-transparent" />
                                  ) : (
                                    getStatusDisplayLabel(code)
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    <img
                      src={`/teeth/${toothCode}.svg`}
                      alt={`Tooth ${toothCode}`}
                      className="h-[144px] w-full object-contain"
                      loading="lazy"
                    />

                    {!isMiddleRow &&
                      renderSurfaceWheel(
                        toothCode,
                        activeSurfaces,
                        colorBySurface,
                      )}
                  </div>
                );
              })}
            </div>
          ),
        )}
      </div>

      {statusPicker ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={closeStatusPicker}
        >
          <div
            className="w-full max-w-xs rounded-lg bg-white p-4 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-800">
                {statusPicker.step === "group"
                  ? "Choose status group"
                  : STATUS_COLOR_GROUPS[statusPicker.groupIndex || 0].label}
              </p>
              <button
                type="button"
                onClick={closeStatusPicker}
                className="text-xs text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            {statusPicker.step === "group" ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {STATUS_COLOR_GROUPS.map((group, groupIndex) => (
                  <button
                    key={group.label}
                    type="button"
                    onClick={() => selectStatusGroup(groupIndex)}
                    className={`rounded px-2 py-2 text-xs font-semibold ${group.className}`}
                  >
                    {group.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  {STATUS_COLOR_GROUPS[statusPicker.groupIndex || 0].codes.map(
                    (item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => selectStatusCode(item)}
                        className={`rounded px-2 py-2 text-xs font-semibold ${
                          STATUS_COLOR_GROUPS[statusPicker.groupIndex || 0]
                            .className
                        }`}
                      >
                        {getStatusLabel(item)} ({item})
                      </button>
                    ),
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setStatusPicker((prev) =>
                      prev ? { ...prev, step: "group" } : prev,
                    )
                  }
                  className="text-xs text-slate-500 hover:text-slate-700"
                >
                  Back to groups
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
      {surfacePicker ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={closeSurfacePicker}
        >
          <div
            className="w-full max-w-xs rounded-lg bg-white p-4 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {surfacePicker.step === "group"
                    ? "Choose surface status color"
                    : STATUS_COLOR_GROUPS[surfacePicker.groupIndex || 0].label}
                </p>
                <p className="text-xs text-slate-500">
                  {prettify(surfacePicker.surface)} surface
                </p>
              </div>
              <button
                type="button"
                onClick={closeSurfacePicker}
                className="text-xs text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            {surfacePicker.step === "group" ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {STATUS_COLOR_GROUPS.map((group, groupIndex) => (
                  <button
                    key={group.label}
                    type="button"
                    onClick={() => selectSurfaceGroup(groupIndex)}
                    className={`rounded px-2 py-2 text-xs font-semibold ${group.className}`}
                  >
                    {group.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  {STATUS_COLOR_GROUPS[surfacePicker.groupIndex || 0].codes.map(
                    (item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => selectSurfaceCode(item)}
                        className={`rounded px-2 py-2 text-xs font-semibold ${
                          STATUS_COLOR_GROUPS[surfacePicker.groupIndex || 0]
                            .className
                        }`}
                      >
                        {getStatusLabel(item)} ({item})
                      </button>
                    ),
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSurfacePicker((prev) =>
                      prev ? { ...prev, step: "group" } : prev,
                    )
                  }
                  className="text-xs text-slate-500 hover:text-slate-700"
                >
                  Back to colors
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function OralChartTab({
  patientId,
  oralChart,
  oralTeeth,
  oralSurfaceConditions,
  oralProcedures,
  oralFindings,
}: OralChartTabProps) {
  const [chartState, setChartState] = useState<OralChart | null>(oralChart);
  const [teethState, setTeethState] = useState<Tooth[]>(oralTeeth);
  const [surfaceState, setSurfaceState] = useState<Surface[]>(
    oralSurfaceConditions,
  );
  const [findingsState, setFindingsState] = useState<Finding[]>(oralFindings);
  const [stagedStatusByTooth, setStagedStatusByTooth] = useState<
    Record<number, string[]>
  >({});
  const [pendingStatusByTooth, setPendingStatusByTooth] = useState<
    Record<number, boolean[]>
  >({});
  const [pendingSurfaceByTooth, setPendingSurfaceByTooth] = useState<
    Record<number, Record<string, boolean>>
  >({});

  const [isChartModalOpen, setIsChartModalOpen] = useState(false);
  const [isToothModalOpen, setIsToothModalOpen] = useState(false);
  const [isSavingChart, setIsSavingChart] = useState(false);
  const [isSavingTooth, setIsSavingTooth] = useState(false);
  const [historyRows, setHistoryRows] = useState<HistoryRow[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize] = useState(10);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [perioRows, setPerioRows] = useState<PerioRecord[]>([]);
  const [isLoadingPerio, setIsLoadingPerio] = useState(false);
  const [perioError, setPerioError] = useState<string | null>(null);
  const [isPerioModalOpen, setIsPerioModalOpen] = useState(false);
  const [isSavingPerio, setIsSavingPerio] = useState(false);
  const [perioForm, setPerioForm] = useState({
    toothRecordId: "",
    pocketDepthMmText: "",
    bleedingPointsText: "",
    recessionMmText: "",
    furcationGrade: "",
  });
  const [perioFieldErrors, setPerioFieldErrors] = useState({
    toothRecordId: false,
    pocketDepthMmText: false,
    bleedingPointsText: false,
    recessionMmText: false,
  });

  const [chartForm, setChartForm] = useState({
    examDate: oralChart?.examDate || "",
    periodontalStatus: oralChart?.periodontalStatus || "",
    occlusionClassification: oralChart?.occlusionClassification || "",
    overjetMm: oralChart?.overjetMm?.toString() || "",
    overbiteMm: oralChart?.overbiteMm?.toString() || "",
    midlineDeviationMm: oralChart?.midlineDeviationMm?.toString() || "",
    hasCrossbite: Boolean(oralChart?.hasCrossbite),
    applianceOrthodontic: Boolean(oralChart?.applianceOrthodontic),
    applianceStayplate: Boolean(oralChart?.applianceStayplate),
    applianceOther: oralChart?.applianceOther || "",
    tmdClenching: Boolean(oralChart?.tmdClenching),
    tmdClicking: Boolean(oralChart?.tmdClicking),
    tmdTrismus: Boolean(oralChart?.tmdTrismus),
    tmdMuscleSpasm: Boolean(oralChart?.tmdMuscleSpasm),
    intraoralNotes: oralChart?.intraoralNotes || "",
    notes: oralChart?.notes || "",
  });

  const [toothForm, setToothForm] = useState(getDefaultToothForm());

  useEffect(() => {
    setChartState(oralChart);
    setTeethState(oralTeeth);
    setSurfaceState(oralSurfaceConditions);
    setFindingsState(oralFindings);
    setStagedStatusByTooth({});
    setPendingStatusByTooth({});
    setPendingSurfaceByTooth({});

    setChartForm({
      examDate: oralChart?.examDate || "",
      periodontalStatus: oralChart?.periodontalStatus || "",
      occlusionClassification: oralChart?.occlusionClassification || "",
      overjetMm: oralChart?.overjetMm?.toString() || "",
      overbiteMm: oralChart?.overbiteMm?.toString() || "",
      midlineDeviationMm: oralChart?.midlineDeviationMm?.toString() || "",
      hasCrossbite: Boolean(oralChart?.hasCrossbite),
      applianceOrthodontic: Boolean(oralChart?.applianceOrthodontic),
      applianceStayplate: Boolean(oralChart?.applianceStayplate),
      applianceOther: oralChart?.applianceOther || "",
      tmdClenching: Boolean(oralChart?.tmdClenching),
      tmdClicking: Boolean(oralChart?.tmdClicking),
      tmdTrismus: Boolean(oralChart?.tmdTrismus),
      tmdMuscleSpasm: Boolean(oralChart?.tmdMuscleSpasm),
      intraoralNotes: oralChart?.intraoralNotes || "",
      notes: oralChart?.notes || "",
    });
  }, [oralChart, oralTeeth, oralSurfaceConditions, oralFindings]);

  const toothMap = useMemo(() => {
    const map = new Map<number, Tooth>();
    for (const tooth of teethState) {
      if (typeof tooth.toothCode === "number") {
        map.set(tooth.toothCode, tooth);
      }
    }
    return map;
  }, [teethState]);

  const surfacesByTooth = useMemo(() => {
    const map = new Map<number, Set<string>>();
    const toothCodeByRecordId = new Map<string, number>();

    for (const tooth of teethState) {
      if (tooth.toothRecordId && typeof tooth.toothCode === "number") {
        toothCodeByRecordId.set(tooth.toothRecordId, tooth.toothCode);
      }
    }

    for (const surface of surfaceState) {
      const toothCode = toothCodeByRecordId.get(surface.toothRecordId);
      if (typeof toothCode !== "number") continue;

      const next = map.get(toothCode) || new Set<string>();
      if (surface.surface) {
        next.add(surface.surface);
      }
      map.set(toothCode, next);
    }

    return map;
  }, [teethState, surfaceState]);

  const surfaceColorByTooth = useMemo(() => {
    const map = new Map<number, Map<string, string>>();
    const toothCodeByRecordId = new Map(
      teethState.map((item) => [item.toothRecordId, item.toothCode]),
    );

    for (const item of surfaceState) {
      const toothCode = toothCodeByRecordId.get(item.toothRecordId);
      if (!toothCode || !item.surface) continue;
      const bySurface = map.get(toothCode) || new Map<string, string>();
      bySurface.set(item.surface, normalizeSurfaceColor(item.condition));
      map.set(toothCode, bySurface);
    }

    for (const item of findingsState) {
      if (typeof item.toothCode !== "number") continue;
      if (!item.surface) continue;
      const bySurface = map.get(item.toothCode) || new Map<string, string>();
      bySurface.set(item.surface, getSurfaceColorFromStatusCode(item.code));
      map.set(item.toothCode, bySurface);
    }

    return map;
  }, [teethState, surfaceState, findingsState]);

  const statusByTooth = useMemo(() => {
    const map = new Map<number, string[]>();
    const fallback = new Map<number, string[]>();

    for (const item of findingsState) {
      if (typeof item.toothCode !== "number") continue;
      if (item.surface) continue;
      const code = String(item.code || "").trim();
      if (!code) continue;

      const slotIndex = getStatusSlotIndexFromNote(item.note);
      if (slotIndex !== null) {
        const slots = map.get(item.toothCode) || ["", ""];
        slots[slotIndex] = code;
        map.set(item.toothCode, slots);
      } else {
        const next = fallback.get(item.toothCode) || [];
        next.push(code);
        fallback.set(item.toothCode, next);
      }
    }

    for (const [toothCode, codes] of fallback.entries()) {
      if (map.has(toothCode)) continue;
      map.set(toothCode, [codes[0] || "", codes[1] || ""]);
    }

    return map;
  }, [findingsState]);

  const procedureLabelsByRecordId = useMemo(() => {
    const map = new Map<string, string[]>();

    if (oralProcedures.length > 0) {
      for (const item of oralProcedures) {
        if (!item.toothRecordId) continue;
        const treatmentName = String(item.treatmentName || "").trim();
        if (!treatmentName) continue;

        const next = map.get(item.toothRecordId) || [];
        const surface = item.surface ? `${prettify(item.surface)}: ` : "";
        const material =
          item.fillingMaterial && item.fillingMaterial !== "none"
            ? ` (${prettify(item.fillingMaterial)})`
            : "";
        const quantity =
          typeof item.fillingQuantity === "number" && item.fillingQuantity > 0
            ? ` x${item.fillingQuantity}`
            : "";
        const performedLabel = item.performedAt
          ? ` · ${formatDate(item.performedAt)}`
          : "";
        next.push(
          `${surface}${prettify(treatmentName)}${material}${quantity}${performedLabel}`,
        );
        map.set(item.toothRecordId, next);
      }
    } else {
      for (const item of surfaceState) {
        if (!item.toothRecordId) continue;
        const condition = String(item.condition || "")
          .trim()
          .toLowerCase();
        if (!condition || normalizeSurfaceColor(condition) === "blue") continue;

        const next = map.get(item.toothRecordId) || [];
        const material =
          item.fillingMaterial && item.fillingMaterial !== "none"
            ? ` (${prettify(item.fillingMaterial)})`
            : "";
        next.push(
          `${prettify(item.surface)}: ${prettify(condition)}${material}`,
        );
        map.set(item.toothRecordId, next);
      }
    }

    for (const [key, list] of map.entries()) {
      map.set(key, Array.from(new Set(list)));
    }

    return map;
  }, [oralProcedures, surfaceState]);

  const findingsByTooth = useMemo(() => {
    const map = new Map<number, string[]>();

    for (const item of findingsState) {
      if (typeof item.toothCode !== "number") continue;
      const next = map.get(item.toothCode) || [];
      const surface = item.surface ? `${prettify(item.surface)}: ` : "";
      const note =
        item.note && !isStatusSlotNote(item.note) ? ` (${item.note})` : "";
      next.push(`${surface}${item.code}${note}`);
      map.set(item.toothCode, next);
    }

    return map;
  }, [findingsState]);

  const sortedTeeth = useMemo(
    () =>
      [...teethState].sort((a, b) => (a.toothCode || 0) - (b.toothCode || 0)),
    [teethState],
  );

  const [toothRecordsPage, setToothRecordsPage] = useState(1);
  const toothRecordsPageSize = 10;
  const toothRecordsTotalPages = Math.max(
    1,
    Math.ceil(sortedTeeth.length / toothRecordsPageSize),
  );
  const safeToothRecordsPage = Math.min(
    toothRecordsPage,
    toothRecordsTotalPages,
  );
  const toothRecordsStartIndex =
    (safeToothRecordsPage - 1) * toothRecordsPageSize;
  const toothRecordsEndIndex = toothRecordsStartIndex + toothRecordsPageSize;
  const paginatedTeeth = sortedTeeth.slice(
    toothRecordsStartIndex,
    toothRecordsEndIndex,
  );

  const historyTotalPages = Math.max(
    1,
    Math.ceil(historyTotal / Math.max(1, historyPageSize)),
  );
  const historyStartIndex = historyTotal
    ? (historyPage - 1) * historyPageSize + 1
    : 0;
  const historyEndIndex = Math.min(historyTotal, historyPage * historyPageSize);

  useEffect(() => {
    setToothRecordsPage((prev) => Math.min(prev, toothRecordsTotalPages));
  }, [toothRecordsTotalPages]);

  const openToothModal = (
    selectedToothCode?: number,
    selectedSurface?: string,
  ) => {
    if (!selectedToothCode) {
      setToothForm(getDefaultToothForm(undefined, selectedSurface));
      setIsToothModalOpen(true);
      return;
    }

    const existing = toothMap.get(selectedToothCode);
    if (!existing) {
      setToothForm(getDefaultToothForm(selectedToothCode, selectedSurface));
      setIsToothModalOpen(true);
      return;
    }

    const rowSurfaces = surfaceState
      .filter((item) => item.toothRecordId === existing.toothRecordId)
      .map((item) => ({
        surface: item.surface,
        enabled: true,
        condition: normalizeSurfaceCondition(item.condition),
        fillingMaterial: item.fillingMaterial || "none",
      }));

    const mergedSurfaces: SurfaceFormRow[] = SURFACE_OPTIONS.map((surface) => {
      const found = rowSurfaces.find((row) => row.surface === surface);
      if (found) return found;

      return {
        surface,
        enabled: surface === selectedSurface,
        condition: "",
        fillingMaterial: "",
      };
    });

    const existingFindings = findingsState.filter(
      (item) => item.toothCode === existing.toothCode,
    );
    const existingSurfaceFindings = existingFindings
      .filter((item) => item.surface)
      .map((item) =>
        makeFindingRow({
          code: item.code,
          surface: item.surface,
          note: item.note,
        }),
      );
    const existingToothFindings = existingFindings.filter(
      (item) => !item.surface,
    );
    const stagedStatuses = stagedStatusByTooth[selectedToothCode] || [];
    const hasStagedStatus = stagedStatuses.some((code) =>
      Boolean(String(code || "").trim()),
    );
    const slotCodes = hasStagedStatus
      ? [stagedStatuses[0] || "", stagedStatuses[1] || ""]
      : ["", ""];
    const usedFindingIndexes = new Set<number>();

    if (!hasStagedStatus) {
      existingToothFindings.forEach((item, index) => {
        const slotIndex = getStatusSlotIndexFromNote(item.note);
        if (slotIndex !== null && !slotCodes[slotIndex]) {
          slotCodes[slotIndex] = String(item.code || "");
          usedFindingIndexes.add(index);
        }
      });

      existingToothFindings.forEach((item, index) => {
        if (usedFindingIndexes.has(index)) return;
        if (!slotCodes[0]) {
          slotCodes[0] = String(item.code || "");
          usedFindingIndexes.add(index);
          return;
        }
        if (!slotCodes[1]) {
          slotCodes[1] = String(item.code || "");
          usedFindingIndexes.add(index);
        }
      });
    }

    const slotRows = [0, 1].map((index) =>
      makeFindingRow({
        code: slotCodes[index],
        surface: "",
        note: "",
      }),
    );
    const extraToothFindings = existingToothFindings
      .filter((_, index) => !usedFindingIndexes.has(index))
      .map((item) =>
        makeFindingRow({
          code: item.code,
          surface: "",
          note: isStatusSlotNote(item.note) ? "" : item.note,
        }),
      );
    const findingRows = [
      ...slotRows,
      ...existingSurfaceFindings,
      ...extraToothFindings,
    ];

    setToothForm({
      toothRecordId: existing.toothRecordId,
      toothCode: existing.toothCode,
      isPrimary: existing.isPrimary,
      notes: existing.notes || "",
      surfaces: mergedSurfaces,
      findings: findingRows.length > 0 ? findingRows : [makeFindingRow()],
    });

    setIsToothModalOpen(true);
  };

  const getStatusSlotsForTooth = useCallback(
    (selectedToothCode: number) => {
      const stagedStatuses = stagedStatusByTooth[selectedToothCode] || [];
      const hasStagedStatus = stagedStatuses.some((code) =>
        Boolean(String(code || "").trim()),
      );

      if (hasStagedStatus) {
        return [stagedStatuses[0] || "", stagedStatuses[1] || ""];
      }

      const existingToothFindings = findingsState.filter(
        (item) => item.toothCode === selectedToothCode && !item.surface,
      );
      const slotCodes = ["", ""];
      const usedFindingIndexes = new Set<number>();

      existingToothFindings.forEach((item, index) => {
        const slotIndex = getStatusSlotIndexFromNote(item.note);
        if (slotIndex !== null && !slotCodes[slotIndex]) {
          slotCodes[slotIndex] = String(item.code || "");
          usedFindingIndexes.add(index);
        }
      });

      existingToothFindings.forEach((item, index) => {
        if (usedFindingIndexes.has(index)) return;
        if (!slotCodes[0]) {
          slotCodes[0] = String(item.code || "");
          usedFindingIndexes.add(index);
          return;
        }
        if (!slotCodes[1]) {
          slotCodes[1] = String(item.code || "");
          usedFindingIndexes.add(index);
        }
      });

      return slotCodes;
    },
    [findingsState, stagedStatusByTooth],
  );

  const surfaceFindingsBySurface = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of toothForm.findings) {
      if (!item.surface || !item.code) continue;
      const next = map.get(item.surface) || [];
      next.push(item.code);
      map.set(item.surface, next);
    }
    return map;
  }, [toothForm.findings]);

  const extraToothFindings = useMemo(
    () => toothForm.findings.filter((row, index) => !row.surface && index >= 2),
    [toothForm.findings],
  );

  const statusSlotValues = useMemo(() => {
    return [
      toothForm.findings[0]?.code || "",
      toothForm.findings[1]?.code || "",
    ];
  }, [toothForm.findings]);

  const updateStatusSlot = (slotIndex: number, nextCode: string) => {
    setToothForm((prev) => {
      const nextFindings = [...prev.findings];
      while (nextFindings.length < 2) {
        nextFindings.push(makeFindingRow({ surface: "" }));
      }
      nextFindings[slotIndex] = {
        ...nextFindings[slotIndex],
        code: nextCode,
        surface: "",
      };

      return { ...prev, findings: nextFindings };
    });
  };

  const loadPerioRecords = useCallback(async () => {
    if (!patientId) {
      setPerioRows([]);
      return;
    }

    setIsLoadingPerio(true);
    setPerioError(null);

    try {
      const response = await fetch(
        `/api/perio-records?patientId=${encodeURIComponent(patientId)}`,
      );
      const result = (await response.json()) as {
        success?: boolean;
        data?: PerioRecord[];
        error?: string;
      };

      if (!response.ok || !result.success) {
        setPerioError(result.error || "Failed to load perio records.");
        setPerioRows([]);
        return;
      }

      setPerioRows(result.data || []);
    } catch {
      setPerioError("Network error while loading perio records.");
      setPerioRows([]);
    } finally {
      setIsLoadingPerio(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadPerioRecords();
  }, [loadPerioRecords]);

  const openPerioModal = () => {
    setPerioForm({
      toothRecordId: "",
      pocketDepthMmText: "",
      bleedingPointsText: "",
      recessionMmText: "",
      furcationGrade: "",
    });
    setPerioFieldErrors({
      toothRecordId: false,
      pocketDepthMmText: false,
      bleedingPointsText: false,
      recessionMmText: false,
    });
    setIsPerioModalOpen(true);
  };

  const handlePerioFormChange = (
    field: keyof typeof perioForm,
    value: string,
  ) => {
    setPerioForm((prev) => ({ ...prev, [field]: value }));

    if (
      (field === "toothRecordId" ||
        field === "pocketDepthMmText" ||
        field === "bleedingPointsText" ||
        field === "recessionMmText") &&
      perioFieldErrors[field]
    ) {
      setPerioFieldErrors((prev) => ({ ...prev, [field]: false }));
    }
  };

  const savePerioRecord = async () => {
    const nextFieldErrors = {
      toothRecordId: !perioForm.toothRecordId.trim(),
      pocketDepthMmText: !perioForm.pocketDepthMmText.trim(),
      bleedingPointsText: !perioForm.bleedingPointsText.trim(),
      recessionMmText: !perioForm.recessionMmText.trim(),
    };

    if (
      nextFieldErrors.toothRecordId ||
      nextFieldErrors.pocketDepthMmText ||
      nextFieldErrors.bleedingPointsText ||
      nextFieldErrors.recessionMmText
    ) {
      setPerioFieldErrors(nextFieldErrors);
      toast.error(
        "Tooth record, pocket depth, bleeding points, and recession are required.",
      );
      return;
    }

    setPerioFieldErrors({
      toothRecordId: false,
      pocketDepthMmText: false,
      bleedingPointsText: false,
      recessionMmText: false,
    });

    setIsSavingPerio(true);

    try {
      const response = await fetch("/api/perio-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toothRecordId: perioForm.toothRecordId,
          pocketDepthMm: parseNumberArrayText(perioForm.pocketDepthMmText),
          bleedingPoints: parseBooleanArrayText(perioForm.bleedingPointsText),
          recessionMm: parseNumberArrayText(perioForm.recessionMmText),
          furcationGrade: perioForm.furcationGrade.trim()
            ? Number(perioForm.furcationGrade)
            : null,
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
      };

      if (!response.ok || !result.success) {
        toast.error(result.error || "Failed to save perio record.");
        setIsSavingPerio(false);
        return;
      }

      toast.success("Perio record saved.");
      setIsPerioModalOpen(false);
      await loadPerioRecords();
    } catch {
      toast.error("Network error while saving perio record.");
    } finally {
      setIsSavingPerio(false);
    }
  };

  const isMissingHistoryTableError = (error: unknown) => {
    if (!error || typeof error !== "object") return false;

    const dbError = error as { code?: string; message?: string };
    if (dbError.code === "42P01") return true;

    const message = (dbError.message || "").toLowerCase();
    return (
      message.includes('relation "oral_chart_history" does not exist') ||
      message.includes("relation 'oral_chart_history' does not exist")
    );
  };

  const countChangedFields = (previousData: unknown, nextData: unknown) => {
    const prev =
      previousData && typeof previousData === "object"
        ? (previousData as Record<string, unknown>)
        : {};
    const next =
      nextData && typeof nextData === "object"
        ? (nextData as Record<string, unknown>)
        : {};

    const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
    let changed = 0;

    for (const key of keys) {
      if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) {
        changed += 1;
      }
    }

    return changed;
  };

  const summarizeHistoryRow = (row: HistoryRow) => {
    if (row.entity_type === "chart") {
      const changed = countChangedFields(row.previous_data, row.next_data);
      if (changed === 0) return "Chart saved (no field difference detected).";
      return `Chart details updated (${changed} field${
        changed > 1 ? "s" : ""
      } changed).`;
    }

    const previous =
      row.previous_data && typeof row.previous_data === "object"
        ? (row.previous_data as Record<string, unknown>)
        : {};
    const next =
      row.next_data && typeof row.next_data === "object"
        ? (row.next_data as Record<string, unknown>)
        : {};

    const toothChanged = countChangedFields(previous.tooth, next.tooth);
    const previousSurfaces = Array.isArray(previous.surfaces)
      ? previous.surfaces.length
      : 0;
    const nextSurfaces = Array.isArray(next.surfaces)
      ? next.surfaces.length
      : 0;
    const previousFindings = Array.isArray(previous.findings)
      ? previous.findings.length
      : 0;
    const nextFindings = Array.isArray(next.findings)
      ? next.findings.length
      : 0;

    return `Tooth ${row.tooth_code || "-"} updated (${toothChanged} core field${
      toothChanged > 1 ? "s" : ""
    }, surfaces ${previousSurfaces} -> ${nextSurfaces}, findings ${previousFindings} -> ${nextFindings}).`;
  };

  const isChartFormChanged = useMemo(() => {
    if (!chartState) return false;

    return (
      chartForm.examDate !== chartState.examDate ||
      chartForm.periodontalStatus !== chartState.periodontalStatus ||
      chartForm.occlusionClassification !==
        chartState.occlusionClassification ||
      chartForm.overjetMm !== (chartState.overjetMm?.toString() || "") ||
      chartForm.overbiteMm !== (chartState.overbiteMm?.toString() || "") ||
      chartForm.midlineDeviationMm !==
        (chartState.midlineDeviationMm?.toString() || "") ||
      chartForm.hasCrossbite !== chartState.hasCrossbite ||
      chartForm.applianceOrthodontic !== chartState.applianceOrthodontic ||
      chartForm.applianceStayplate !== chartState.applianceStayplate ||
      chartForm.applianceOther !== chartState.applianceOther ||
      chartForm.tmdClenching !== chartState.tmdClenching ||
      chartForm.tmdClicking !== chartState.tmdClicking ||
      chartForm.tmdTrismus !== chartState.tmdTrismus ||
      chartForm.tmdMuscleSpasm !== chartState.tmdMuscleSpasm ||
      chartForm.intraoralNotes !== chartState.intraoralNotes ||
      chartForm.notes !== chartState.notes
    );
  }, [chartForm, chartState]);

  const isToothFormChanged = useMemo(() => {
    if (!toothForm.toothCode) return false;

    const existingTooth = toothMap.get(toothForm.toothCode);
    if (!existingTooth) return true;

    const rowSurfaces = surfaceState
      .filter((item) => item.toothRecordId === existingTooth.toothRecordId)
      .map(
        (item) => `${item.surface}:${item.condition}:${item.fillingMaterial}`,
      )
      .sort();
    const formSurfaces = toothForm.surfaces
      .filter((row) => row.enabled)
      .map((row) => `${row.surface}:${row.condition}:${row.fillingMaterial}`)
      .sort();

    const rowFindings = findingsState
      .filter((item) => item.toothCode === toothForm.toothCode)
      .map((item) => `${item.surface}:${item.code}:${item.note}`)
      .sort();
    const formFindings = toothForm.findings
      .filter((row) => row.code)
      .map((row) => `${row.surface}:${row.code}:${row.note}`)
      .sort();

    return (
      toothForm.isPrimary !== existingTooth.isPrimary ||
      toothForm.notes !== existingTooth.notes ||
      JSON.stringify(rowSurfaces) !== JSON.stringify(formSurfaces) ||
      JSON.stringify(rowFindings) !== JSON.stringify(formFindings)
    );
  }, [toothForm, toothMap, surfaceState, findingsState]);

  const isToothCodeValid = useMemo(() => {
    const toothCode = Number(toothForm.toothCode);
    return Number.isInteger(toothCode) && toothCode >= 1 && toothCode <= 48;
  }, [toothForm.toothCode]);

  const loadHistory = async (
    chartId: string,
    page: number,
    pageSize: number,
  ) => {
    setIsLoadingHistory(true);
    setHistoryError(null);

    const response = await fetch(
      `/api/oral-chart-history?chartId=${encodeURIComponent(
        chartId,
      )}&page=${encodeURIComponent(String(page))}&pageSize=${encodeURIComponent(
        String(pageSize),
      )}`,
      {
        method: "GET",
      },
    );

    const result = (await response.json().catch(() => ({}))) as {
      data?: HistoryRow[];
      total?: number;
      error?: string;
    };

    if (!response.ok) {
      setHistoryRows([]);
      setHistoryTotal(0);
      setHistoryError(result.error || "Failed to load history.");
      setIsLoadingHistory(false);
      return;
    }

    setHistoryRows(result.data ?? []);
    setHistoryTotal(
      typeof result.total === "number" && Number.isFinite(result.total)
        ? result.total
        : 0,
    );
    setIsLoadingHistory(false);
  };

  useEffect(() => {
    if (!chartState?.chartId) {
      setHistoryRows([]);
      setHistoryError(null);
      setHistoryTotal(0);
      return;
    }

    setHistoryPage(1);
  }, [chartState?.chartId]);

  useEffect(() => {
    if (!chartState?.chartId) {
      return;
    }

    void loadHistory(chartState.chartId, historyPage, historyPageSize);
  }, [chartState?.chartId, historyPage, historyPageSize]);

  const appendHistoryEvent = async ({
    chartId,
    entityType,
    changeType,
    toothCode,
    previousData,
    nextData,
  }: HistoryEventInput) => {
    try {
      const response = await fetch("/api/oral-chart-history", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chartId,
          patientId,
          entityType,
          changeType,
          toothCode: toothCode ?? null,
          previousData,
          nextData,
        }),
      });

      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        return {
          ok: false as const,
          reason: "history-insert-failed",
          errorMessage: result.error || "Unknown history insert error",
        };
      }

      return { ok: true as const, reason: "logged", errorMessage: null };
    } catch {
      return {
        ok: false as const,
        reason: "history-insert-failed",
        errorMessage: "Unknown history insert error",
      };
    }
  };

  const saveChartDetails = async () => {
    setIsSavingChart(true);

    try {
      const response = await fetch("/api/oral-chart", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId,
          chartId: chartState?.chartId || null,
          examDate: chartForm.examDate,
          periodontalStatus: chartForm.periodontalStatus,
          occlusionClassification: chartForm.occlusionClassification,
          overjetMm: chartForm.overjetMm,
          overbiteMm: chartForm.overbiteMm,
          midlineDeviationMm: chartForm.midlineDeviationMm,
          hasCrossbite: chartForm.hasCrossbite,
          applianceOrthodontic: chartForm.applianceOrthodontic,
          applianceStayplate: chartForm.applianceStayplate,
          applianceOther: chartForm.applianceOther,
          tmdClenching: chartForm.tmdClenching,
          tmdClicking: chartForm.tmdClicking,
          tmdTrismus: chartForm.tmdTrismus,
          tmdMuscleSpasm: chartForm.tmdMuscleSpasm,
          intraoralNotes: chartForm.intraoralNotes,
          notes: chartForm.notes,
        }),
      });

      const result = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        data?: OralChart;
        error?: string;
      };

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.error || "Failed to save chart.");
      }

      const nextChart = result.data;
      setChartState(nextChart);

      const historyResult = await appendHistoryEvent({
        chartId: nextChart.chartId,
        entityType: "chart",
        changeType: "update",
        previousData: chartState,
        nextData: nextChart,
      });

      if (historyResult.ok) {
        void loadHistory(nextChart.chartId, historyPage, historyPageSize);
      }

      setIsChartModalOpen(false);
      const successMessage = historyResult.ok
        ? "Oral chart details saved."
        : `Oral chart details saved. History log failed: ${historyResult.errorMessage || "Unknown error"}`;
      toast.success(successMessage);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save chart.",
      );
    } finally {
      setIsSavingChart(false);
    }
  };

  const applySavedToothData = (payload: {
    chartId: string;
    tooth: Tooth;
    surfaces: Surface[];
    findings: Finding[];
  }) => {
    const savedTooth = payload.tooth;

    setTeethState((prev) => {
      const withoutCurrent = prev.filter(
        (item) => item.toothCode !== savedTooth.toothCode,
      );
      return [...withoutCurrent, savedTooth].sort(
        (a, b) => (a.toothCode || 0) - (b.toothCode || 0),
      );
    });

    setSurfaceState((prev) => {
      const withoutCurrent = prev.filter(
        (item) => item.toothRecordId !== savedTooth.toothRecordId,
      );

      return [...withoutCurrent, ...payload.surfaces];
    });

    setFindingsState((prev) => {
      const withoutCurrent = prev.filter(
        (item) => item.toothCode !== savedTooth.toothCode,
      );
      return [...withoutCurrent, ...payload.findings];
    });
  };

  const showUndoToast = (message: string, onUndo: () => void) => {
    toast(
      (t) => (
        <div className="flex items-center gap-3 rounded-md bg-slate-900 px-3 py-2 text-white shadow">
          <span className="text-sm">{message}</span>
          <button
            type="button"
            onClick={() => {
              toast.dismiss(t.id);
              onUndo();
            }}
            className="rounded bg-white/10 px-2 py-1 text-xs font-semibold text-white hover:bg-white/20"
          >
            Undo
          </button>
        </div>
      ),
      { duration: 6000 },
    );
  };

  const getToothSnapshot = useCallback(
    (toothCode: number) => {
      const tooth = teethState.find((item) => item.toothCode === toothCode);
      if (!tooth) return null;

      return {
        tooth,
        surfaces: surfaceState.filter(
          (item) => item.toothRecordId === tooth.toothRecordId,
        ),
        findings: findingsState.filter((item) => item.toothCode === toothCode),
      };
    },
    [teethState, surfaceState, findingsState],
  );

  const saveToothSnapshot = async (payload: {
    toothCode: number;
    isPrimary: boolean;
    notes: string;
    surfaces: Array<{
      surface: string;
      condition: string;
      fillingMaterial: string;
    }>;
    findings: Finding[];
    loadingMessage: string;
    successMessage: string;
    rollbackSnapshot?: {
      tooth: Tooth;
      surfaces: Surface[];
      findings: Finding[];
    };
  }) => {
    const loadingToastId = toast.loading(payload.loadingMessage);

    try {
      const response = await fetch("/api/oral-chart-tooth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId,
          chartId: chartState?.chartId || null,
          toothCode: payload.toothCode,
          isPrimary: payload.isPrimary,
          notes: payload.notes,
          surfaces: payload.surfaces,
          findings: payload.findings,
        }),
      });

      const result = (await response
        .json()
        .catch(() => ({}))) as SaveToothApiResponse;

      if (!response.ok || !result.data) {
        throw new Error(result.error || "Failed to save tooth.");
      }

      applySavedToothData({
        chartId: result.data.chartId,
        tooth: result.data.tooth,
        surfaces: result.data.surfaces,
        findings: result.data.findings,
      });

      toast.dismiss(loadingToastId);
      toast.success(payload.successMessage);
    } catch (error) {
      toast.dismiss(loadingToastId);
      toast.error(
        error instanceof Error ? error.message : "Failed to save tooth.",
      );
      if (payload.rollbackSnapshot) {
        applySavedToothData({
          chartId: chartState?.chartId || "",
          tooth: payload.rollbackSnapshot.tooth,
          surfaces: payload.rollbackSnapshot.surfaces,
          findings: payload.rollbackSnapshot.findings,
        });
      }
    }
  };

  const saveStatusSelection = async (
    toothCode: number,
    nextStatusSlots: string[],
    options?: {
      skipUndoToast?: boolean;
      successMessage?: string;
      pendingSlotIndex?: number;
    },
  ) => {
    const loadingToastId = toast.loading(
      `Updating status for tooth ${toothCode}...`,
    );
    const pendingSlotIndex =
      typeof options?.pendingSlotIndex === "number"
        ? options.pendingSlotIndex
        : null;
    if (pendingSlotIndex !== null) {
      setPendingStatusByTooth((prev) => {
        const current = prev[toothCode] || [];
        const nextSlots = [current[0] || false, current[1] || false];
        nextSlots[pendingSlotIndex] = true;
        return {
          ...prev,
          [toothCode]: nextSlots,
        };
      });
    }
    const existingTooth = toothMap.get(toothCode) || null;
    const toothRecordId = existingTooth?.toothRecordId || "";
    const previousStatusSlots = statusByTooth.get(toothCode) || [];
    const previousSlots = [
      previousStatusSlots[0] || "",
      previousStatusSlots[1] || "",
    ];
    const newSlotIndex = nextStatusSlots.findIndex(
      (code, index) => code && !previousSlots[index],
    );
    const shouldOfferUndo = !options?.skipUndoToast;

    const currentSurfaces = toothRecordId
      ? surfaceState
          .filter((item) => item.toothRecordId === toothRecordId)
          .map((item) => ({
            surface: item.surface,
            condition: normalizeSurfaceCondition(item.condition),
            fillingMaterial: item.fillingMaterial,
          }))
      : [];

    const currentFindings = findingsState.filter(
      (item) => item.toothCode === toothCode,
    );
    const nonStatusFindings = currentFindings.filter((item) => {
      if (item.surface) return true;
      return !STATUS_CODE_SET.has(normalizeStatusCode(item.code));
    });

    const statusFindings = nextStatusSlots
      .map((code, index) =>
        code
          ? {
              code,
              surface: "",
              note: makeStatusSlotNote(index),
            }
          : null,
      )
      .filter((row): row is { code: string; surface: string; note: string } =>
        Boolean(row),
      );

    try {
      const response = await fetch("/api/oral-chart-tooth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId,
          chartId: chartState?.chartId || null,
          toothCode,
          isPrimary:
            typeof existingTooth?.isPrimary === "boolean"
              ? existingTooth.isPrimary
              : toothCode >= 51,
          notes: existingTooth?.notes || "",
          surfaces: currentSurfaces,
          findings: [...nonStatusFindings, ...statusFindings],
        }),
      });

      const result = (await response
        .json()
        .catch(() => ({}))) as SaveToothApiResponse;

      if (!response.ok || !result.data) {
        throw new Error(result.error || "Failed to auto-save status.");
      }

      applySavedToothData({
        chartId: result.data.chartId,
        tooth: result.data.tooth,
        surfaces: result.data.surfaces,
        findings: result.data.findings,
      });

      setStagedStatusByTooth((prev) => ({
        ...prev,
        [toothCode]: nextStatusSlots,
      }));

      toast.dismiss(loadingToastId);
      toast.success(
        options?.successMessage || `Tooth ${toothCode} status updated.`,
      );

      if (shouldOfferUndo) {
        showUndoToast(`Status updated for tooth ${toothCode}.`, () => {
          void saveStatusSelection(toothCode, previousSlots, {
            skipUndoToast: true,
            successMessage: "Status change undone.",
            pendingSlotIndex: newSlotIndex >= 0 ? newSlotIndex : undefined,
          });
        });
      }
    } catch (error) {
      toast.dismiss(loadingToastId);
      toast.error(
        error instanceof Error ? error.message : "Failed to auto-save status.",
      );
    } finally {
      if (pendingSlotIndex !== null) {
        setPendingStatusByTooth((prev) => {
          const current = prev[toothCode] || [];
          const nextSlots = [current[0] || false, current[1] || false];
          nextSlots[pendingSlotIndex] = false;
          return {
            ...prev,
            [toothCode]: nextSlots,
          };
        });
      }
    }
  };

  const saveSurfaceSelection = async (
    toothCode: number,
    surface: string,
    code: string,
  ) => {
    const loadingToastId = toast.loading(
      `Updating ${prettify(surface)} surface for tooth ${toothCode}...`,
    );
    setPendingSurfaceByTooth((prev) => ({
      ...prev,
      [toothCode]: {
        ...(prev[toothCode] || {}),
        [surface]: true,
      },
    }));
    const existingTooth = toothMap.get(toothCode) || null;
    const toothRecordId = existingTooth?.toothRecordId || "";

    const currentSurfaces = toothRecordId
      ? surfaceState
          .filter((item) => item.toothRecordId === toothRecordId)
          .map((item) => ({
            surface: item.surface,
            condition: normalizeSurfaceCondition(item.condition),
            fillingMaterial: item.fillingMaterial || "none",
          }))
      : [];

    const surfaceIndex = currentSurfaces.findIndex(
      (item) => item.surface === surface,
    );
    const nextSurfaces = [...currentSurfaces];
    if (surfaceIndex >= 0) {
      nextSurfaces[surfaceIndex] = {
        ...nextSurfaces[surfaceIndex],
        condition: normalizeSurfaceCondition(
          getSurfaceConditionFromStatusCode(code),
        ),
      };
    } else {
      nextSurfaces.push({
        surface,
        condition: normalizeSurfaceCondition(
          getSurfaceConditionFromStatusCode(code),
        ),
        fillingMaterial: "none",
      });
    }

    const currentFindings = findingsState.filter(
      (item) => item.toothCode === toothCode,
    );
    const filteredFindings = currentFindings.filter((item) => {
      if (item.surface !== surface) return true;
      return !STATUS_CODE_SET.has(normalizeStatusCode(item.code));
    });

    const normalizedCode = normalizeStatusCode(code);
    const hasSameCode = filteredFindings.some(
      (item) =>
        item.surface === surface &&
        normalizeStatusCode(item.code) === normalizedCode,
    );
    const nextFindings = hasSameCode
      ? filteredFindings
      : [...filteredFindings, { code, surface, note: "" } as Finding];
    const shouldOfferUndo = true;
    const previousSurfacesSnapshot = currentSurfaces;
    const previousFindingsSnapshot = currentFindings;

    try {
      const response = await fetch("/api/oral-chart-tooth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId,
          chartId: chartState?.chartId || null,
          toothCode,
          isPrimary:
            typeof existingTooth?.isPrimary === "boolean"
              ? existingTooth.isPrimary
              : toothCode >= 51,
          notes: existingTooth?.notes || "",
          surfaces: nextSurfaces,
          findings: nextFindings,
        }),
      });

      const result = (await response
        .json()
        .catch(() => ({}))) as SaveToothApiResponse;

      if (!response.ok || !result.data) {
        throw new Error(result.error || "Failed to save surface condition.");
      }

      applySavedToothData({
        chartId: result.data.chartId,
        tooth: result.data.tooth,
        surfaces: result.data.surfaces,
        findings: result.data.findings,
      });

      toast.dismiss(loadingToastId);
      toast.success(
        `${prettify(surface)} surface updated for tooth ${toothCode}.`,
      );

      if (shouldOfferUndo) {
        showUndoToast(
          `${prettify(surface)} surface updated for tooth ${toothCode}.`,
          () => {
            void saveToothSnapshot({
              toothCode,
              isPrimary:
                typeof existingTooth?.isPrimary === "boolean"
                  ? existingTooth.isPrimary
                  : toothCode >= 51,
              notes: existingTooth?.notes || "",
              surfaces: previousSurfacesSnapshot,
              findings: previousFindingsSnapshot,
              loadingMessage: `Reverting surface for tooth ${toothCode}...`,
              successMessage: "Surface change undone.",
            });
          },
        );
      }
    } catch (error) {
      toast.dismiss(loadingToastId);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save surface condition.",
      );
    } finally {
      setPendingSurfaceByTooth((prev) => ({
        ...prev,
        [toothCode]: {
          ...(prev[toothCode] || {}),
          [surface]: false,
        },
      }));
    }
  };

  const saveTooth = async () => {
    const toothCode = Number(toothForm.toothCode);
    if (!isToothCodeValid) {
      toast.error("Tooth code must be between 1 and 48.");
      return;
    }

    const invalidSurface = toothForm.surfaces.find(
      (row) => row.enabled && !row.condition,
    );
    if (invalidSurface) {
      toast.error(
        `Choose a condition for ${prettify(invalidSurface.surface)}.`,
      );
      return;
    }

    const invalidFinding = toothForm.findings.find(
      (row) => row.code && !isAllowedFindingCode(row.code),
    );
    if (invalidFinding) {
      toast.error("One or more legend codes are invalid.");
      return;
    }

    setIsSavingTooth(true);

    try {
      const enabledSurfaces = toothForm.surfaces
        .filter((row) => row.enabled)
        .map((row) => ({
          ...row,
          condition: normalizeSurfaceCondition(row.condition),
          fillingMaterial: row.fillingMaterial || "none",
        }));
      const findingsWithSlots = toothForm.findings.map((row, index) => {
        if (!row.surface && index < 2) {
          return {
            ...row,
            note: makeStatusSlotNote(index),
          };
        }
        return row;
      });
      const validFindings = findingsWithSlots.filter((row) => row.code);

      const previousTooth =
        teethState.find((item) => item.toothCode === toothCode) || null;
      const previousData = {
        tooth: previousTooth,
        surfaces: previousTooth
          ? surfaceState.filter(
              (item) => item.toothRecordId === previousTooth.toothRecordId,
            )
          : [],
        findings: findingsState.filter((item) => item.toothCode === toothCode),
      };
      const response = await fetch("/api/oral-chart-tooth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId,
          chartId: chartState?.chartId || null,
          toothCode,
          isPrimary: toothForm.isPrimary,
          notes: toothForm.notes,
          surfaces: enabledSurfaces,
          findings: validFindings,
        }),
      });

      const result = (await response
        .json()
        .catch(() => ({}))) as SaveToothApiResponse;
      if (!response.ok || !result.data) {
        throw new Error(result.error || "Failed to save tooth.");
      }

      const chartId = result.data.chartId;

      applySavedToothData({
        chartId,
        tooth: result.data.tooth,
        surfaces: result.data.surfaces,
        findings: result.data.findings,
      });

      setStagedStatusByTooth((prev) => ({
        ...prev,
        [toothCode]: [
          toothForm.findings[0]?.code || "",
          toothForm.findings[1]?.code || "",
        ],
      }));

      const nextData = {
        tooth: result.data.tooth,
        surfaces: result.data.surfaces,
        findings: result.data.findings,
      };

      const historyResult = await appendHistoryEvent({
        chartId,
        entityType: "tooth",
        changeType: "upsert",
        toothCode,
        previousData,
        nextData,
      });

      if (historyResult.ok) {
        void loadHistory(chartId, historyPage, historyPageSize);
      }

      setIsToothModalOpen(false);
      const successMessage = historyResult.ok
        ? `Tooth ${toothCode} saved.`
        : `Tooth ${toothCode} saved. History log failed: ${historyResult.errorMessage || "Unknown error"}.`;
      toast.success(successMessage);

      if (previousTooth) {
        showUndoToast(`Tooth ${toothCode} saved.`, () => {
          const rollbackSnapshot = getToothSnapshot(toothCode);
          applySavedToothData({
            chartId: chartState?.chartId || "",
            tooth: previousTooth,
            surfaces: previousData.surfaces,
            findings: previousData.findings,
          });
          setStagedStatusByTooth((prev) => ({
            ...prev,
            [toothCode]: getStatusSlotsFromFindings(previousData.findings),
          }));
          void saveToothSnapshot({
            toothCode,
            isPrimary: previousTooth.isPrimary,
            notes: previousTooth.notes || "",
            surfaces: previousData.surfaces.map((item) => ({
              surface: item.surface,
              condition: normalizeSurfaceCondition(item.condition),
              fillingMaterial: item.fillingMaterial || "none",
            })),
            findings: previousData.findings,
            loadingMessage: `Reverting tooth ${toothCode}...`,
            successMessage: "Tooth changes undone.",
            rollbackSnapshot: rollbackSnapshot || undefined,
          });
        });
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save tooth.",
      );
    } finally {
      setIsSavingTooth(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Oral Chart</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsChartModalOpen(true)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Edit Chart Details
          </button>
          <button
            type="button"
            onClick={() => openToothModal()}
            className="inline-flex items-center rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Add Tooth Record
          </button>
        </div>
      </div>

      <ToothSurfaceGrid
        toothMap={toothMap}
        surfacesByTooth={surfacesByTooth}
        surfaceColorByTooth={surfaceColorByTooth}
        statusByTooth={statusByTooth}
        stagedStatusByTooth={stagedStatusByTooth}
        pendingStatusByTooth={pendingStatusByTooth}
        pendingSurfaceByTooth={pendingSurfaceByTooth}
        onAutoSaveStatus={(toothCode, slotIndex, code) => {
          const current =
            stagedStatusByTooth[toothCode] ||
            statusByTooth.get(toothCode) ||
            [];
          const nextSlots = [current[0] || "", current[1] || ""];
          nextSlots[slotIndex] = code;
          void saveStatusSelection(toothCode, nextSlots, {
            pendingSlotIndex: slotIndex,
          });
        }}
        onSelectTooth={openToothModal}
        onSaveSurfaceStatus={(toothCode, surface, code) =>
          void saveSurfaceSelection(toothCode, surface, code)
        }
      />

      {chartState ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Chart Ref
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.displayId || chartState.chartId || "-"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Exam Date
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {formatDate(chartState.examDate)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Numbering
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {prettify(chartState.numberingSystem || "fdi")}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Periodontal
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.periodontalStatus
                ? prettify(chartState.periodontalStatus)
                : "-"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Occlusion
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.occlusionClassification
                ? getOcclusionLabel(chartState.occlusionClassification)
                : "-"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Overjet
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {formatMm(chartState.overjetMm)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Overbite
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {formatMm(chartState.overbiteMm)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Midline Deviation
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {formatMm(chartState.midlineDeviationMm)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Crossbite
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.hasCrossbite ? "Yes" : "No"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Appliance: Orthodontic
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.applianceOrthodontic ? "Yes" : "No"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Appliance: Stayplate
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.applianceStayplate ? "Yes" : "No"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Appliance Other
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.applianceOther ? chartState.applianceOther : "-"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              TMD: Clenching
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.tmdClenching ? "Yes" : "No"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              TMD: Clicking
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.tmdClicking ? "Yes" : "No"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              TMD: Trismus
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.tmdTrismus ? "Yes" : "No"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              TMD: Muscle Spasm
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.tmdMuscleSpasm ? "Yes" : "No"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Intraoral Notes
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.intraoralNotes ? chartState.intraoralNotes : "-"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              General Notes
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {chartState.notes ? chartState.notes : "-"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              Updated At
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {formatDateTime(chartState.updatedAt)}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-700">
          No oral chart row yet. Save chart details or add a tooth record to
          create one.
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
          Tooth Records
        </p>
        {sortedTeeth.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No tooth records yet.</p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
              {paginatedTeeth.map((tooth) => {
                const statusSlots =
                  typeof tooth.toothCode === "number"
                    ? statusByTooth.get(tooth.toothCode) || []
                    : [];
                const statusLabel = statusSlots.length
                  ? statusSlots.map((code) => getStatusLabel(code)).join(", ")
                  : "-";

                return (
                  <button
                    key={tooth.toothRecordId || String(tooth.toothCode)}
                    type="button"
                    onClick={() => openToothModal(tooth.toothCode || undefined)}
                    className="text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 p-3"
                  >
                    <p className="font-semibold text-slate-900">
                      {tooth.toothCode || "-"}
                    </p>
                    <p className="text-sm text-slate-700 mt-1">
                      Status: {statusLabel}
                    </p>
                    {procedureLabelsByRecordId.get(tooth.toothRecordId)
                      ?.length ? (
                      <p className="text-xs text-slate-700 mt-1 truncate">
                        Procedures:{" "}
                        {procedureLabelsByRecordId
                          .get(tooth.toothRecordId)
                          ?.join(", ")}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 mt-1">
                        Procedures: None
                      </p>
                    )}
                    {tooth.toothCode &&
                    findingsByTooth.get(tooth.toothCode)?.length ? (
                      <p className="text-xs text-slate-600 mt-1 truncate">
                        {findingsByTooth.get(tooth.toothCode)?.join(" | ")}
                      </p>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3">
              <div className="text-xs text-slate-600">
                Showing {toothRecordsStartIndex + 1}-
                {Math.min(toothRecordsEndIndex, sortedTeeth.length)} of{" "}
                {sortedTeeth.length}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setToothRecordsPage(1)}
                  disabled={safeToothRecordsPage === 1}
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  First
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setToothRecordsPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={safeToothRecordsPage === 1}
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-slate-600">
                    Page {safeToothRecordsPage} of {toothRecordsTotalPages}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setToothRecordsPage((prev) =>
                      Math.min(toothRecordsTotalPages, prev + 1),
                    )
                  }
                  disabled={safeToothRecordsPage === toothRecordsTotalPages}
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
                <button
                  type="button"
                  onClick={() => setToothRecordsPage(toothRecordsTotalPages)}
                  disabled={safeToothRecordsPage === toothRecordsTotalPages}
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Last
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
            Perio Records
          </p>
          <button
            type="button"
            onClick={openPerioModal}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Add Perio Record
          </button>
        </div>

        {isLoadingPerio ? (
          <p className="mt-2 text-sm text-slate-600">
            Loading perio records...
          </p>
        ) : perioError ? (
          <p className="mt-2 text-sm text-amber-700">{perioError}</p>
        ) : perioRows.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No perio records yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    ID
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Tooth
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Pocket Depth (mm)
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Bleeding Points
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Recession (mm)
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Furcation
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Recorded
                  </th>
                </tr>
              </thead>
              <tbody>
                {perioRows.map((row) => (
                  <tr
                    key={String(
                      row.perio_id || row.display_id || Math.random(),
                    )}
                    className="border-b border-slate-100"
                  >
                    <td className="px-3 py-2 text-sm text-slate-800">
                      {row.display_id || row.perio_id || "-"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-800">
                      {typeof row.tooth_records?.tooth_code === "number"
                        ? row.tooth_records.tooth_code
                        : "-"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-700">
                      {Array.isArray(row.pocket_depth_mm)
                        ? row.pocket_depth_mm.join(", ")
                        : "-"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-700">
                      {Array.isArray(row.bleeding_points)
                        ? row.bleeding_points
                            .map((value) => (value ? "1" : "0"))
                            .join(", ")
                        : "-"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-700">
                      {Array.isArray(row.recession_mm)
                        ? row.recession_mm.join(", ")
                        : "-"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-700">
                      {row.furcation_grade ?? "-"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-700">
                      {formatDateTime(row.recorded_at || "")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
            Change History
          </p>
        </div>

        {isLoadingHistory ? (
          <p className="mt-2 text-sm text-slate-600">Loading history...</p>
        ) : historyError ? (
          <p className="mt-2 text-sm text-amber-700">{historyError}</p>
        ) : historyRows.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No history entries yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {historyRows.map((row) => (
              <div
                key={String(
                  row.history_id || `${row.changed_at}-${row.tooth_code}`,
                )}
                className="rounded-md border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex rounded-full border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {row.entity_type === "chart" ? "Chart" : "Tooth"}
                  </span>
                  {typeof row.tooth_code === "number" && (
                    <span className="text-xs text-slate-700">
                      Tooth {row.tooth_code}
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    {formatDateTime(row.changed_at || "")}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-700">
                  {summarizeHistoryRow(row)}
                </p>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3">
              <div className="text-xs text-slate-600">
                Showing {historyStartIndex}-{historyEndIndex} of {historyTotal}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setHistoryPage(1)}
                  disabled={isLoadingHistory || historyPage === 1}
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  First
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setHistoryPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={isLoadingHistory || historyPage === 1}
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-slate-600">
                    Page {historyPage} of {historyTotalPages}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setHistoryPage((prev) =>
                      Math.min(historyTotalPages, prev + 1),
                    )
                  }
                  disabled={
                    isLoadingHistory || historyPage === historyTotalPages
                  }
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryPage(historyTotalPages)}
                  disabled={
                    isLoadingHistory || historyPage === historyTotalPages
                  }
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Last
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {isChartModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setIsChartModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-xl bg-white shadow-xl border border-slate-200"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Edit Oral Chart Details
              </h3>
              <button
                type="button"
                onClick={() => setIsChartModalOpen(false)}
                className="text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-sm text-slate-700">
                  Exam Date
                  <input
                    type="date"
                    value={chartForm.examDate}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        examDate: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                  />
                </label>
                <label className="text-sm text-slate-700">
                  Periodontal Status
                  <select
                    value={chartForm.periodontalStatus}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        periodontalStatus: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                  >
                    {PERIO_OPTIONS.map((option) => (
                      <option key={option || "none"} value={option}>
                        {option ? prettify(option) : "-"}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm text-slate-700">
                  Occlusion Class
                  <select
                    value={chartForm.occlusionClassification}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        occlusionClassification: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                  >
                    {OCCLUSION_OPTIONS.map((option) => (
                      <option key={option || "none"} value={option}>
                        {option ? getOcclusionLabel(option) : "-"}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm text-slate-700">
                  Overjet (mm)
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={chartForm.overjetMm}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        overjetMm: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                  />
                </label>
                <label className="text-sm text-slate-700">
                  Overbite (mm)
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={chartForm.overbiteMm}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        overbiteMm: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                  />
                </label>
                <label className="text-sm text-slate-700">
                  Midline Deviation (mm)
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={chartForm.midlineDeviationMm}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        midlineDeviationMm: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chartForm.hasCrossbite}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        hasCrossbite: e.target.checked,
                      }))
                    }
                  />
                  Crossbite
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chartForm.applianceOrthodontic}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        applianceOrthodontic: e.target.checked,
                      }))
                    }
                  />
                  Appliance: Orthodontic
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chartForm.applianceStayplate}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        applianceStayplate: e.target.checked,
                      }))
                    }
                  />
                  Appliance: Stayplate
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chartForm.tmdClenching}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        tmdClenching: e.target.checked,
                      }))
                    }
                  />
                  TMD: Clenching
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chartForm.tmdClicking}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        tmdClicking: e.target.checked,
                      }))
                    }
                  />
                  TMD: Clicking
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chartForm.tmdTrismus}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        tmdTrismus: e.target.checked,
                      }))
                    }
                  />
                  TMD: Trismus
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chartForm.tmdMuscleSpasm}
                    onChange={(e) =>
                      setChartForm((prev) => ({
                        ...prev,
                        tmdMuscleSpasm: e.target.checked,
                      }))
                    }
                  />
                  TMD: Muscle Spasm
                </label>
              </div>

              <label className="text-sm text-slate-700 block">
                Appliance Other
                <input
                  value={chartForm.applianceOther}
                  onChange={(e) =>
                    setChartForm((prev) => ({
                      ...prev,
                      applianceOther: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                />
              </label>

              <label className="text-sm text-slate-700 block">
                Intraoral Notes
                <textarea
                  value={chartForm.intraoralNotes}
                  onChange={(e) =>
                    setChartForm((prev) => ({
                      ...prev,
                      intraoralNotes: e.target.value,
                    }))
                  }
                  rows={3}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="text-sm text-slate-700 block">
                General Notes
                <textarea
                  value={chartForm.notes}
                  onChange={(e) =>
                    setChartForm((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  rows={3}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setIsChartModalOpen(false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700"
                disabled={isSavingChart}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveChartDetails}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                disabled={isSavingChart || !isChartFormChanged}
              >
                {isSavingChart ? "Saving..." : "Save Chart"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isToothModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setIsToothModalOpen(false)}
        >
          <div
            className="w-full max-w-4xl rounded-xl bg-white shadow-xl border border-slate-200"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {toothForm.toothCode
                  ? `Edit Tooth ${toothForm.toothCode}`
                  : "Add Tooth"}
              </h3>
              <button
                type="button"
                onClick={() => setIsToothModalOpen(false)}
                className="text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="rounded-lg border border-slate-200  p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Tooth Details
                </p>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="text-sm text-slate-700">
                    Tooth Code *
                    <select
                      value={toothForm.toothCode ?? ""}
                      onChange={(e) =>
                        setToothForm((prev) => {
                          const nextToothCode = e.target.value
                            ? Number(e.target.value)
                            : null;
                          const existingTooth =
                            typeof nextToothCode === "number"
                              ? toothMap.get(nextToothCode)
                              : undefined;
                          const rowSurfaces = existingTooth
                            ? surfaceState
                                .filter(
                                  (item) =>
                                    item.toothRecordId ===
                                    existingTooth.toothRecordId,
                                )
                                .map((item) => ({
                                  surface: item.surface,
                                  enabled: true,
                                  condition: normalizeSurfaceCondition(
                                    item.condition,
                                  ),
                                  fillingMaterial:
                                    item.fillingMaterial || "none",
                                }))
                            : [];
                          const nextSurfaces: SurfaceFormRow[] =
                            SURFACE_OPTIONS.map((surface) => {
                              const found = rowSurfaces.find(
                                (row) => row.surface === surface,
                              );
                              if (found) return found;

                              return {
                                surface,
                                enabled: false,
                                condition: "",
                                fillingMaterial: "",
                              };
                            });
                          const nextFindings = [...prev.findings];

                          while (nextFindings.length < 2) {
                            nextFindings.push(makeFindingRow({ surface: "" }));
                          }

                          if (typeof nextToothCode === "number") {
                            const [slot1, slot2] =
                              getStatusSlotsForTooth(nextToothCode);
                            nextFindings[0] = {
                              ...nextFindings[0],
                              code: slot1,
                              surface: "",
                            };
                            nextFindings[1] = {
                              ...nextFindings[1],
                              code: slot2,
                              surface: "",
                            };
                          } else {
                            nextFindings[0] = {
                              ...nextFindings[0],
                              code: "",
                              surface: "",
                            };
                            nextFindings[1] = {
                              ...nextFindings[1],
                              code: "",
                              surface: "",
                            };
                          }

                          return {
                            ...prev,
                            toothCode: nextToothCode,
                            toothRecordId: existingTooth?.toothRecordId || "",
                            isPrimary:
                              typeof nextToothCode === "number"
                                ? nextToothCode >= 51
                                : prev.isPrimary,
                            notes: existingTooth?.notes || "",
                            surfaces: nextSurfaces,
                            findings: nextFindings,
                          };
                        })
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">-</option>
                      {TOOTH_CODE_OPTIONS.map((code) => (
                        <option key={`tooth-code-${code}`} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm text-slate-700">
                    Status 1
                    <select
                      value={statusSlotValues[0]}
                      onChange={(e) => updateStatusSlot(0, e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">-</option>
                      {STATUS_COLOR_GROUPS.flatMap((group) => group.codes).map(
                        (code) => (
                          <option key={`status-1-${code}`} value={code}>
                            {getStatusLabel(code)} ({code})
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className="text-sm text-slate-700">
                    Status 2
                    <select
                      value={statusSlotValues[1]}
                      onChange={(e) => updateStatusSlot(1, e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">-</option>
                      {STATUS_COLOR_GROUPS.flatMap((group) => group.codes).map(
                        (code) => (
                          <option key={`status-2-${code}`} value={code}>
                            {getStatusLabel(code)} ({code})
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={toothForm.isPrimary}
                      onChange={(e) =>
                        setToothForm((prev) => ({
                          ...prev,
                          isPrimary: e.target.checked,
                        }))
                      }
                    />
                    Primary Tooth
                  </label>
                  <label className="text-sm text-slate-700 sm:col-span-3">
                    Tooth Notes
                    <textarea
                      value={toothForm.notes}
                      onChange={(e) =>
                        setToothForm((prev) => ({
                          ...prev,
                          notes: e.target.value,
                        }))
                      }
                      rows={3}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Recorded Procedures
                  </p>
                  {toothForm.toothRecordId &&
                  procedureLabelsByRecordId.get(toothForm.toothRecordId)
                    ?.length ? (
                    <p className="mt-1 text-sm text-slate-800">
                      {procedureLabelsByRecordId
                        .get(toothForm.toothRecordId)
                        ?.join(", ")}
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-slate-500">
                      No procedures recorded yet.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Surface Conditions
                </p>
                <div className="mt-2 space-y-2">
                  {toothForm.surfaces.map((row, index) => (
                    <div
                      key={row.surface}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2 rounded border border-slate-200 p-2"
                    >
                      <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={row.enabled}
                          onChange={(e) =>
                            setToothForm((prev) => {
                              const next = [...prev.surfaces];
                              next[index] = {
                                ...row,
                                enabled: e.target.checked,
                              };
                              return { ...prev, surfaces: next };
                            })
                          }
                        />
                        {prettify(row.surface)}
                      </label>

                      <select
                        value={row.condition}
                        onChange={(e) =>
                          setToothForm((prev) => {
                            const next = [...prev.surfaces];
                            const nextCondition = normalizeSurfaceCondition(
                              e.target.value,
                            );
                            next[index] = {
                              ...row,
                              condition: nextCondition,
                              fillingMaterial:
                                nextCondition === "colored_composite_filling"
                                  ? row.fillingMaterial
                                  : "",
                            };
                            return { ...prev, surfaces: next };
                          })
                        }
                        className="rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                        disabled={!row.enabled}
                      >
                        <option value="">Condition</option>
                        {SURFACE_CONDITION_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {getSurfaceConditionLabel(option)}
                          </option>
                        ))}
                      </select>

                      {row.condition === "colored_composite_filling" ? (
                        <select
                          value={row.fillingMaterial}
                          onChange={(e) =>
                            setToothForm((prev) => {
                              const next = [...prev.surfaces];
                              next[index] = {
                                ...row,
                                fillingMaterial: e.target.value,
                              };
                              return { ...prev, surfaces: next };
                            })
                          }
                          className="rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                          disabled={!row.enabled}
                        >
                          <option value="">Filling Material</option>
                          {FILLING_MATERIAL_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {prettify(option)}
                            </option>
                          ))}
                        </select>
                      ) : null}
                      {surfaceFindingsBySurface.get(row.surface)?.length ? (
                        <div className="sm:col-span-4 text-xs text-slate-600">
                          Surface status:{" "}
                          {surfaceFindingsBySurface
                            .get(row.surface)
                            ?.map(
                              (code) =>
                                `${getStatusLabel(code)} (${normalizeStatusCode(
                                  code,
                                )})`,
                            )
                            .join(", ")}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-900">
                    Paper Legend Findings
                  </p>
                  <button
                    type="button"
                    className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700"
                    onClick={() =>
                      setToothForm((prev) => ({
                        ...prev,
                        findings: [...prev.findings, makeFindingRow()],
                      }))
                    }
                  >
                    Add Finding Row
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Use this for tooth-level legend codes not tied to a surface.
                  These appear in the chart status slots.
                </p>

                <div className="mt-2 space-y-2">
                  {extraToothFindings.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded border border-slate-200 p-2"
                    >
                      <select
                        value={row.code}
                        onChange={(e) =>
                          setToothForm((prev) => {
                            const next = prev.findings.map((item) =>
                              item.id === row.id
                                ? { ...row, code: e.target.value }
                                : item,
                            );
                            return { ...prev, findings: next };
                          })
                        }
                        className="rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                      >
                        <option value="">-</option>
                        {STATUS_COLOR_GROUPS.flatMap(
                          (group) => group.codes,
                        ).map((code) => (
                          <option key={code} value={code}>
                            {getStatusLabel(code)} ({code})
                          </option>
                        ))}
                      </select>

                      <input
                        value={row.note}
                        onChange={(e) =>
                          setToothForm((prev) => {
                            const next = prev.findings.map((item) =>
                              item.id === row.id
                                ? { ...row, note: e.target.value }
                                : item,
                            );
                            return { ...prev, findings: next };
                          })
                        }
                        placeholder="Note"
                        className="rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:opacity-100"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setToothForm((prev) => ({
                            ...prev,
                            findings:
                              prev.findings.length > 1
                                ? prev.findings.filter(
                                    (item) => item.id !== row.id,
                                  )
                                : prev.findings,
                          }))
                        }
                        className="rounded border border-red-200 px-2 py-1 text-xs text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setIsToothModalOpen(false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700"
                disabled={isSavingTooth}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveTooth}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                disabled={
                  isSavingTooth || !isToothFormChanged || !isToothCodeValid
                }
              >
                {isSavingTooth ? "Saving..." : "Save Tooth"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isPerioModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Add Perio Record
              </h3>
              <button
                type="button"
                onClick={() => setIsPerioModalOpen(false)}
                className="text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-sm text-slate-700">
                  Tooth Record *
                  <select
                    value={perioForm.toothRecordId}
                    onChange={(e) =>
                      handlePerioFormChange("toothRecordId", e.target.value)
                    }
                    className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${
                      perioFieldErrors.toothRecordId
                        ? "border-red-400"
                        : "border-slate-300"
                    }`}
                  >
                    <option value="">Select tooth</option>
                    {sortedTeeth
                      .filter((item) => item.toothRecordId)
                      .map((item) => (
                        <option
                          key={item.toothRecordId}
                          value={item.toothRecordId}
                        >
                          Tooth {item.toothCode || "-"}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="text-sm text-slate-700 sm:col-span-2">
                  Pocket Depth (mm) comma-separated (e.g. 3,2,4)
                  <input
                    placeholder="e.g. 3,2,4"
                    value={perioForm.pocketDepthMmText}
                    onChange={(e) =>
                      handlePerioFormChange("pocketDepthMmText", e.target.value)
                    }
                    className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${
                      perioFieldErrors.pocketDepthMmText
                        ? "border-red-400"
                        : "border-slate-300"
                    }`}
                  />
                </label>

                <label className="text-sm text-slate-700 sm:col-span-2">
                  Bleeding Points comma-separated (1/0 or true/false)
                  <input
                    placeholder="e.g. 1,0,1 or true,false,true"
                    value={perioForm.bleedingPointsText}
                    onChange={(e) =>
                      handlePerioFormChange(
                        "bleedingPointsText",
                        e.target.value,
                      )
                    }
                    className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${
                      perioFieldErrors.bleedingPointsText
                        ? "border-red-400"
                        : "border-slate-300"
                    }`}
                  />
                </label>

                <label className="text-sm text-slate-700 sm:col-span-2">
                  Recession (mm) comma-separated
                  <input
                    placeholder="e.g. 0,1,0"
                    value={perioForm.recessionMmText}
                    onChange={(e) =>
                      handlePerioFormChange("recessionMmText", e.target.value)
                    }
                    className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${
                      perioFieldErrors.recessionMmText
                        ? "border-red-400"
                        : "border-slate-300"
                    }`}
                  />
                </label>

                <label className="text-sm text-slate-700">
                  Furcation Grade (0-3)
                  <input
                    type="number"
                    min="0"
                    max="3"
                    placeholder="Optional"
                    value={perioForm.furcationGrade}
                    onChange={(e) =>
                      handlePerioFormChange("furcationGrade", e.target.value)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setIsPerioModalOpen(false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700"
                disabled={isSavingPerio}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={savePerioRecord}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                disabled={isSavingPerio}
              >
                {isSavingPerio ? "Saving..." : "Save Perio Record"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
