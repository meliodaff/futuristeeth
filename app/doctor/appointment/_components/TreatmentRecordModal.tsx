"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

type TreatmentRecordModalProps = {
  appointment: {
    display_id: string;
    appointment_id: string;
    patient_id: string;
    doctor_id: string;
    patient: string;
    appointmentDateLabel: string;
  };
  onClose: () => void;
  onSuccess: (
    nextStatus?: string,
    meta?: { appointmentIds?: string[] },
  ) => void;
};

type InsertedTreatmentResult = {
  treatment_id: string;
  appointment_id: string | null;
};

type ProcedureGroupKey = "surface" | "plain";
type SurfaceCode = "M" | "I" | "O" | "D" | "B" | "L";
type SurfaceValue =
  | "mesial"
  | "incisal"
  | "occlusal"
  | "distal"
  | "buccal"
  | "lingual";

type ProcedureOption = {
  value: string;
  label: string;
  group: ProcedureGroupKey;
  defaultPrice: number;
  requiresSurface: boolean;
};

type ToothSelection = {
  tooth: string;
  surfaces: SurfaceValue[] | null;
};

type InventoryUsageEntry = {
  id: string;
  item_id: string;
  quantity: string;
  notes: string;
};

type InventoryStockRow = {
  item_id: string;
  location_id: string;
  quantity_available?: number | null;
  quantity_on_hand?: number | null;
  item?: {
    item_id?: string;
    item_name?: string;
    display_id?: string;
    category?: {
      category_id?: string;
      category_name?: string;
    } | null;
  } | null;
  location?: {
    location_id?: string;
    location_name?: string;
  } | null;
};

type InventoryLocationOption = {
  location_id: string;
  location_name: string;
};

type InventoryItemOption = {
  item_id: string;
  item_name: string;
  display_id: string;
  category_name: string;
  quantity_available: number;
};

type PerioEntryState = {
  pocketDepthCsv: string;
  bleedingCsv: string;
  recessionCsv: string;
  furcationGrade: string;
};

const USAGE_ALLOWED_CATEGORY_NAMES = new Set([
  "materials",
  "consumables",
  "ppe",
]);

const BLANK_PERIO_ENTRY: PerioEntryState = {
  pocketDepthCsv: "",
  bleedingCsv: "",
  recessionCsv: "",
  furcationGrade: "",
};

const clonePerioEntry = (value: PerioEntryState): PerioEntryState => ({
  pocketDepthCsv: value.pocketDepthCsv,
  bleedingCsv: value.bleedingCsv,
  recessionCsv: value.recessionCsv,
  furcationGrade: value.furcationGrade,
});

type ProcedureCard = {
  id: string;
  procedure: string;
  fillingMaterial: string;
  toothFillingMaterials: Record<string, string>;
  toothFillingQuantities: Record<string, string>;
  price: string;
  notes: string;
  selectedTeeth: string[];
  toothSurfaces: Record<string, SurfaceCode[]>;
  inventoryUsage: InventoryUsageEntry[];
  isCollapsed: boolean;
};

const UPPER_TEETH = [
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
];

const LOWER_TEETH = [
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
];

const SURFACE_CODE_TO_VALUE: Record<SurfaceCode, SurfaceValue> = {
  M: "mesial",
  I: "incisal",
  O: "occlusal",
  D: "distal",
  B: "buccal",
  L: "lingual",
};

const PROCEDURE_OPTIONS: ProcedureOption[] = [
  {
    value: "composite_filling",
    label: "Composite filling",
    group: "surface",
    defaultPrice: 1500,
    requiresSurface: true,
  },
  {
    value: "sealant",
    label: "Sealant",
    group: "surface",
    defaultPrice: 900,
    requiresSurface: true,
  },
  {
    value: "veneer",
    label: "Veneer",
    group: "surface",
    defaultPrice: 8000,
    requiresSurface: true,
  },
  {
    value: "inlay_onlay",
    label: "Inlay/onlay",
    group: "surface",
    defaultPrice: 6500,
    requiresSurface: true,
  },
  {
    value: "crown_preparation",
    label: "Crown preparation",
    group: "surface",
    defaultPrice: 5000,
    requiresSurface: true,
  },
  {
    value: "tooth_extraction",
    label: "Tooth extraction",
    group: "plain",
    defaultPrice: 2500,
    requiresSurface: false,
  },
  {
    value: "oral_prophylaxis",
    label: "Oral prophylaxis",
    group: "plain",
    defaultPrice: 1500,
    requiresSurface: false,
  },
  {
    value: "x_ray",
    label: "X-ray",
    group: "plain",
    defaultPrice: 800,
    requiresSurface: false,
  },
  {
    value: "root_canal",
    label: "Root canal",
    group: "plain",
    defaultPrice: 9000,
    requiresSurface: false,
  },
  {
    value: "consultation",
    label: "Consultation",
    group: "plain",
    defaultPrice: 500,
    requiresSurface: false,
  },
];

const FILLING_MATERIAL_OPTIONS = [
  "composite",
  "amalgam",
  "gold",
  "ceramic",
  "glass_ionomer",
];

const makeCardId = () =>
  `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const createProcedureCard = (): ProcedureCard => ({
  id: makeCardId(),
  procedure: "",
  fillingMaterial: "",
  toothFillingMaterials: {},
  toothFillingQuantities: {},
  price: "",
  notes: "",
  selectedTeeth: [],
  toothSurfaces: {},
  inventoryUsage: [],
  isCollapsed: false,
});

const getProcedureMeta = (procedure: string) =>
  PROCEDURE_OPTIONS.find((option) => option.value === procedure) ?? null;

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(amount);

const formatSurfaceLabel = (surfaces: SurfaceCode[] | undefined) =>
  surfaces && surfaces.length > 0 ? surfaces.join(", ") : "No surfaces";

const formatFillingMaterialLabel = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const parsePrice = (value: string) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const parseCsvNumbers = (value: string) =>
  value
    .split(",")
    .map((entry) => Number(entry.trim()))
    .filter((entry) => Number.isFinite(entry));

const parseCsvBooleans = (value: string): boolean[] | null => {
  const tokens = value
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  const normalized: boolean[] = [];

  for (const token of tokens) {
    if (["1", "true", "yes", "y", "bleeding", "present"].includes(token)) {
      normalized.push(true);
      continue;
    }

    if (["0", "false", "no", "n", "none", "absent"].includes(token)) {
      normalized.push(false);
      continue;
    }

    return null;
  }

  return normalized;
};

const isAnteriorTooth = (tooth: string) =>
  ["1", "2", "3"].includes(tooth.charAt(1));

const getSurfaceOptions = (tooth: string): SurfaceCode[] =>
  isAnteriorTooth(tooth)
    ? ["M", "I", "D", "B", "L"]
    : ["M", "O", "D", "B", "L"];

export default function TreatmentRecordModal({
  appointment,
  onClose,
  onSuccess,
}: TreatmentRecordModalProps) {
  const router = useRouter();
  const [cards, setCards] = useState<ProcedureCard[]>([createProcedureCard()]);
  const [inventoryLocationId, setInventoryLocationId] = useState("");
  const [stockRows, setStockRows] = useState<InventoryStockRow[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [encounterNote, setEncounterNote] = useState("");
  const [enablePerio, setEnablePerio] = useState(false);
  const [perioDefaults, setPerioDefaults] =
    useState<PerioEntryState>(BLANK_PERIO_ENTRY);
  const [perioByTooth, setPerioByTooth] = useState<
    Record<string, PerioEntryState>
  >({});
  const perioDefaultsRef = useRef(perioDefaults);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [attachmentFilesByCardId, setAttachmentFilesByCardId] = useState<
    Record<string, File[]>
  >({});

  useEffect(() => {
    const loadInventoryOptions = async () => {
      setInventoryLoading(true);

      try {
        const response = await fetch("/api/inventory/stock");
        if (!response.ok) {
          throw new Error("Failed to load inventory stock.");
        }

        const payload = await response.json();
        const rows: InventoryStockRow[] = Array.isArray(payload?.data)
          ? payload.data
          : [];

        setStockRows(rows);

        const firstLocationId = rows.find(
          (row) => row.location_id,
        )?.location_id;
        if (firstLocationId) {
          setInventoryLocationId((prev) => prev || firstLocationId);
        }
      } catch (fetchError) {
        const message =
          fetchError instanceof Error
            ? fetchError.message
            : "Failed to load inventory stock.";
        setError(message);
        toast.error(message);
      } finally {
        setInventoryLoading(false);
      }
    };

    loadInventoryOptions();
  }, []);

  const groupedProcedures = useMemo(
    () => ({
      surface: PROCEDURE_OPTIONS.filter((option) => option.group === "surface"),
      plain: PROCEDURE_OPTIONS.filter((option) => option.group === "plain"),
    }),
    [],
  );

  const totals = useMemo(() => {
    const subtotal = cards.reduce(
      (sum, card) => sum + parsePrice(card.price),
      0,
    );
    return { subtotal, grandTotal: subtotal };
  }, [cards]);

  const treatedToothCodes = useMemo(
    () =>
      Array.from(
        new Set(
          cards.flatMap((card) =>
            card.selectedTeeth
              .map((tooth) => String(tooth || "").trim())
              .filter(Boolean),
          ),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [cards],
  );

  const completionSummary = useMemo(() => {
    let missingProcedure = 0;
    let missingMaterial = 0;
    let missingPrice = 0;
    let missingTeeth = 0;
    let missingSurfaces = 0;
    let inventoryUsageCount = 0;
    let attachmentCount = 0;

    for (const card of cards) {
      const meta = getProcedureMeta(card.procedure);

      if (!meta) {
        missingProcedure += 1;
      }

      if (card.procedure === "composite_filling") {
        const hasMissingCompositeDetails =
          card.selectedTeeth.length === 0 ||
          card.selectedTeeth.some((tooth) => {
            const material = String(
              card.toothFillingMaterials[tooth] || "",
            ).trim();
            const quantity = Number(card.toothFillingQuantities[tooth]);
            return !material || !Number.isFinite(quantity) || quantity <= 0;
          });

        if (hasMissingCompositeDetails) {
          missingMaterial += 1;
        }
      }

      if (!card.price || parsePrice(card.price) <= 0) {
        missingPrice += 1;
      }

      if (card.selectedTeeth.length === 0) {
        missingTeeth += 1;
      }

      if (meta?.requiresSurface && card.selectedTeeth.length > 0) {
        const hasMissingSurface = card.selectedTeeth.some((tooth) => {
          const surfaces = card.toothSurfaces[tooth] ?? [];
          return surfaces.length === 0;
        });

        if (hasMissingSurface) {
          missingSurfaces += 1;
        }
      }

      inventoryUsageCount += card.inventoryUsage.length;
      attachmentCount += (attachmentFilesByCardId[card.id] ?? []).length;
    }

    return {
      procedureCount: cards.length,
      toothCount: treatedToothCodes.length,
      inventoryUsageCount,
      attachmentCount,
      missingProcedure,
      missingMaterial,
      missingPrice,
      missingTeeth,
      missingSurfaces,
    };
  }, [attachmentFilesByCardId, cards, treatedToothCodes]);

  useEffect(() => {
    perioDefaultsRef.current = perioDefaults;
  }, [perioDefaults]);

  useEffect(() => {
    setPerioByTooth((prev) => {
      const next: Record<string, PerioEntryState> = {};

      for (const toothCode of treatedToothCodes) {
        next[toothCode] = prev[toothCode]
          ? clonePerioEntry(prev[toothCode])
          : clonePerioEntry(perioDefaultsRef.current);
      }

      return next;
    });
  }, [treatedToothCodes]);

  const inventoryLocations = useMemo(() => {
    const map = new Map<string, string>();

    for (const row of stockRows) {
      const locationId = String(row.location_id || "").trim();
      const locationName = String(row.location?.location_name || "").trim();

      if (!locationId) continue;
      map.set(locationId, locationName || `Location ${locationId.slice(0, 8)}`);
    }

    return Array.from(map.entries()).map(
      ([location_id, location_name]): InventoryLocationOption => ({
        location_id,
        location_name,
      }),
    );
  }, [stockRows]);

  const inventoryItemsForLocation = useMemo(() => {
    const map = new Map<string, InventoryItemOption>();

    for (const row of stockRows) {
      if (inventoryLocationId && row.location_id !== inventoryLocationId) {
        continue;
      }

      const itemId = String(row.item_id || row.item?.item_id || "").trim();
      if (!itemId) continue;

      const categoryName = String(row.item?.category?.category_name || "")
        .trim()
        .toLowerCase();
      if (!USAGE_ALLOWED_CATEGORY_NAMES.has(categoryName)) {
        continue;
      }

      const itemName =
        String(row.item?.item_name || "").trim() || "Unknown item";
      const displayId = String(row.item?.display_id || "").trim();
      const available =
        Number(row.quantity_available ?? row.quantity_on_hand ?? 0) || 0;

      const existing = map.get(itemId);
      if (existing) {
        existing.quantity_available += available;
      } else {
        map.set(itemId, {
          item_id: itemId,
          item_name: itemName,
          display_id: displayId,
          category_name: String(row.item?.category?.category_name || "").trim(),
          quantity_available: available,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.item_name.localeCompare(b.item_name),
    );
  }, [inventoryLocationId, stockRows]);

  const validationError = validateCards();
  const hasPerioDefaults = Boolean(
    perioDefaults.pocketDepthCsv.trim() ||
    perioDefaults.bleedingCsv.trim() ||
    perioDefaults.recessionCsv.trim() ||
    perioDefaults.furcationGrade.trim(),
  );

  const canSaveAll = !saving && !validationError;

  const updateCard = (
    cardId: string,
    updater: (card: ProcedureCard) => ProcedureCard,
  ) => {
    setCards((prev) =>
      prev.map((card) => (card.id === cardId ? updater(card) : card)),
    );
  };

  const addProcedureCard = () => {
    setCards((prev) => [
      ...prev.map((card) => ({ ...card, isCollapsed: true })),
      createProcedureCard(),
    ]);
  };

  const removeProcedureCard = (cardId: string) => {
    if (cards.length === 1) {
      setCards([createProcedureCard()]);
      setAttachmentFilesByCardId({});
      return;
    }

    setCards((prev) =>
      prev
        .filter((card) => card.id !== cardId)
        .map((card, index, arr) =>
          index === arr.length - 1 ? { ...card, isCollapsed: false } : card,
        ),
    );
    setAttachmentFilesByCardId((prev) => {
      const next = { ...prev };
      delete next[cardId];
      return next;
    });
  };

  const toggleCard = (cardId: string) => {
    setCards((prev) =>
      prev.map((card) =>
        card.id === cardId ? { ...card, isCollapsed: !card.isCollapsed } : card,
      ),
    );
  };

  const handleProcedureChange = (cardId: string, procedure: string) => {
    const meta = getProcedureMeta(procedure);

    updateCard(cardId, (card) => ({
      ...card,
      procedure,
      fillingMaterial:
        procedure === "composite_filling" ? card.fillingMaterial : "",
      toothFillingMaterials:
        procedure === "composite_filling" ? card.toothFillingMaterials : {},
      toothFillingQuantities:
        procedure === "composite_filling" ? card.toothFillingQuantities : {},
      price: meta ? String(meta.defaultPrice) : "",
      toothSurfaces: meta?.requiresSurface ? card.toothSurfaces : {},
    }));
  };

  const handlePriceChange = (cardId: string, value: string) => {
    updateCard(cardId, (card) => ({ ...card, price: value }));
  };

  const handleNotesChange = (cardId: string, value: string) => {
    updateCard(cardId, (card) => ({ ...card, notes: value }));
  };

  const handleToothFillingMaterialChange = (
    cardId: string,
    tooth: string,
    value: string,
  ) => {
    updateCard(cardId, (card) => ({
      ...card,
      toothFillingMaterials: {
        ...card.toothFillingMaterials,
        [tooth]: value,
      },
    }));
  };

  const handleToothFillingQuantityChange = (
    cardId: string,
    tooth: string,
    value: string,
  ) => {
    updateCard(cardId, (card) => ({
      ...card,
      toothFillingQuantities: {
        ...card.toothFillingQuantities,
        [tooth]: value,
      },
    }));
  };

  const toggleToothSelection = (cardId: string, tooth: string) => {
    updateCard(cardId, (card) => {
      const isSelected = card.selectedTeeth.includes(tooth);
      const selectedTeeth = isSelected
        ? card.selectedTeeth.filter((item) => item !== tooth)
        : [...card.selectedTeeth, tooth].sort((a, b) => a.localeCompare(b));

      const toothSurfaces = { ...card.toothSurfaces };
      const toothFillingMaterials = { ...card.toothFillingMaterials };
      const toothFillingQuantities = { ...card.toothFillingQuantities };
      if (isSelected) {
        delete toothSurfaces[tooth];
        delete toothFillingMaterials[tooth];
        delete toothFillingQuantities[tooth];
      } else if (getProcedureMeta(card.procedure)?.requiresSurface) {
        toothSurfaces[tooth] = toothSurfaces[tooth] ?? [];
      }

      return {
        ...card,
        selectedTeeth,
        toothSurfaces,
        toothFillingMaterials,
        toothFillingQuantities,
      };
    });
  };

  const toggleSurface = (
    cardId: string,
    tooth: string,
    surface: SurfaceCode,
  ) => {
    updateCard(cardId, (card) => {
      const current = card.toothSurfaces[tooth] ?? [];
      const next = current.includes(surface)
        ? current.filter((item) => item !== surface)
        : [...current, surface];

      return {
        ...card,
        toothSurfaces: {
          ...card.toothSurfaces,
          [tooth]: next.sort(),
        },
      };
    });
  };

  function validateCards() {
    const hasInventoryUsage = cards.some(
      (card) => card.inventoryUsage.length > 0,
    );

    if (hasInventoryUsage && !inventoryLocationId) {
      return "Select an inventory location before adding usage items.";
    }

    for (let index = 0; index < cards.length; index += 1) {
      const card = cards[index];
      const meta = getProcedureMeta(card.procedure);

      if (!meta) {
        return `Procedure ${index + 1}: select a procedure.`;
      }

      if (card.procedure === "composite_filling") {
        const missingMaterialTooth = card.selectedTeeth.find(
          (tooth) => !String(card.toothFillingMaterials[tooth] || "").trim(),
        );

        if (missingMaterialTooth) {
          return `Procedure ${index + 1}: select a filling material for tooth ${missingMaterialTooth}.`;
        }

        const missingQuantityTooth = card.selectedTeeth.find((tooth) => {
          const quantity = Number(card.toothFillingQuantities[tooth]);
          return !Number.isFinite(quantity) || quantity <= 0;
        });

        if (missingQuantityTooth) {
          return `Procedure ${index + 1}: enter filling quantity for tooth ${missingQuantityTooth}.`;
        }
      }

      if (!card.price || parsePrice(card.price) <= 0) {
        return `Procedure ${index + 1}: enter a valid price.`;
      }

      if (card.selectedTeeth.length === 0) {
        return `Procedure ${index + 1}: pick at least one tooth.`;
      }

      if (meta.requiresSurface) {
        const missingSurfaceTooth = card.selectedTeeth.find((tooth) => {
          const surfaces = card.toothSurfaces[tooth] ?? [];
          return surfaces.length === 0;
        });

        if (missingSurfaceTooth) {
          return `Procedure ${index + 1}: select at least one surface for tooth ${missingSurfaceTooth}.`;
        }
      }

      for (
        let usageIndex = 0;
        usageIndex < card.inventoryUsage.length;
        usageIndex += 1
      ) {
        const usage = card.inventoryUsage[usageIndex];

        if (!usage.item_id) {
          return `Procedure ${index + 1}: select an inventory item for usage row ${usageIndex + 1}.`;
        }

        const usageQty = Number(usage.quantity);
        if (!Number.isFinite(usageQty) || usageQty <= 0) {
          return `Procedure ${index + 1}: enter a valid quantity for usage row ${usageIndex + 1}.`;
        }
      }
    }

    return null;
  }

  const updatePerioForTooth = (
    toothCode: string,
    key: keyof PerioEntryState,
    value: string,
  ) => {
    setPerioByTooth((prev) => ({
      ...prev,
      [toothCode]: {
        ...(prev[toothCode] ?? clonePerioEntry(BLANK_PERIO_ENTRY)),
        [key]: value,
      },
    }));
  };

  const applyPerioDefaultsToAll = () => {
    if (treatedToothCodes.length === 0) {
      toast.error("Select treated teeth first before applying defaults.");
      return;
    }

    if (!hasPerioDefaults) {
      toast.error("Enter at least one default perio value first.");
      return;
    }

    setPerioByTooth((prev) => {
      const next = { ...prev };
      for (const toothCode of treatedToothCodes) {
        next[toothCode] = clonePerioEntry(perioDefaults);
      }
      return next;
    });

    toast.success(`Applied defaults to ${treatedToothCodes.length} teeth.`);
  };

  const buildSavePayload = () => ({
    patient_id: appointment.patient_id,
    doctor_id: appointment.doctor_id,
    inventory_location_id: inventoryLocationId || null,
    doctor_note_text: encounterNote.trim() || null,
    treatments: cards.map((card) => {
      const meta = getProcedureMeta(card.procedure);
      const teeth: ToothSelection[] = card.selectedTeeth.map((tooth) => ({
        tooth,
        surfaces: meta?.requiresSurface
          ? (card.toothSurfaces[tooth] ?? []).map(
              (surface) => SURFACE_CODE_TO_VALUE[surface],
            )
          : null,
      }));

      return {
        appointment_id: appointment.appointment_id,
        procedure: card.procedure,
        filling_material:
          card.procedure === "composite_filling"
            ? card.selectedTeeth
                .map((tooth) =>
                  String(card.toothFillingMaterials[tooth] || "").trim(),
                )
                .find(Boolean) || null
            : null,
        tooth_filling_materials:
          card.procedure === "composite_filling"
            ? card.selectedTeeth.reduce<Record<string, string>>(
                (acc, tooth) => {
                  const material = String(
                    card.toothFillingMaterials[tooth] || "",
                  ).trim();
                  if (material) {
                    acc[tooth] = material;
                  }
                  return acc;
                },
                {},
              )
            : null,
        tooth_filling_quantities:
          card.procedure === "composite_filling"
            ? card.selectedTeeth.reduce<Record<string, number>>(
                (acc, tooth) => {
                  const quantity = Number(card.toothFillingQuantities[tooth]);
                  if (Number.isFinite(quantity) && quantity > 0) {
                    acc[tooth] = quantity;
                  }
                  return acc;
                },
                {},
              )
            : null,
        teeth,
        price: parsePrice(card.price),
        notes: card.notes.trim() || null,
        inventory_usage: card.inventoryUsage.map((usage) => ({
          item_id: usage.item_id,
          quantity: Number(usage.quantity),
          notes: usage.notes.trim() || null,
        })),
      };
    }),
    perio_records: enablePerio
      ? treatedToothCodes
          .map((toothCode) => {
            const row = perioByTooth[toothCode] ?? BLANK_PERIO_ENTRY;
            const pocketDepthMm = parseCsvNumbers(row.pocketDepthCsv);
            const bleedingPoints = parseCsvBooleans(row.bleedingCsv) || [];
            const recessionMm = parseCsvNumbers(row.recessionCsv);
            const parsedFurcation = Number.parseInt(row.furcationGrade, 10);
            const furcationGrade = Number.isFinite(parsedFurcation)
              ? parsedFurcation
              : null;

            if (
              pocketDepthMm.length === 0 &&
              bleedingPoints.length === 0 &&
              recessionMm.length === 0 &&
              furcationGrade === null
            ) {
              return null;
            }

            return {
              appointment_id: appointment.appointment_id,
              tooth_code: toothCode,
              pocket_depth_mm: pocketDepthMm,
              bleeding_points: bleedingPoints,
              recession_mm: recessionMm,
              furcation_grade: furcationGrade,
            };
          })
          .filter(Boolean)
      : [],
  });

  const addUsageItem = (cardId: string) => {
    updateCard(cardId, (card) => ({
      ...card,
      inventoryUsage: [
        ...card.inventoryUsage,
        {
          id: makeCardId(),
          item_id: "",
          quantity: "1",
          notes: "",
        },
      ],
    }));
  };

  const removeUsageItem = (cardId: string, usageId: string) => {
    updateCard(cardId, (card) => ({
      ...card,
      inventoryUsage: card.inventoryUsage.filter((row) => row.id !== usageId),
    }));
  };

  const updateUsageItem = (
    cardId: string,
    usageId: string,
    key: keyof Omit<InventoryUsageEntry, "id">,
    value: string,
  ) => {
    updateCard(cardId, (card) => ({
      ...card,
      inventoryUsage: card.inventoryUsage.map((row) =>
        row.id === usageId ? { ...row, [key]: value } : row,
      ),
    }));
  };

  const getAvailableQty = (itemId: string) => {
    return (
      inventoryItemsForLocation.find((item) => item.item_id === itemId)
        ?.quantity_available ?? 0
    );
  };

  const inferUploadFileType = (file: File): "xray" | "document" | "photo" => {
    const fileName = file.name.toLowerCase();
    if (fileName.includes("xray") || fileName.includes("x-ray")) {
      return "xray";
    }

    if (file.type.startsWith("image/")) {
      return "photo";
    }

    return "document";
  };

  const uploadEncounterAttachments = async (
    insertedTreatments: InsertedTreatmentResult[],
  ) => {
    if (insertedTreatments.length === 0) {
      return { uploadedCount: 0, failedNames: [] as string[] };
    }

    let uploadedCount = 0;
    const failedNames: string[] = [];

    for (let index = 0; index < cards.length; index += 1) {
      const fileList = attachmentFilesByCardId[cards[index].id] ?? [];
      if (fileList.length === 0) {
        continue;
      }

      const matchedTreatment = insertedTreatments[index];
      const treatmentId = String(matchedTreatment?.treatment_id || "").trim();
      const appointmentId = String(
        matchedTreatment?.appointment_id || appointment.appointment_id || "",
      ).trim();

      if (!treatmentId) {
        failedNames.push(...fileList.map((file) => file.name));
        continue;
      }

      for (const file of fileList) {
        try {
          const body = new FormData();
          body.append("file", file);
          body.append("patientId", appointment.patient_id);
          body.append("appointmentId", appointmentId);
          body.append("treatmentId", treatmentId);
          body.append("fileType", inferUploadFileType(file));
          body.append("toothCode", "");
          body.append("description", "Uploaded during treatment record flow");

          const uploadResponse = await fetch("/api/patient-files/upload", {
            method: "POST",
            body,
          });

          if (!uploadResponse.ok) {
            failedNames.push(file.name);
            continue;
          }

          uploadedCount += 1;
        } catch {
          failedNames.push(file.name);
        }
      }
    }

    return { uploadedCount, failedNames };
  };

  const handleSave = async () => {
    const validationError = validateCards();
    if (validationError) {
      setError(validationError);
      toast.error(validationError);
      return;
    }

    if (enablePerio) {
      if (treatedToothCodes.length === 0) {
        const message = "Select at least one tooth to save perio records.";
        setError(message);
        toast.error(message);
        return;
      }

      for (const toothCode of treatedToothCodes) {
        const row = perioByTooth[toothCode] ?? BLANK_PERIO_ENTRY;
        const pocketDepthMm = parseCsvNumbers(row.pocketDepthCsv);
        const recessionMm = parseCsvNumbers(row.recessionCsv);
        const bleedingPoints = parseCsvBooleans(row.bleedingCsv);

        if (pocketDepthMm.length === 0) {
          const message = `Tooth ${toothCode}: enter pocket depth values (comma-separated).`;
          setError(message);
          toast.error(message);
          return;
        }

        if (recessionMm.length === 0) {
          const message = `Tooth ${toothCode}: enter recession values (comma-separated).`;
          setError(message);
          toast.error(message);
          return;
        }

        if (!bleedingPoints || bleedingPoints.length === 0) {
          const message = `Tooth ${toothCode}: bleeding points must use yes/no or 1/0 values.`;
          setError(message);
          toast.error(message);
          return;
        }

        const rawFurcation = row.furcationGrade.trim();
        if (rawFurcation) {
          const parsedFurcation = Number.parseInt(rawFurcation, 10);
          if (
            !Number.isFinite(parsedFurcation) ||
            parsedFurcation < 0 ||
            parsedFurcation > 3
          ) {
            const message = `Tooth ${toothCode}: furcation grade must be between 0 and 3.`;
            setError(message);
            toast.error(message);
            return;
          }
        }
      }
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/treatments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildSavePayload()),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to record treatments");
      }

      const data = (await response.json()) as {
        data?: InsertedTreatmentResult[];
        appointmentIds?: string[];
        completedAppointmentIds?: string[];
        perioRecords?: {
          requested?: number;
          created?: number;
          skippedTeeth?: string[];
        };
      };
      const nextStatus =
        Array.isArray(data.completedAppointmentIds) &&
        data.completedAppointmentIds.includes(appointment.appointment_id)
          ? "completed"
          : undefined;

      const perioRequested = Number(data.perioRecords?.requested || 0);
      const perioCreated = Number(data.perioRecords?.created || 0);
      const perioSkippedTeeth = Array.isArray(data.perioRecords?.skippedTeeth)
        ? data.perioRecords?.skippedTeeth
        : [];

      if (enablePerio && perioRequested > 0 && perioCreated === 0) {
        const skippedLabel =
          perioSkippedTeeth.length > 0
            ? ` Missing tooth records for: ${perioSkippedTeeth.join(", ")}.`
            : "";
        toast.error(
          `Treatment saved, but no perio rows were inserted.${skippedLabel}`,
        );
      } else if (enablePerio && perioRequested > 0 && perioCreated > 0) {
        toast.success(`Perio saved for ${perioCreated} tooth record(s).`);

        if (perioSkippedTeeth.length > 0) {
          toast.error(
            `Some perio rows were skipped. Missing tooth records for: ${perioSkippedTeeth.join(", ")}.`,
          );
        }
      }

      const insertedTreatments = Array.isArray(data.data) ? data.data : [];

      const { uploadedCount, failedNames } =
        await uploadEncounterAttachments(insertedTreatments);

      if (uploadedCount > 0) {
        toast.success(`Uploaded ${uploadedCount} attachment(s).`);
      }

      if (failedNames.length > 0) {
        toast.error(
          `Some attachments failed to upload: ${failedNames.join(", ")}`,
        );
      }

      setSuccess(true);
      toast.success("Treatments recorded successfully.");
      setAttachmentFilesByCardId({});
      setSaving(false);
      router.refresh();

      setTimeout(() => {
        // Parent handles full modal stack teardown (treatment + detail modal).
        onSuccess(nextStatus, {
          appointmentIds: Array.isArray(data.appointmentIds)
            ? data.appointmentIds
            : undefined,
        });
      }, 900);
    } catch (err) {
      const message = err instanceof Error ? err.message : "An error occurred";
      setError(message);
      toast.error(message);
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 " +
    "placeholder:text-gray-300 focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";

  const cardSummary = (card: ProcedureCard) => {
    const meta = getProcedureMeta(card.procedure);
    const toothCount = card.selectedTeeth.length;

    return {
      procedureLabel: meta?.label ?? "Procedure not selected",
      toothLabel: toothCount === 1 ? "1 tooth" : `${toothCount} teeth`,
      priceLabel: card.price
        ? formatCurrency(parsePrice(card.price))
        : "No price",
      badgeLabel: meta?.requiresSurface ? "Surfaces required" : "No surfaces",
      badgeCls: meta?.requiresSurface
        ? "bg-emerald-100 text-emerald-800"
        : "bg-rose-100 text-rose-700",
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 border-b border-gray-100 bg-white px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Record Treatment
              </h3>
              <p className="mt-0.5 text-sm font-medium text-gray-700">
                {appointment.patient}
              </p>
              <p className="mt-1 text-xs text-gray-400">
                {appointment.appointmentDateLabel} • Appointment{" "}
                {appointment.display_id}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Close treatment modal"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        <div className="space-y-6 px-6 py-6">
          {validationError && !error && (
            <div className="rounded-lg border border-amber-100 bg-amber-50 p-4 text-sm text-amber-700">
              {validationError}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-600">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-700">
              Treatments recorded successfully.
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <div className="space-y-6">
              {!success && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                    <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                      {completionSummary.procedureCount} procedures
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                      {completionSummary.toothCount} teeth
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                      {completionSummary.inventoryUsageCount} usage items
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                      {completionSummary.attachmentCount} attachments
                    </span>
                  </div>
                  {(() => {
                    const missingParts: string[] = [];
                    if (completionSummary.missingProcedure > 0) {
                      missingParts.push(
                        `procedure ${completionSummary.missingProcedure}`,
                      );
                    }
                    if (completionSummary.missingMaterial > 0) {
                      missingParts.push(
                        `material ${completionSummary.missingMaterial}`,
                      );
                    }
                    if (completionSummary.missingPrice > 0) {
                      missingParts.push(
                        `price ${completionSummary.missingPrice}`,
                      );
                    }
                    if (completionSummary.missingTeeth > 0) {
                      missingParts.push(
                        `teeth ${completionSummary.missingTeeth}`,
                      );
                    }
                    if (completionSummary.missingSurfaces > 0) {
                      missingParts.push(
                        `surfaces ${completionSummary.missingSurfaces}`,
                      );
                    }

                    if (missingParts.length === 0) {
                      return (
                        <p className="mt-2 text-xs font-medium text-emerald-700">
                          All required fields look good. You can save now.
                        </p>
                      );
                    }

                    return (
                      <p className="mt-2 text-xs font-medium text-amber-700">
                        {validationError
                          ? `Next: ${validationError}`
                          : `Missing: ${missingParts.join(" • ")}.`}
                      </p>
                    );
                  })()}
                </div>
              )}

              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Inventory Location
                    </label>
                    <p className="text-xs text-gray-500">
                      Usage entries will deduct stock from this location.
                    </p>
                  </div>
                </div>
                <select
                  value={inventoryLocationId}
                  onChange={(event) =>
                    setInventoryLocationId(event.target.value)
                  }
                  className={`${inputCls} mt-3`}
                  disabled={saving || inventoryLoading}
                >
                  <option value="">Select inventory location...</option>
                  {inventoryLocations.map((location) => (
                    <option
                      key={location.location_id}
                      value={location.location_id}
                    >
                      {location.location_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Encounter Clinical Note
                </label>
                <textarea
                  value={encounterNote}
                  onChange={(event) => setEncounterNote(event.target.value)}
                  className={inputCls}
                  placeholder="Overall clinical summary for this appointment."
                  rows={6}
                  disabled={saving}
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Inventory Usage
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Optional: record consumed items per procedure.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              {cards.map((card, index) => (
                <div
                  key={`usage-${card.id}`}
                  className="rounded-lg border border-gray-100 bg-gray-50 p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Procedure {index + 1} Usage
                    </p>
                    <button
                      type="button"
                      onClick={() => addUsageItem(card.id)}
                      disabled={saving || !inventoryLocationId}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      + Add used item
                    </button>
                  </div>

                  {card.inventoryUsage.length === 0 ? (
                    <p className="text-xs text-gray-500">
                      No inventory usage added.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {card.inventoryUsage.map((usage, usageIndex) => (
                        <div
                          key={usage.id}
                          className="rounded-lg border border-gray-200 bg-white p-3"
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                              Usage {usageIndex + 1}
                            </p>
                            <button
                              type="button"
                              onClick={() => removeUsageItem(card.id, usage.id)}
                              disabled={saving}
                              className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Remove
                            </button>
                          </div>

                          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_120px]">
                            <select
                              value={usage.item_id}
                              onChange={(event) =>
                                updateUsageItem(
                                  card.id,
                                  usage.id,
                                  "item_id",
                                  event.target.value,
                                )
                              }
                              className={inputCls}
                              disabled={saving}
                            >
                              <option value="">Select inventory item...</option>
                              {inventoryItemsForLocation.map((item) => (
                                <option key={item.item_id} value={item.item_id}>
                                  {item.display_id
                                    ? `${item.display_id} - ${item.item_name} (${item.category_name})`
                                    : `${item.item_name} (${item.category_name})`}
                                </option>
                              ))}
                            </select>

                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={usage.quantity}
                              onChange={(event) =>
                                updateUsageItem(
                                  card.id,
                                  usage.id,
                                  "quantity",
                                  event.target.value,
                                )
                              }
                              className={inputCls}
                              placeholder="Qty"
                              disabled={saving}
                            />
                          </div>

                          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-gray-500">
                              Available:{" "}
                              {usage.item_id
                                ? getAvailableQty(usage.item_id)
                                : 0}
                            </p>
                            <input
                              type="text"
                              value={usage.notes}
                              onChange={(event) =>
                                updateUsageItem(
                                  card.id,
                                  usage.id,
                                  "notes",
                                  event.target.value,
                                )
                              }
                              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700 focus:border-gray-300 focus:outline-none sm:w-72"
                              placeholder="Usage note (optional)"
                              disabled={saving}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Procedures
              </h4>
              <p className="mt-1 text-sm text-gray-500">
                Add one or more procedures for this appointment.
              </p>
            </div>
            <button
              type="button"
              onClick={addProcedureCard}
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              + Add procedure
            </button>
          </div>

          <div className="space-y-4">
            {cards.map((card, index) => {
              const meta = getProcedureMeta(card.procedure);
              const summary = cardSummary(card);
              const attachmentFiles = attachmentFilesByCardId[card.id] ?? [];

              return (
                <section
                  key={card.id}
                  className="overflow-hidden rounded-xl border border-gray-200 bg-white"
                >
                  <div className="flex items-start gap-3 border-b border-gray-100 bg-white px-5 py-4">
                    <button
                      type="button"
                      onClick={() => toggleCard(card.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                            Procedure {index + 1}
                          </p>
                          <h5 className="mt-1 text-base font-semibold text-gray-900">
                            {summary.procedureLabel}
                          </h5>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                          <span className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-gray-700">
                            {summary.toothLabel}
                          </span>
                          <span className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-gray-700">
                            {summary.priceLabel}
                          </span>
                          <span
                            className={`rounded-full px-3 py-1 ${summary.badgeCls}`}
                          >
                            {summary.badgeLabel}
                          </span>
                          <span className="rounded-full border border-gray-200 bg-white px-3 py-1 text-gray-500">
                            {card.isCollapsed ? "Expand" : "Collapse"}
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => removeProcedureCard(card.id)}
                      disabled={saving}
                      aria-label={`Remove procedure ${index + 1}`}
                      className="rounded-full border border-gray-200 px-2.5 py-1.5 text-sm font-bold text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      X
                    </button>
                  </div>

                  {!card.isCollapsed && (
                    <div className="space-y-5 bg-white px-5 py-5">
                      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                        <div className="space-y-4">
                          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
                            <div>
                              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                                Procedure
                              </label>
                              <select
                                value={card.procedure}
                                onChange={(event) =>
                                  handleProcedureChange(
                                    card.id,
                                    event.target.value,
                                  )
                                }
                                className={inputCls}
                                disabled={saving}
                              >
                                <option value="">Select a procedure...</option>
                                <optgroup label="Surface-relevant">
                                  {groupedProcedures.surface.map((option) => (
                                    <option
                                      key={option.value}
                                      value={option.value}
                                    >
                                      {option.label}
                                    </option>
                                  ))}
                                </optgroup>
                                <optgroup label="No surface needed">
                                  {groupedProcedures.plain.map((option) => (
                                    <option
                                      key={option.value}
                                      value={option.value}
                                    >
                                      {option.label}
                                    </option>
                                  ))}
                                </optgroup>
                              </select>
                            </div>

                            <div>
                              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                                Price
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={card.price}
                                onChange={(event) =>
                                  handlePriceChange(card.id, event.target.value)
                                }
                                className={inputCls}
                                placeholder="0.00"
                                disabled={saving}
                              />
                            </div>
                          </div>

                          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
                            <div>
                              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                                Notes
                              </label>
                              <textarea
                                value={card.notes}
                                onChange={(event) =>
                                  handleNotesChange(card.id, event.target.value)
                                }
                                className={inputCls}
                                placeholder="Add notes for this procedure (optional)"
                                rows={4}
                                disabled={saving}
                              />
                            </div>

                            {card.procedure === "composite_filling" && (
                              <div>
                                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                                  Composite Details
                                </label>
                                {card.selectedTeeth.length === 0 ? (
                                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                                    Select teeth first to set per-tooth filling
                                    material and quantity used.
                                  </p>
                                ) : (
                                  <div className="space-y-2">
                                    {card.selectedTeeth.map((tooth) => (
                                      <div
                                        key={`material-${card.id}-${tooth}`}
                                        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px]"
                                      >
                                        <select
                                          value={
                                            card.toothFillingMaterials[tooth] ||
                                            ""
                                          }
                                          onChange={(event) =>
                                            handleToothFillingMaterialChange(
                                              card.id,
                                              tooth,
                                              event.target.value,
                                            )
                                          }
                                          className={inputCls}
                                          disabled={saving}
                                        >
                                          <option value="">
                                            Tooth {tooth}: select material...
                                          </option>
                                          {FILLING_MATERIAL_OPTIONS.map(
                                            (option) => (
                                              <option
                                                key={option}
                                                value={option}
                                              >
                                                {formatFillingMaterialLabel(
                                                  option,
                                                )}
                                              </option>
                                            ),
                                          )}
                                        </select>

                                        <input
                                          type="number"
                                          min="1"
                                          step="1"
                                          value={
                                            card.toothFillingQuantities[
                                              tooth
                                            ] || ""
                                          }
                                          onChange={(event) =>
                                            handleToothFillingQuantityChange(
                                              card.id,
                                              tooth,
                                              event.target.value,
                                            )
                                          }
                                          className={inputCls}
                                          placeholder={`Tooth ${tooth} qty`}
                                          disabled={saving}
                                        />
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                meta?.requiresSurface
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-700"
                              }`}
                            >
                              {meta?.requiresSurface
                                ? "Surfaces required"
                                : "No surfaces"}
                            </span>
                            <span className="text-sm text-gray-500">
                              {card.selectedTeeth.length > 0
                                ? `Selected teeth: ${card.selectedTeeth.join(", ")}`
                                : "Select teeth from the grid below."}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="rounded-xl border border-gray-200 bg-white p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                              Attach Files
                            </p>
                            <p className="mt-1 text-sm text-gray-500">
                              Upload files for this specific procedure.
                            </p>

                            <div className="mt-3">
                              <input
                                type="file"
                                multiple
                                accept="image/*,.pdf,.doc,.docx"
                                onChange={(event) => {
                                  const files = Array.from(
                                    event.target.files || [],
                                  );
                                  setAttachmentFilesByCardId((prev) => ({
                                    ...prev,
                                    [card.id]: files,
                                  }));
                                }}
                                className={inputCls}
                                disabled={saving}
                              />
                            </div>

                            {attachmentFiles.length > 0 ? (
                              <div className="mt-3 rounded-lg border border-gray-100 bg-gray-50 p-3">
                                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                  Selected files ({attachmentFiles.length})
                                </p>
                                <div className="space-y-1">
                                  {attachmentFiles.map((file) => (
                                    <p
                                      key={`${file.name}-${file.size}-${file.lastModified}`}
                                      className="truncate text-xs text-gray-600"
                                    >
                                      {file.name}
                                    </p>
                                  ))}
                                </div>
                              </div>
                            ) : null}
                          </div>

                          {meta?.requiresSurface &&
                            card.selectedTeeth.length > 0 && (
                              <div className="rounded-xl border border-gray-200 bg-white p-4">
                                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                                  Surface selectors
                                </p>

                                <div className="mt-4 space-y-3">
                                  {card.selectedTeeth.map((tooth) => {
                                    const surfaces =
                                      card.toothSurfaces[tooth] ?? [];
                                    return (
                                      <div
                                        key={tooth}
                                        className="rounded-xl border border-gray-100 bg-gray-50 p-3"
                                      >
                                        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                                          <div>
                                            <p className="text-sm font-semibold text-gray-900">
                                              Tooth {tooth}
                                            </p>
                                            <p className="text-xs text-gray-400">
                                              {formatSurfaceLabel(surfaces)}
                                            </p>
                                          </div>

                                          <div className="flex flex-wrap gap-2">
                                            {getSurfaceOptions(tooth).map(
                                              (surface) => {
                                                const active =
                                                  surfaces.includes(surface);
                                                return (
                                                  <button
                                                    key={surface}
                                                    type="button"
                                                    onClick={() =>
                                                      toggleSurface(
                                                        card.id,
                                                        tooth,
                                                        surface,
                                                      )
                                                    }
                                                    disabled={saving}
                                                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                                      active
                                                        ? "border-emerald-600 bg-emerald-600 text-white"
                                                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-100"
                                                    }`}
                                                  >
                                                    {surface}
                                                  </button>
                                                );
                                              },
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                        </div>
                      </div>

                      <div className="rounded-xl border border-gray-200 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                            Teeth selection
                          </p>
                          <span className="text-xs text-gray-400">
                            {card.selectedTeeth.length} selected
                          </span>
                        </div>

                        <div className="mt-3">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                            Upper arch
                          </p>
                          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                            {UPPER_TEETH.map((tooth) => {
                              const active = card.selectedTeeth.includes(tooth);
                              return (
                                <button
                                  key={tooth}
                                  type="button"
                                  onClick={() =>
                                    toggleToothSelection(card.id, tooth)
                                  }
                                  disabled={saving}
                                  className={`rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                                    active
                                      ? "border-emerald-600 bg-emerald-600 text-white"
                                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                                  }`}
                                >
                                  {tooth}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="mt-4">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                            Lower arch
                          </p>
                          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                            {LOWER_TEETH.map((tooth) => {
                              const active = card.selectedTeeth.includes(tooth);
                              return (
                                <button
                                  key={tooth}
                                  type="button"
                                  onClick={() =>
                                    toggleToothSelection(card.id, tooth)
                                  }
                                  disabled={saving}
                                  className={`rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                                    active
                                      ? "border-emerald-600 bg-emerald-600 text-white"
                                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                                  }`}
                                >
                                  {tooth}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Perio Records
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Optional: capture periodontal values for treated teeth during
                  treatment save.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={enablePerio}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setEnablePerio(enabled);
                    if (!enabled) {
                      setPerioDefaults(BLANK_PERIO_ENTRY);
                      setPerioByTooth({});
                    }
                  }}
                  disabled={saving}
                  className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                Save perio with treatment
              </label>
            </div>

            {enablePerio && (
              <div className="mt-4 space-y-3">
                <div className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
                  Teeth with perio to save: {treatedToothCodes.length}. Use
                  defaults then apply to all, or edit each tooth below.
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Perio defaults
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    <input
                      type="text"
                      value={perioDefaults.pocketDepthCsv}
                      onChange={(event) =>
                        setPerioDefaults((prev) => ({
                          ...prev,
                          pocketDepthCsv: event.target.value,
                        }))
                      }
                      className={inputCls}
                      placeholder="Pocket depth (e.g. 3,2,3,2,3,2)"
                      disabled={saving}
                    />
                    <input
                      type="text"
                      value={perioDefaults.bleedingCsv}
                      onChange={(event) =>
                        setPerioDefaults((prev) => ({
                          ...prev,
                          bleedingCsv: event.target.value,
                        }))
                      }
                      className={inputCls}
                      placeholder="Bleeding points (yes,no,yes,no,...)"
                      disabled={saving}
                    />
                    <input
                      type="text"
                      value={perioDefaults.recessionCsv}
                      onChange={(event) =>
                        setPerioDefaults((prev) => ({
                          ...prev,
                          recessionCsv: event.target.value,
                        }))
                      }
                      className={inputCls}
                      placeholder="Recession (e.g. 0,1,0,0,1,0)"
                      disabled={saving}
                    />
                    <input
                      type="number"
                      min="0"
                      max="3"
                      step="1"
                      value={perioDefaults.furcationGrade}
                      onChange={(event) =>
                        setPerioDefaults((prev) => ({
                          ...prev,
                          furcationGrade: event.target.value,
                        }))
                      }
                      className={inputCls}
                      placeholder="Furcation grade (0-3, optional)"
                      disabled={saving}
                    />
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={applyPerioDefaultsToAll}
                      disabled={
                        saving ||
                        treatedToothCodes.length === 0 ||
                        !hasPerioDefaults
                      }
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Apply defaults to all teeth
                    </button>
                  </div>
                </div>

                <div className="max-h-72 space-y-3 overflow-y-auto rounded-lg border border-gray-100 bg-white p-2">
                  {treatedToothCodes.length === 0 && (
                    <p className="px-2 py-1 text-xs text-gray-500">
                      No treated teeth selected yet.
                    </p>
                  )}

                  {treatedToothCodes.map((toothCode) => {
                    const row = perioByTooth[toothCode] ?? BLANK_PERIO_ENTRY;
                    return (
                      <div
                        key={`perio-${toothCode}`}
                        className="rounded-lg border border-gray-200 bg-gray-50 p-3"
                      >
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Tooth {toothCode}
                        </p>
                        <div className="grid gap-3 md:grid-cols-2">
                          <input
                            type="text"
                            value={row.pocketDepthCsv}
                            onChange={(event) =>
                              updatePerioForTooth(
                                toothCode,
                                "pocketDepthCsv",
                                event.target.value,
                              )
                            }
                            className={inputCls}
                            placeholder="Pocket depth (e.g. 3,2,3,2,3,2)"
                            disabled={saving}
                          />
                          <input
                            type="text"
                            value={row.bleedingCsv}
                            onChange={(event) =>
                              updatePerioForTooth(
                                toothCode,
                                "bleedingCsv",
                                event.target.value,
                              )
                            }
                            className={inputCls}
                            placeholder="Bleeding points (yes,no,yes,no,...)"
                            disabled={saving}
                          />
                          <input
                            type="text"
                            value={row.recessionCsv}
                            onChange={(event) =>
                              updatePerioForTooth(
                                toothCode,
                                "recessionCsv",
                                event.target.value,
                              )
                            }
                            className={inputCls}
                            placeholder="Recession (e.g. 0,1,0,0,1,0)"
                            disabled={saving}
                          />
                          <input
                            type="number"
                            min="0"
                            max="3"
                            step="1"
                            value={row.furcationGrade}
                            onChange={(event) =>
                              updatePerioForTooth(
                                toothCode,
                                "furcationGrade",
                                event.target.value,
                              )
                            }
                            className={inputCls}
                            placeholder="Furcation grade (0-3, optional)"
                            disabled={saving}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 flex flex-col gap-4 border-t border-gray-100 bg-white px-6 py-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full border border-gray-200 bg-white px-4 py-2 font-semibold text-gray-700">
              Subtotal: {formatCurrency(totals.subtotal)}
            </span>
            <span className="rounded-full bg-emerald-600 px-4 py-2 font-semibold text-white">
              Grand total: {formatCurrency(totals.grandTotal)}
            </span>
          </div>

          <div className="flex gap-3 md:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!canSaveAll}
              className="rounded-lg bg-emerald-600 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save all treatments"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
