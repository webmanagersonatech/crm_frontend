"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Loader2,
  Plus,
  Trash2,
  Pencil,
  CheckCircle2,
  Info,
  Wallet,
  User,
  Lock,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "react-toastify";
import {
  getPaidFeesRequest,
  upsertStudentFeeStructureRequest,
  type PaidFeeRecord,
  type UpsertStudentFeeStructurePayload,
  type YearOption,
  type YearFeePayload,
} from "@/app/lib/request/studentRequest";

interface GivenAmountDialogProps {
  open: boolean;
  studentId: string | null;
  programId?: string | null;
  onClose: () => void;
  onSuccess?: () => void;
}

interface Entry {
  date: string;
  amount: string;
  description: string;
}

/* ───────── Helpers ───────── */

const MAX_INSTALLMENTS = 5;
const DEFAULT_INSTALLMENT_COUNT = 3;

/** Only this institute gets the Vijayadashami preset option. */
const VIJAY_DASHAMI_INSTITUTE_ID = "INS-3-ZXYXKM";

/**
 * Vijayadashami fee — academic-year × program-ID wise.
 *
 *   VIJAY_DASHAMI_PRESETS[academicYear][programId] = { label, tuitionFee, otherFee }
 *
 * Only applies to VIJAY_DASHAMI_INSTITUTE_ID (INS-3-ZXYXKM).
 * If a program is missing for an AY, the preset button is disabled
 * for that (AY, program) pair.
 */
const VIJAY_DASHAMI_PRESETS: Record<
  string,
  Record<string, { label: string; tuitionFee: number; otherFee: number }>
> = {

"2026-2027": {
  PREKG00001: {
    label: "Vijayadashami 2026-27 — Pre-KG",
    tuitionFee: 50000,
    otherFee: 0,
  },
  LKG0000002: {
    label: "Vijayadashami 2026-27 — LKG",
    tuitionFee: 50000,
    otherFee: 0,
  },
  UKG0000003: {
    label: "Vijayadashami 2026-27 — UKG",
    tuitionFee: 50000,
    otherFee: 0,
  },
  STD0000001: {
    label: "Vijayadashami 2026-27 — I Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
  STD0000002: {
    label: "Vijayadashami 2026-27 — II Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
  STD0000003: {
    label: "Vijayadashami 2026-27 — III Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
  STD0000004: {
    label: "Vijayadashami 2026-27 — IV Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
  STD0000005: {
    label: "Vijayadashami 2026-27 — V Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
  STD0000006: {
    label: "Vijayadashami 2026-27 — VI Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
  STD0000007: {
    label: "Vijayadashami 2026-27 — VII Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
  STD0000008: {
    label: "Vijayadashami 2026-27 — VIII Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
  STD0000009: {
    label: "Vijayadashami 2026-27 — IX Std",
    tuitionFee: 55000,
    otherFee: 0,
  },
},

  "2027-2028": {
    PREKG00001: {
      label: "Vijayadashami 2027-28 — Pre-KG",
      tuitionFee: 50000,
      otherFee: 0,
    },
    LKG0000002: {
      label: "Vijayadashami 2027-28 — LKG",
      tuitionFee: 55000,
      otherFee: 0,
    },
    UKG0000003: {
      label: "Vijayadashami 2027-28 — UKG",
      tuitionFee: 55000,
      otherFee: 0,
    },
    STD0000001: {
      label: "Vijayadashami 2027-28 — I Std",
      tuitionFee: 61000,
      otherFee: 0,
    },
    STD0000002: {
      label: "Vijayadashami 2027-28 — II Std",
      tuitionFee: 61000,
      otherFee: 0,
    },
    STD0000003: {
      label: "Vijayadashami 2027-28 — III Std",
      tuitionFee: 61000,
      otherFee: 0,
    },
    STD0000004: {
      label: "Vijayadashami 2027-28 — IV Std",
      tuitionFee: 61000,
      otherFee: 0,
    },
    STD0000005: {
      label: "Vijayadashami 2027-28 — V Std",
      tuitionFee: 61000,
      otherFee: 0,
    },
    STD0000006: {
      label: "Vijayadashami 2027-28 — VI Std",
      tuitionFee: 64000,
      otherFee: 0,
    },
    STD0000007: {
      label: "Vijayadashami 2027-28 — VII Std",
      tuitionFee: 64000,
      otherFee: 0,
    },
    STD0000008: {
      label: "Vijayadashami 2027-28 — VIII Std",
      tuitionFee: 64000,
      otherFee: 0,
    },
    STD0000009: {
      label: "Vijayadashami 2027-28 — IX Std",
      tuitionFee: 67100,
      otherFee: 0,
    },
  },
};

interface AppliedPreset {
  academicYear: string;
  programId: string;
  label: string;
  tuitionFee: number;
  otherFee: number;
}

function toInputDate(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const d = new Date(value as string | number | Date);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const formatCurrency = (n: number | string) => {
  const num = Number(n);
  if (!num || isNaN(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
};

const formatDate = (v: unknown) => {
  const s = toInputDate(v);
  if (!s) return "—";
  const d = new Date(s);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const round2 = (n: number) =>
  Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** Split `total` into `n` parts, rounded to 2dp, remainder on the last. */
const splitEvenly = (total: number, n: number): number[] => {
  if (n <= 0) return [];
  const safeTotal = round2(Math.max(total, 0));
  const per = Math.floor((safeTotal / n) * 100) / 100;
  const parts = Array.from({ length: n }, () => per);
  const remainder = round2(safeTotal - per * n);
  if (remainder > 0.001) parts[n - 1] = round2(parts[n - 1] + remainder);
  return parts;
};

interface InstallmentView {
  paymentOptionId: string;
  optionName: string;
  optionType: "full_payment" | "installment";
  number: number;
  amount: number;
  tuitionFee: number;
  otherFee: number;
  tuitionConcession: number;
  otherFeeConcession: number;
  dueDate: string;
  status?: string;
  paidAmount?: number;
  existingApplied: number;
  applied: number;
  totalApplied: number;
  remaining: number;
  isPaid: boolean;
  isFullyCovered: boolean;
}

interface NormalizedInstallment {
  number: number;
  amount: number;
  tuitionFee: number;
  otherFee: number;
  payableAmount?: number;
  dueDate: string;
  status?: string;
  paidAmount?: number;
  paidDate?: string | null;
  paymentId?: string | null;
  concessionPercentage?: number;
  tuitionConcession?: number;
  otherFeeConcession?: number;
  appliedNow?: number;
}

interface NormalizedOption {
  paymentOptionId: string;
  name: string;
  type: "full_payment" | "installment";
  installments: NormalizedInstallment[];
}

interface StudentInfo {
  _id?: string;
  firstname?: string;
  lastname?: string;
  studentId?: string;
  instituteId?: string;
  programId?: string;
  year?: string | number;
  academicYear?: string;
}

/** Used to tell whether any installment amount differs from what was loaded. */
const amountSignature = (list: NormalizedInstallment[]) =>
  list
    .map((i) => `${round2(Number(i.tuitionFee || 0))}+${round2(Number(i.otherFee || 0))}`)
    .join("|");

const getOriginalPayable = (inst: NormalizedInstallment): number => {
  const instTuition = Number(inst.tuitionFee || 0);
  const instOther = Number(inst.otherFee || 0);
  const instConcPct = Number(inst.concessionPercentage || 0);
  const instTuitionConc = Number(
    inst.tuitionConcession ?? (instTuition * instConcPct) / 100
  );

  const stored = Number(
    inst.payableAmount ?? instTuition - instTuitionConc + instOther
  );

  const appliedBefore =
    inst.status === "paid" ? 0 : Number(inst.appliedNow || 0);

  return round2(stored + appliedBefore);
};

const rebuildInstallment = (
  inst: NormalizedInstallment,
  tuitionFee: number,
  otherFee: number,
  concPct: number
): NormalizedInstallment => {
  const tuitionConcession = round2((tuitionFee * concPct) / 100);
  const originalPayable = round2(tuitionFee - tuitionConcession + otherFee);
  const appliedNow = Number(inst.appliedNow || 0);
  const isPaid = inst.status === "paid";

  return {
    ...inst,
    tuitionFee,
    otherFee,
    concessionPercentage: concPct,
    tuitionConcession,
    otherFeeConcession: 0,
    payableAmount: isPaid
      ? originalPayable
      : round2(Math.max(originalPayable - appliedNow, 0)),
  };
};

/** Re-split an installment plan evenly so it has `target` installments. */
const padInstallments = (
  list: NormalizedInstallment[],
  target: number,
  fallbackConcPct: number
): NormalizedInstallment[] => {
  if (list.length === 0 || list.length >= target) return list;
  if (list.some((i) => i.status === "paid")) return list;

  const totalTuition = list.reduce((s, i) => s + Number(i.tuitionFee || 0), 0);
  const totalOther = list.reduce((s, i) => s + Number(i.otherFee || 0), 0);
  const concPct = Number(list[0]?.concessionPercentage ?? fallbackConcPct);

  const tuitionParts = splitEvenly(totalTuition, target);
  const otherParts = splitEvenly(totalOther, target);

  const result = list.map((inst, idx) =>
    rebuildInstallment(inst, tuitionParts[idx], otherParts[idx], concPct)
  );

  const lastDue = list[list.length - 1]?.dueDate;
  let nextNumber = Math.max(0, ...list.map((i) => i.number));
  for (let idx = list.length; idx < target; idx++) {
    nextNumber += 1;
    const t = tuitionParts[idx];
    const o = otherParts[idx];
    const conc = round2((t * concPct) / 100);
    result.push({
      number: nextNumber,
      amount: 0,
      tuitionFee: t,
      otherFee: o,
      concessionPercentage: concPct,
      tuitionConcession: conc,
      otherFeeConcession: 0,
      payableAmount: round2(t - conc + o),
      appliedNow: 0,
      dueDate: lastDue || new Date().toISOString(),
      status: "pending",
      paidAmount: 0,
    } as NormalizedInstallment);
  }
  return result;
};

/** Number input that lets the user clear and retype freely. */
function AmountInput({
  value,
  onChange,
  disabled,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled?: boolean;
  label: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="number"
      min="0"
      step="0.01"
      aria-label={label}
      value={draft ?? String(value)}
      disabled={disabled}
      onChange={(e) => {
        setDraft(e.target.value);
        onChange(round2(Math.max(Number(e.target.value) || 0, 0)));
      }}
      onBlur={() => setDraft(null)}
      onWheel={(e) => e.currentTarget.blur()}
      onKeyDown={(e) => {
        // Enter must not submit the form halfway through editing
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className="w-full border border-gray-300 rounded px-2 py-1 text-right text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:opacity-60 disabled:cursor-not-allowed"
    />
  );
}

export default function GivenAmountDialog({
  open,
  studentId,
  programId,
  onClose,
  onSuccess,
}: GivenAmountDialogProps) {
  const [year, setYear] = useState("");
  const [entries, setEntries] = useState<Entry[]>([
    { date: "", amount: "", description: "" },
  ]);
  const [entriesEnabled, setEntriesEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  const [existingFees, setExistingFees] = useState<PaidFeeRecord[]>([]);
  const [yearFeeData, setYearFeeData] = useState<YearFeePayload[]>([]);
  const [yearOptions, setYearOptions] = useState<YearOption[]>([]);
  const [academicYear, setAcademicYear] = useState<string | null>(null);

  const [student, setStudent] = useState<StudentInfo | null>(null);

  const [concessionMeta, setConcessionMeta] = useState<{
    paymentOptionId: string | null;
    paymentMode: "full_payment" | "installment" | null;
    allowedInstallmentCount: number;
  }>({
    paymentOptionId: null,
    paymentMode: null,
    allowedInstallmentCount: DEFAULT_INSTALLMENT_COUNT,
  });

  // null = the user has not chosen yet (nothing is pre-selected)
  const [userOptionType, setUserOptionType] = useState<
    "full_payment" | "installment" | null
  >(null);

  const [workingInstallments, setWorkingInstallments] = useState<
    NormalizedInstallment[]
  >([]);

  const [appliedPreset, setAppliedPreset] = useState<AppliedPreset | null>(
    null
  );

  // true once the user types an amount: year totals then follow the installments
  const [manualEdit, setManualEdit] = useState(false);
  const [editReason, setEditReason] = useState("");
  const [originalAmounts, setOriginalAmounts] = useState("");

  const existingForYear = existingFees.find(
    (f) => Number(f.year) === Number(year)
  );
  const isEditing = !!existingForYear;

  const selectedYearData = yearFeeData.find(
    (y) => Number(y.year) === Number(year)
  );
  const hasSnapshot = selectedYearData?.source === "studentFeeStructure";

  useEffect(() => {
    if (!open) return;

    setYear("");
    setEntries([{ date: "", amount: "", description: "" }]);
    setEntriesEnabled(false);
    setExistingFees([]);
    setYearFeeData([]);
    setYearOptions([]);
    setAcademicYear(null);
    setStudent(null);
    setWorkingInstallments([]);
    setAppliedPreset(null);
    setConcessionMeta({
      paymentOptionId: null,
      paymentMode: null,
      allowedInstallmentCount: DEFAULT_INSTALLMENT_COUNT,
    });
    setUserOptionType(null);

    if (studentId) loadData(studentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, studentId]);

  const loadData = async (sid: string) => {
    try {
      setFetching(true);
      const res = await getPaidFeesRequest(sid);
      if (res.success) {
        setExistingFees(res.data.paidFees || []);
        setYearOptions(res.data.yearOptions || []);
        setYearFeeData(res.data.years || []);
        setAcademicYear(res.data.student?.academicYear ?? null);

        if (res.data.student) {
          setStudent({
            _id: res.data.student._id,
            firstname: res.data.student.firstname,
            lastname: res.data.student.lastname,
            studentId: res.data.student.studentId,
            instituteId: res.data.student.instituteId,
            programId: res.data.student.programId,
            year: res.data.student.year,
            academicYear: res.data.student.academicYear,
          });

          const defaultYear = res.data.student.year;
          if (defaultYear != null && String(defaultYear) !== "") {
            setYear(String(defaultYear));
          }
        }

        const fc = (res.data as any).feeConcession;
        if (fc) {
          const mode =
            (fc.paymentMode as "full_payment" | "installment" | null) ?? null;

          setConcessionMeta({
            paymentOptionId: fc.paymentOptionId ?? null,
            paymentMode: mode,
            allowedInstallmentCount:
              Number(fc.allowedInstallmentCount ?? DEFAULT_INSTALLMENT_COUNT) ||
              DEFAULT_INSTALLMENT_COUNT,
          });
        }
      }
    } catch (err: any) {
      console.error("Failed to load existing fees:", err.message);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (!year) return;

    const snapshotYear = yearFeeData.find(
      (y) =>
        Number(y.year) === Number(year) && y.source === "studentFeeStructure"
    );

    const snapshotGivenEntries = (snapshotYear as any)?.givenEntries;

    if (
      Array.isArray(snapshotGivenEntries) &&
      snapshotGivenEntries.length > 0
    ) {
      setEntries(
        snapshotGivenEntries.map((e: any) => ({
          date: toInputDate(e.date),
          amount: String(e.amount ?? ""),
          description: e.description ?? "",
        }))
      );
      setEntriesEnabled(true);
      return;
    }

    const match = existingFees.find((f) => Number(f.year) === Number(year));

    if (match && match.entries?.length) {
      setEntries(
        match.entries.map((e) => ({
          date: toInputDate(e.date),
          amount: String(e.amount ?? ""),
          description: e.description ?? "",
        }))
      );
      setEntriesEnabled(true);
    } else {
      setEntries([{ date: "", amount: "", description: "" }]);
    }
  }, [year, existingFees, yearFeeData]);

  const totalGivenAmount = useMemo(() => {
    if (!entriesEnabled) return 0;
    return entries.reduce((sum, e) => {
      const n = Number(e.amount);
      return sum + (isNaN(n) ? 0 : n);
    }, 0);
  }, [entries, entriesEnabled]);

  const tuitionFeeYear = selectedYearData
    ? Number(selectedYearData.tuitionFee || 0)
    : 0;
  const otherFeeYear = selectedYearData
    ? Number(selectedYearData.otherFee || 0)
    : 0;

  const concessionPercentage = selectedYearData
    ? Number(selectedYearData.concessionPercentage || 0)
    : 0;

  const tuitionConcessionYear = selectedYearData
    ? Number(selectedYearData.tuitionConcession || 0) ||
      round2((tuitionFeeYear * concessionPercentage) / 100)
    : 0;

  const discountedTuitionYear = round2(
    tuitionFeeYear - tuitionConcessionYear
  );

  /* ── Institute gate ── */
  const isVijayInstitute =
    student?.instituteId === VIJAY_DASHAMI_INSTITUTE_ID;

  /* ── Preset resolution: (academicYear × programId) ── */

  /** AY used to look up the preset. Stable once a preset is applied. */
  const effectiveAcademicYear = appliedPreset
    ? appliedPreset.academicYear
    : selectedYearData?.academicYear || academicYear || undefined;

  /** Program ID used to look up the preset. */
  const effectiveProgramId =
    student?.programId || programId || selectedYearData?.courseId || null;

  /** The preset for (AY, programId), or null if not configured. */
  const activePresetDefinition = useMemo(() => {
    if (!effectiveAcademicYear || !effectiveProgramId) return null;
    const byYear = VIJAY_DASHAMI_PRESETS[effectiveAcademicYear];
    if (!byYear) return null;
    return byProgramLookup(byYear, effectiveProgramId);
  }, [effectiveAcademicYear, effectiveProgramId]);

  /* ── Effective pools (respect the applied preset) ── */

  const sumOf = (key: "tuitionFee" | "otherFee" | "tuitionConcession") =>
    round2(workingInstallments.reduce((s, i) => s + Number(i[key] || 0), 0));

  const effectiveTuitionFee = manualEdit
    ? sumOf("tuitionFee")
    : appliedPreset
    ? appliedPreset.tuitionFee
    : tuitionFeeYear;

  const effectiveOtherFee = manualEdit
    ? sumOf("otherFee")
    : appliedPreset
    ? appliedPreset.otherFee
    : otherFeeYear;

  const effectiveBaseTotal = round2(
    effectiveTuitionFee + effectiveOtherFee
  );

  const effectiveTuitionConcession = manualEdit
    ? sumOf("tuitionConcession")
    : appliedPreset
    ? round2((appliedPreset.tuitionFee * concessionPercentage) / 100)
    : tuitionConcessionYear;

  const effectiveDiscountedTuition = round2(
    effectiveTuitionFee - effectiveTuitionConcession
  );

  const effectiveDiscountedTotal = round2(
    effectiveDiscountedTuition + effectiveOtherFee
  );

  /* ── Normalize available payment options ── */

  const availableOptions: NormalizedOption[] = (() => {
    if (!selectedYearData) return [];

    if (hasSnapshot && selectedYearData.paymentOption) {
      return [selectedYearData.paymentOption as NormalizedOption];
    }

    const opts = (selectedYearData.paymentOptions || []) as NormalizedOption[];
    return opts;
  })();

  const hasFullOption = availableOptions.some(
    (o) => o.type === "full_payment"
  );
  const hasInstallmentOption = availableOptions.some(
    (o) => o.type === "installment"
  );

  // An already-saved plan (snapshot) keeps its type; otherwise the user must pick.
  const selectedOptionType: "full_payment" | "installment" | null =
    userOptionType ??
    (hasSnapshot ? availableOptions[0]?.type ?? null : null);

  const baseOption: NormalizedOption | null = selectedOptionType
    ? availableOptions.find((o) => o.type === selectedOptionType) || null
    : null;

  // Forget the previous choice when another year is selected
  useEffect(() => {
    setUserOptionType(null);
  }, [year]);

  const seedKey = useMemo(() => {
    if (!baseOption) return "";
    return [
      year,
      selectedOptionType,
      selectedYearData?.source ?? "",
      baseOption.paymentOptionId,
      baseOption.installments
        .map(
          (i) =>
            `${i.number}:${i.tuitionFee}:${i.otherFee}:${i.appliedNow ?? 0}:${
              i.status ?? ""
            }`
        )
        .join("|"),
    ].join("::");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, selectedOptionType, selectedYearData, baseOption]);

  useEffect(() => {
    setAppliedPreset(null);
    setManualEdit(false);
    setEditReason("");
    setOriginalAmounts("");

    if (!baseOption) {
      setWorkingInstallments([]);
      return;
    }
    let seeded = baseOption.installments.map((i) => ({ ...i }));
    if (baseOption.type === "installment" && !hasSnapshot) {
      seeded = padInstallments(
        seeded,
        Math.min(
          concessionMeta.allowedInstallmentCount || DEFAULT_INSTALLMENT_COUNT,
          MAX_INSTALLMENTS
        ),
        concessionPercentage
      );
    }
    setWorkingInstallments(seeded);
    setOriginalAmounts(amountSignature(seeded));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedKey]);

  const activeOption: NormalizedOption | null = useMemo(() => {
    if (!baseOption) return null;
    if (workingInstallments.length === 0) return baseOption;
    return { ...baseOption, installments: workingInstallments };
  }, [baseOption, workingInstallments]);

  const planLocked = useMemo(
    () => workingInstallments.some((i) => i.status === "paid"),
    [workingInstallments]
  );

  const allPaid = useMemo(
    () =>
      workingInstallments.length > 0 &&
      workingInstallments.every((i) => i.status === "paid"),
    [workingInstallments]
  );

  const canAddInstallment =
    !!activeOption &&
    activeOption.type === "installment" &&
    !planLocked &&
    workingInstallments.length > 0 &&
    workingInstallments.length < MAX_INSTALLMENTS;

  const canRemoveInstallment =
    !!activeOption &&
    activeOption.type === "installment" &&
    !planLocked &&
    workingInstallments.length > 1;

  const canApplyVijayPreset =
    !!activeOption &&
    isVijayInstitute &&
    !!activePresetDefinition &&
    !planLocked &&
    !allPaid &&
    workingInstallments.length > 0 &&
    !loading &&
    !fetching;

  /* ── Pool totals ── */

  const workingTuitionPool = useMemo(
    () =>
      round2(
        workingInstallments.reduce(
          (s, i) => s + Number(i.tuitionFee || 0),
          0
        )
      ),
    [workingInstallments]
  );

  const workingOtherPool = useMemo(
    () =>
      round2(
        workingInstallments.reduce((s, i) => s + Number(i.otherFee || 0), 0)
      ),
    [workingInstallments]
  );

  const yearTotalPayable = useMemo(() => {
    if (activeOption && activeOption.installments.length > 0) {
      const sum = activeOption.installments.reduce(
        (s, inst) => s + getOriginalPayable(inst),
        0
      );
      if (sum > 0) return round2(sum);
    }
    return round2(Math.max(effectiveDiscountedTotal, 0));
  }, [activeOption, effectiveDiscountedTotal]);

  /* ── Build installment views ── */

  const installmentViews: InstallmentView[] = useMemo(() => {
    if (!activeOption) return [];

    const alreadyAllocated = activeOption.installments.reduce(
      (s, inst) => s + Number(inst.appliedNow || 0),
      0
    );

    const unallocatedGiven = round2(
      Math.max(totalGivenAmount - alreadyAllocated, 0)
    );

    const base = activeOption.installments.map((inst) => {
      const instTuition = Number(inst.tuitionFee || 0);
      const instOther = Number(inst.otherFee || 0);
      const instConcPct = Number(
        inst.concessionPercentage ?? concessionPercentage
      );

      const instTuitionConc = round2(
        Number(inst.tuitionConcession ?? (instTuition * instConcPct) / 100)
      );
      const instOtherConc = 0;

      const payable = getOriginalPayable({
        ...inst,
        concessionPercentage: instConcPct,
      });

      const alreadyPaid = Number(inst.paidAmount || 0);
      const isPaid = inst.status === "paid";
      const existingApplied = Number(inst.appliedNow || 0);

      const owed = isPaid
        ? 0
        : Math.max(payable - alreadyPaid - existingApplied, 0);

      return {
        inst,
        payable,
        instTuition,
        instOther,
        instTuitionConc,
        instOtherConc,
        alreadyPaid,
        isPaid,
        existingApplied,
        owed,
      };
    });

    const unpaid = base.filter((b) => !b.isPaid && b.owed > 0);

    const applyMap = new Map<number, number>();
    if (unpaid.length > 0 && unallocatedGiven > 0) {
      const per = unallocatedGiven / unpaid.length;
      const perRounded = Math.floor(per * 100) / 100;
      let leftover = round2(unallocatedGiven - perRounded * unpaid.length);

      unpaid.forEach((u) => {
        let applied = perRounded;
        if (leftover > 0.001) {
          applied = round2(applied + 0.01);
          leftover = round2(leftover - 0.01);
        }
        applied = Math.min(applied, u.owed);
        applyMap.set(u.inst.number, round2(applied));
      });
    }

    return base.map((b) => {
      const applied = applyMap.get(b.inst.number) ?? 0;
      const totalApplied = round2(b.existingApplied + applied);
      const remaining = b.isPaid ? 0 : Math.max(b.owed - applied, 0);

      return {
        paymentOptionId: activeOption.paymentOptionId,
        optionName: activeOption.name,
        optionType: activeOption.type,
        number: b.inst.number,
        amount: b.payable,
        tuitionFee: b.instTuition,
        otherFee: b.instOther,
        tuitionConcession: b.instTuitionConc,
        otherFeeConcession: b.instOtherConc,
        dueDate: b.inst.dueDate,
        status: b.inst.status,
        paidAmount: b.alreadyPaid,
        existingApplied: b.existingApplied,
        applied,
        totalApplied,
        remaining,
        isPaid: b.isPaid,
        isFullyCovered: !b.isPaid && remaining === 0 && b.owed > 0,
      };
    });
  }, [activeOption, totalGivenAmount, concessionPercentage]);

  const coveredCount = installmentViews.filter(
    (i) => i.isFullyCovered || i.isPaid
  ).length;
  const totalInstallments = installmentViews.length;

  /* ── Amount editing ── */

  const amountsChanged =
    !!originalAmounts &&
    workingInstallments.length > 0 &&
    amountSignature(workingInstallments) !== originalAmounts;

  const priced = (
    inst: NormalizedInstallment,
    tuitionFee: number,
    otherFee: number
  ) =>
    rebuildInstallment(
      inst,
      tuitionFee,
      otherFee,
      Number(inst.concessionPercentage ?? concessionPercentage)
    );

  const updateInstallmentFee = (
    number: number,
    key: "tuitionFee" | "otherFee",
    value: number
  ) => {
    setManualEdit(true);
    setWorkingInstallments((prev) =>
      prev.map((i) => {
        if (i.number !== number || i.status === "paid") return i;
        const next = { ...i, [key]: value };
        return priced(i, Number(next.tuitionFee), Number(next.otherFee));
      })
    );
  };

  /** Editing a year total splits it over the unpaid installments. */
  const updateYearFee = (key: "tuitionFee" | "otherFee", value: number) => {
    setManualEdit(true);
    setWorkingInstallments((prev) => {
      const unpaid = prev.filter((i) => i.status !== "paid");
      const paidSum = prev
        .filter((i) => i.status === "paid")
        .reduce((s, i) => s + Number(i[key] || 0), 0);
      const parts = splitEvenly(value - paidSum, unpaid.length);

      let p = 0;
      return prev.map((i) => {
        if (i.status === "paid") return i;
        const next = { ...i, [key]: parts[p++] };
        return priced(i, Number(next.tuitionFee), Number(next.otherFee));
      });
    });
  };

  /* ── Installment add / remove ── */

  const addInstallment = () => {
    if (!activeOption || workingInstallments.length === 0) return;

    if (workingInstallments.length >= MAX_INSTALLMENTS) {
      toast.error(`Maximum ${MAX_INSTALLMENTS} installments allowed`);
      return;
    }

    if (planLocked) {
      toast.error("Cannot add installments after a payment is made");
      return;
    }

    const current = workingInstallments;
    const totalTuition = current.reduce(
      (s, i) => s + Number(i.tuitionFee || 0),
      0
    );
    const totalOther = current.reduce(
      (s, i) => s + Number(i.otherFee || 0),
      0
    );
    const concPct = Number(
      current[0]?.concessionPercentage ?? concessionPercentage
    );

    const nextCount = current.length + 1;
    const tuitionParts = splitEvenly(totalTuition, nextCount);
    const otherParts = splitEvenly(totalOther, nextCount);

    const rebuilt = current.map((inst, idx) =>
      rebuildInstallment(inst, tuitionParts[idx], otherParts[idx], concPct)
    );

    const nextNumber = Math.max(0, ...current.map((i) => i.number)) + 1;
    const newTuition = tuitionParts[nextCount - 1];
    const newOther = otherParts[nextCount - 1];
    const newConcession = round2((newTuition * concPct) / 100);
    const newOriginalPayable = round2(
      newTuition - newConcession + newOther
    );

    const newInst: NormalizedInstallment = {
      number: nextNumber,
      amount: 0,
      tuitionFee: newTuition,
      otherFee: newOther,
      concessionPercentage: concPct,
      tuitionConcession: newConcession,
      otherFeeConcession: 0,
      payableAmount: newOriginalPayable,
      appliedNow: 0,
      dueDate: new Date().toISOString(),
      status: "pending",
      paidAmount: 0,
    };

    setWorkingInstallments([...rebuilt, newInst]);
  };

  const removeInstallment = (number: number) => {
    if (workingInstallments.length <= 1) return;

    if (planLocked) {
      toast.error("Cannot remove installments after a payment is made");
      return;
    }

    const target = workingInstallments.find((i) => i.number === number);
    if (!target) return;

    const remaining = workingInstallments.filter(
      (i) => i.number !== number
    );

    const totalTuition = workingInstallments.reduce(
      (s, i) => s + Number(i.tuitionFee || 0),
      0
    );
    const totalOther = workingInstallments.reduce(
      (s, i) => s + Number(i.otherFee || 0),
      0
    );
    const concPct = Number(
      remaining[0]?.concessionPercentage ?? concessionPercentage
    );

    const tuitionParts = splitEvenly(totalTuition, remaining.length);
    const otherParts = splitEvenly(totalOther, remaining.length);

    const rebuilt = remaining.map((inst, idx) =>
      rebuildInstallment(inst, tuitionParts[idx], otherParts[idx], concPct)
    );

    setWorkingInstallments(rebuilt);
  };

  const updateInstallmentDueDate = (number: number, dueDate: string) => {
    setWorkingInstallments((prev) =>
      prev.map((i) => (i.number === number ? { ...i, dueDate } : i))
    );
  };

  /* ── Apply Vijayadashami preset (AY × program) ── */

  const applyVijayDashami = () => {
    if (!isVijayInstitute) {
      toast.error("Vijayadashami preset is not available for this institute");
      return;
    }

    if (!effectiveAcademicYear || !effectiveProgramId) {
      toast.error(
        `Cannot resolve preset: missing ${
          !effectiveAcademicYear ? "academic year" : "program ID"
        }`
      );
      return;
    }

    const byYear = VIJAY_DASHAMI_PRESETS[effectiveAcademicYear];
    const preset = byYear
      ? byProgramLookup(byYear, effectiveProgramId)
      : null;

    if (!preset) {
      toast.error(
        `No Vijayadashami preset configured for AY ${effectiveAcademicYear} • program ${effectiveProgramId}`
      );
      return;
    }

    if (!activeOption || workingInstallments.length === 0) {
      toast.error("No installments to apply the preset to");
      return;
    }

    if (planLocked) {
      toast.error("Cannot change fees after a payment is made");
      return;
    }

    if (allPaid) {
      toast.error("All installments are already paid — nothing to change");
      return;
    }

    const concPct = Number(
      workingInstallments[0]?.concessionPercentage ?? concessionPercentage
    );

    const count = workingInstallments.length;
    const tuitionParts = splitEvenly(preset.tuitionFee, count);
    const otherParts = splitEvenly(preset.otherFee, count);

    const rebuilt = workingInstallments.map((inst, idx) =>
      rebuildInstallment(inst, tuitionParts[idx], otherParts[idx], concPct)
    );

    setWorkingInstallments(rebuilt);
    setManualEdit(false);
    setEditReason((v) => v || preset.label);
    setAppliedPreset({
      academicYear: effectiveAcademicYear,
      programId: effectiveProgramId,
      label: preset.label,
      tuitionFee: preset.tuitionFee,
      otherFee: preset.otherFee,
    });

    toast.success(
      `${preset.label} fee structure applied (AY ${effectiveAcademicYear})`
    );
  };

  /* ── Entry handlers ── */

  const addEntry = () =>
    setEntries((prev) => [...prev, { date: "", amount: "", description: "" }]);

  const removeEntry = (i: number) =>
    setEntries((prev) => prev.filter((_, idx) => idx !== i));

  const updateEntry = (i: number, field: keyof Entry, value: string) =>
    setEntries((prev) =>
      prev.map((e, idx) => (idx === i ? { ...e, [field]: value } : e))
    );

  /* ── Submit ── */

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (allPaid) {
      toast.error("All installments are paid — fee structure is locked");
      return;
    }

    if (!studentId) return toast.error("Student not selected");
    if (!year) return toast.error("Please select year");

    if (!selectedOptionType) {
      return toast.error("Please select Full Payment or Installment");
    }

    if (!activeOption) {
      return toast.error("Payment option not available");
    }

    let givenEntriesPayload: {
      date: string;
      amount: number;
      description: string;
    }[] = [];

    if (entriesEnabled) {
      if (entries.length === 0) {
        return toast.error("Please add at least one entry");
      }

      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (!entry.date) {
          return toast.error(`Entry ${i + 1}: Date is required`);
        }
        const amt = Number(entry.amount);
        if (!entry.amount || isNaN(amt) || amt <= 0) {
          return toast.error(`Entry ${i + 1}: Amount is required`);
        }
      }

      givenEntriesPayload = entries
        .filter((e) => Number(e.amount) > 0)
        .map((e) => ({
          date: e.date,
          amount: Number(e.amount),
          description: e.description.trim(),
        }));
    }

    const yearPool = round2(effectiveTuitionFee + effectiveOtherFee);
    const splitTotal = round2(workingTuitionPool + workingOtherPool);
    if (Math.abs(splitTotal - yearPool) > 0.01) {
      return toast.error(
        `Installment split (${formatCurrency(
          splitTotal
        )}) must equal the year total (${formatCurrency(yearPool)})`
      );
    }

    for (let i = 0; i < workingInstallments.length; i++) {
      if (!workingInstallments[i].dueDate) {
        return toast.error(
          `Installment #${workingInstallments[i].number}: Due date is required`
        );
      }
    }

    if (amountsChanged) {
      // a new amount cannot be lower than what is already paid / given
      const tooLow = workingInstallments.find((i) => {
        if (i.status === "paid") return false;
        const due =
          Number(i.tuitionFee || 0) -
          Number(i.tuitionConcession || 0) +
          Number(i.otherFee || 0);
        const received = Number(i.paidAmount || 0) + Number(i.appliedNow || 0);
        return due + 0.01 < received;
      });
      if (tooLow) {
        return toast.error(
          `Installment #${tooLow.number}: amount is less than what is already paid`
        );
      }
      if (!editReason.trim()) {
        return toast.error("Please enter the reason for editing the amount");
      }
    }

    const instituteId = student?.instituteId;
    const resolvedProgramId =
      programId || student?.programId || selectedYearData?.courseId;

    if (!instituteId) {
      return toast.error("Institute id missing");
    }
    if (!resolvedProgramId) {
      return toast.error("Program id missing");
    }

    try {
      setLoading(true);

      const installments = activeOption.installments.map((inst, idx) => {
        const view = installmentViews[idx];
        const originalPayable = view?.amount ?? getOriginalPayable(inst);
        const alreadyPaid = Number(inst.paidAmount || 0);
        const isPaid = inst.status === "paid";

        const existingApplied = Number(inst.appliedNow || 0);
        const newApplied = view?.applied ?? 0;
        const totalApplied = round2(existingApplied + newApplied);

        const reducedPayable = isPaid
          ? originalPayable
          : round2(Math.max(originalPayable - totalApplied, 0));

        const instPayload: {
          number: number;
          amount: number;
          tuitionFee: number;
          otherFee: number;
          dueDate: string;
          status?: string;
          paidAmount?: number;
          paidDate?: string | null;
          paymentId?: string | null;
          concessionPercentage?: number;
          tuitionConcession?: number;
          otherFeeConcession?: number;
          payableAmount?: number;
          appliedNow?: number;
        } = {
          number: idx + 1,
          amount: amountsChanged
            ? round2(Number(inst.tuitionFee || 0) + Number(inst.otherFee || 0))
            : Number(inst.amount || 0),
          tuitionFee: Number(inst.tuitionFee || 0),
          otherFee: Number(inst.otherFee || 0),
          dueDate: inst.dueDate,
          status: isPaid ? "paid" : "pending",
          paidAmount: alreadyPaid,
          concessionPercentage: Number(
            inst.concessionPercentage ?? concessionPercentage
          ),
          tuitionConcession: Number(
            view?.tuitionConcession ?? inst.tuitionConcession ?? 0
          ),
          otherFeeConcession: 0,
          payableAmount: reducedPayable,
          appliedNow: totalApplied,
        };

        if (isPaid && inst.paidDate) {
          instPayload.paidDate = inst.paidDate;
        }
        if (isPaid && inst.paymentId) {
          instPayload.paymentId = inst.paymentId;
        }

        return instPayload;
      });

      const paymentOptionPayload: UpsertStudentFeeStructurePayload["paymentOption"] =
        {
          paymentOptionId: activeOption.paymentOptionId,
          type: activeOption.type,
          name: activeOption.name,
          installments,
        };

      const payload: UpsertStudentFeeStructurePayload = {
        studentId,
        programId: resolvedProgramId,
        instituteId,
        year: Number(year),
        academicYear: effectiveAcademicYear,
        courseName: selectedYearData?.courseName || "",

        totalAmount: effectiveBaseTotal,
        tuitionFee: effectiveTuitionFee,
        otherFee: effectiveOtherFee,
        otherFeeDescription: selectedYearData?.otherFeeDescription || "",

        concessionPercentage,
        tuitionConcession: effectiveTuitionConcession,
        otherFeeConcession: 0,
        concessionAmount: effectiveTuitionConcession,
        concessionName: selectedYearData?.concessionName || "",
        appliedReferrals: selectedYearData?.appliedReferrals || [],

        paymentOption: paymentOptionPayload,

        givenAmount: entriesEnabled ? totalGivenAmount : 0,
        givenEntries: givenEntriesPayload,

        offer: !!appliedPreset,
        ...(amountsChanged
          ? { editReason: editReason.trim() }
          : {}),
      };

      console.log("🟢 Upsert Student Fee Structure Payload →", payload);

      const res = await upsertStudentFeeStructureRequest(payload);

      if (!res.success) {
        throw new Error(res.message || "Failed to save");
      }

      toast.success(
        res.message ||
          (isEditing
            ? "Given amount updated successfully"
            : "Given amount added successfully")
      );

      onSuccess?.();
      onClose();
    } catch (error: any) {
      console.error("Upsert failed:", error);
      toast.error(error?.message || "Failed to save given amount");
    } finally {
      setLoading(false);
    }
  };

  const studentName = student
    ? `${student.firstname ?? ""} ${student.lastname ?? ""}`.trim()
    : "";

  const splitMatches =
    Math.abs(
      round2(workingTuitionPool + workingOtherPool) -
        round2(effectiveTuitionFee + effectiveOtherFee)
    ) <= 0.01;

  const formDisabled = loading || allPaid;

  const isDueDateEditable = (inst: InstallmentView) =>
    !formDisabled && !planLocked && !inst.isPaid;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ duration: 0.2 }}
            className="bg-white w-full max-w-2xl rounded-xl shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  Fees Structure
                </h2>

                {studentName && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <User className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-xs font-medium text-gray-700">
                      {studentName}
                    </span>
                    {student?.studentId && (
                      <span className="text-[10px] text-gray-400">
                        • {student.studentId}
                      </span>
                    )}
                  </div>
                )}

                <p className="text-xs text-gray-500 mt-0.5">
                  {isEditing
                    ? `Editing existing entry for Year ${year}`
                    : "Add payment details for a specific year"}
                  {effectiveAcademicYear
                    ? ` • ${effectiveAcademicYear}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="p-1 rounded-md text-gray-500 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {/* Fully-paid lock banner */}
              {allPaid && (
                <div className="flex items-start gap-2 rounded-lg border border-green-300 bg-green-50 px-4 py-3">
                  <Lock className="w-4 h-4 text-green-700 mt-0.5 shrink-0" />
                  <div className="text-xs">
                    <p className="font-semibold text-green-800">
                      All installments are paid
                    </p>
                    <p className="text-green-700 mt-0.5">
                      This fee structure is locked. No further edits or saves
                      are allowed.
                    </p>
                  </div>
                </div>
              )}

              {/* Year */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Year <span className="text-red-500">*</span>
                </label>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  disabled={loading || fetching}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">
                    {fetching ? "Loading..." : "Select Year"}
                  </option>
                  {yearOptions.map((y) => (
                    <option key={y.value} value={y.value}>
                      {y.label}
                      {String(y.value) === String(student?.year)
                        ? "  •  (current)"
                        : ""}
                      {y.hasEntry ? "  •  (already added)" : ""}
                      {y.hasSnapshot && !y.hasEntry ? "  •  (snapshot)" : ""}
                    </option>
                  ))}
                </select>

                {year && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {isEditing && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                        <Pencil className="w-3 h-3" />
                        Editing existing entry
                      </span>
                    )}

                    {hasSnapshot && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        Student fee snapshot exists
                      </span>
                    )}

                    {appliedPreset && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full">
                        <Wallet className="w-3 h-3" />
                        {appliedPreset.label} applied
                        {" • "}AY {appliedPreset.academicYear}
                      </span>
                    )}

                    {concessionMeta.paymentOptionId && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full">
                        Concession Option: {concessionMeta.paymentOptionId}
                        {" • "}
                        {concessionMeta.paymentMode === "full_payment"
                          ? "Full Payment"
                          : `${concessionMeta.allowedInstallmentCount} installment${
                              concessionMeta.allowedInstallmentCount > 1
                                ? "s"
                                : ""
                            }`}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Fee Structure */}
              {selectedYearData && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-blue-900">
                    <Info className="w-4 h-4" />
                    {hasSnapshot
                      ? "Fee Structure (Snapshot)"
                      : "Fee Structure (Configuration)"}
                  </div>

                  {selectedYearData.appliedReferrals &&
                    selectedYearData.appliedReferrals.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-gray-600">
                          Applied Referrals:
                        </span>
                        {selectedYearData.appliedReferrals.map((r) => (
                          <span
                            key={r.referralId}
                            className="text-[10px] bg-green-100 text-green-800 border border-green-200 px-2 py-0.5 rounded-full"
                          >
                            {r.name} ({r.percentage}%)
                          </span>
                        ))}
                      </div>
                    )}

                  <div className="rounded-md border border-blue-200 bg-white p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-blue-900">
                        Fee Summary
                      </span>

                      {isVijayInstitute && (
                        <button
                          type="button"
                          onClick={applyVijayDashami}
                          disabled={!canApplyVijayPreset}
                          className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-[10px] font-medium text-purple-700 hover:bg-purple-100 disabled:opacity-50 disabled:cursor-not-allowed"
                          title={
                            activePresetDefinition
                              ? `Apply ${activePresetDefinition.label} (${formatCurrency(
                                  activePresetDefinition.tuitionFee
                                )} tuition + ${formatCurrency(
                                  activePresetDefinition.otherFee
                                )} other • AY ${effectiveAcademicYear}, program ${effectiveProgramId})`
                              : `No Vijayadashami preset for AY ${
                                  effectiveAcademicYear || "—"
                                } • program ${effectiveProgramId || "—"}`
                          }
                        >
                          <Wallet className="w-3 h-3" />
                          Apply Vijayadashami
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                      <span className="text-gray-500">Course</span>
                      <span className="font-medium">
                        {selectedYearData.courseName || "—"}
                      </span>

                      <span className="text-gray-600">Tuition Fee</span>
                      {activeOption ? (
                        <AmountInput
                          key={`tuition-${year}-${selectedOptionType}`}
                          label="Total tuition fee"
                          value={workingTuitionPool}
                          onChange={(v) => updateYearFee("tuitionFee", v)}
                          disabled={formDisabled}
                        />
                      ) : (
                        <span className="font-medium text-gray-800">
                          {formatCurrency(effectiveTuitionFee)}
                        </span>
                      )}

                      {effectiveTuitionConcession > 0 && (
                        <>
                          <span className="text-green-700 pl-3">
                            ↳ Concession ({concessionPercentage}%)
                          </span>
                          <span className="font-semibold text-green-700">
                            −{formatCurrency(effectiveTuitionConcession)}
                          </span>

                          <span className="text-gray-600 pl-3">
                            ↳ Tuition After Concession
                          </span>
                          <span className="font-semibold text-blue-800">
                            {formatCurrency(effectiveDiscountedTuition)}
                          </span>
                        </>
                      )}

                      <span className="text-gray-600 border-t border-gray-200 pt-1">
                        Other Fee
                      </span>
                      <div className="border-t border-gray-200 pt-1">
                        {activeOption ? (
                          <AmountInput
                            key={`other-${year}-${selectedOptionType}`}
                            label="Total other fee"
                            value={workingOtherPool}
                            onChange={(v) => updateYearFee("otherFee", v)}
                            disabled={formDisabled}
                          />
                        ) : (
                          <span className="font-medium text-gray-800">
                            {formatCurrency(effectiveOtherFee)}
                          </span>
                        )}
                      </div>

                      <span className="text-gray-500 border-t border-blue-200 pt-1">
                        Base Total
                      </span>
                      <span className="font-medium border-t border-blue-200 pt-1">
                        {formatCurrency(effectiveBaseTotal)}
                      </span>

                      <span className="text-blue-900 font-semibold border-t border-blue-200 pt-1">
                        Total Payable
                      </span>
                      <span className="font-bold text-blue-900 border-t border-blue-200 pt-1">
                        {formatCurrency(yearTotalPayable)}
                      </span>
                    </div>
                  </div>

                  {(hasFullOption || hasInstallmentOption) &&
                    availableOptions.length > 0 && (
                      <div className="pt-1">
                        <span className="block text-[11px] font-medium text-gray-600 mb-1.5">
                          Payment Option
                        </span>
                        <div className="inline-flex rounded-lg border border-blue-200 bg-white p-0.5 shadow-sm">
                          {hasFullOption && (
                            <button
                              type="button"
                              onClick={() =>
                                setUserOptionType("full_payment")
                              }
                              disabled={allPaid}
                              className={`px-4 py-1.5 text-xs font-medium rounded-md transition ${
                                selectedOptionType === "full_payment"
                                  ? "bg-blue-600 text-white shadow"
                                  : "text-gray-600 hover:bg-blue-50"
                              } disabled:opacity-50`}
                            >
                              Full Payment
                            </button>
                          )}
                          {hasInstallmentOption && (
                            <button
                              type="button"
                              onClick={() =>
                                setUserOptionType("installment")
                              }
                              disabled={allPaid}
                              className={`px-4 py-1.5 text-xs font-medium rounded-md transition ${
                                selectedOptionType === "installment"
                                  ? "bg-blue-600 text-white shadow"
                                  : "text-gray-600 hover:bg-blue-50"
                              } disabled:opacity-50`}
                            >
                              Installment
                            </button>
                          )}
                        </div>
                        {!selectedOptionType && (
                          <p className="mt-1 text-[11px] text-amber-600">
                            Please select Full Payment or Installment to continue.
                          </p>
                        )}
                        {activeOption && (
                          <p className="mt-1 text-[10px] text-gray-500">
                            {/* {activeOption.name} */}
                            {" • "}
                            {activeOption.installments.length} installment
                            {activeOption.installments.length > 1 ? "s" : ""}
                          </p>
                        )}
                      </div>
                    )}

                  {installmentViews.length > 0 && activeOption && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-blue-900">
                          {/* {activeOption.name} */}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-gray-500">
                            {totalInstallments} installment
                            {totalInstallments > 1 ? "s" : ""}
                            {coveredCount > 0 &&
                              ` • ${coveredCount} covered`}
                          </span>
                          {planLocked &&
                            activeOption.type === "installment" && (
                              <span className="text-[10px] text-gray-500 italic">
                                Locked — payment already made
                              </span>
                            )}
                          {canAddInstallment && (
                            <button
                              type="button"
                              onClick={addInstallment}
                              disabled={loading || fetching}
                              className="flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
                              title="Add another installment"
                            >
                              <Plus className="w-3 h-3" /> Add
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1 px-1 text-[10px]">
                        <span
                          className={
                            splitMatches
                              ? "text-gray-600"
                              : "text-red-600 font-semibold"
                          }
                        >
                          Split total:{" "}
                          <span className="font-semibold">
                            {formatCurrency(
                              round2(workingTuitionPool + workingOtherPool)
                            )}
                          </span>
                        </span>
                        <span className="text-gray-600">
                          Year total:{" "}
                          <span className="font-semibold">
                            {formatCurrency(
                              round2(
                                effectiveTuitionFee + effectiveOtherFee
                              )
                            )}
                          </span>
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {installmentViews.map((inst, idx) => (
                          <div
                            key={`${inst.number}-${idx}`}
                            className={`rounded-md border px-3 py-2 text-xs space-y-1.5 ${
                              inst.isPaid
                                ? "bg-green-50 border-green-200"
                                : inst.isFullyCovered
                                ? "bg-blue-50 border-blue-200"
                                : inst.totalApplied > 0
                                ? "bg-amber-50 border-amber-200"
                                : "bg-white border-gray-200"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex flex-col">
                                <span className="font-medium text-gray-800">
                                  #{inst.number}
                                  {inst.optionType === "full_payment"
                                    ? " (Full)"
                                    : ""}
                                </span>
                                <div className="flex items-center gap-1 mt-0.5">
                                  <span className="text-[10px] text-gray-500">
                                    Due
                                  </span>
                                  <input
                                    type="date"
                                    value={toInputDate(inst.dueDate)}
                                    onChange={(e) =>
                                      updateInstallmentDueDate(
                                        inst.number,
                                        e.target.value
                                      )
                                    }
                                    disabled={!isDueDateEditable(inst)}
                                    className="border border-gray-300 rounded px-1.5 py-0.5 text-[10px] bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-gray-100"
                                    title={
                                      inst.isPaid
                                        ? "Paid installment — date locked"
                                        : planLocked
                                        ? "Payment made — date locked"
                                        : "Edit due date"
                                    }
                                  />
                                </div>
                              </div>

                              <div className="flex items-center gap-3 text-right">
                                <div className="flex flex-col">
                                  <span className="text-[10px] text-gray-500">
                                    Payable
                                  </span>
                                  <span className="font-semibold text-gray-800">
                                    {formatCurrency(inst.amount)}
                                  </span>
                                </div>

                                {inst.isPaid ? (
                                  <span className="text-[10px] font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                                    PAID
                                  </span>
                                ) : inst.isFullyCovered ? (
                                  <span className="text-[10px] font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                                    COVERED
                                  </span>
                                ) : inst.totalApplied > 0 ? (
                                  <div className="flex flex-col">
                                    <span className="text-[10px] text-gray-500">
                                      Applied{" "}
                                      {formatCurrency(inst.totalApplied)}
                                    </span>
                                    <span className="font-semibold text-orange-600">
                                      Left {formatCurrency(inst.remaining)}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex flex-col">
                                    <span className="text-[10px] text-gray-500">
                                      Pending
                                    </span>
                                    <span className="font-medium text-gray-600">
                                      {formatCurrency(inst.remaining)}
                                    </span>
                                  </div>
                                )}

                                {canRemoveInstallment && !inst.isPaid && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeInstallment(inst.number)
                                    }
                                    disabled={loading}
                                    className="p-1 rounded text-red-500 hover:bg-red-50 disabled:opacity-50"
                                    title="Remove installment"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] border-t border-gray-200 pt-1.5 items-center">
                              <span className="text-gray-500">Tuition Fee</span>
                              <AmountInput
                                label={`Installment ${inst.number} tuition fee`}
                                value={inst.tuitionFee}
                                onChange={(v) =>
                                  updateInstallmentFee(inst.number, "tuitionFee", v)
                                }
                                disabled={formDisabled || inst.isPaid}
                              />

                              {inst.tuitionConcession > 0 && (
                                <>
                                  <span className="text-green-700 pl-2">
                                    ↳ Concession
                                  </span>
                                  <span className="text-right font-medium text-green-700">
                                    −{formatCurrency(inst.tuitionConcession)}
                                  </span>
                                </>
                              )}

                              <span className="text-gray-500">Other Fee</span>
                              <AmountInput
                                label={`Installment ${inst.number} other fee`}
                                value={inst.otherFee}
                                onChange={(v) =>
                                  updateInstallmentFee(inst.number, "otherFee", v)
                                }
                                disabled={formDisabled || inst.isPaid}
                              />

                              <span className="text-blue-900 font-semibold border-t border-gray-200 pt-0.5">
                                Payable
                              </span>
                              <span className="text-right font-semibold text-blue-900 border-t border-gray-200 pt-0.5">
                                {formatCurrency(inst.amount)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Reason for edit: opens only when an amount is changed */}
              {amountsChanged && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Reason for editing the amount{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    disabled={formDisabled}
                    rows={2}
                    maxLength={500}
                    placeholder="Explain why the amount is changed"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* Amount Details */}
              <div className="rounded-lg border border-gray-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Amount Details
                    </label>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Optional — turn on to record the given amount as dated
                      entries.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={entriesEnabled}
                    onClick={() => {
                      if (allPaid) return;
                      const next = !entriesEnabled;
                      setEntriesEnabled(next);
                      if (next && entries.length === 0) {
                        setEntries([
                          { date: "", amount: "", description: "" },
                        ]);
                      }
                    }}
                    disabled={formDisabled}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      entriesEnabled ? "bg-blue-600" : "bg-gray-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        entriesEnabled ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {entriesEnabled && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-500">
                        Entries <span className="text-red-500">*</span>
                      </span>
                      <button
                        type="button"
                        onClick={addEntry}
                        disabled={formDisabled}
                        className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add More
                      </button>
                    </div>

                    {entries.map((entry, index) => (
                      <div
                        key={index}
                        className="border border-gray-200 rounded-lg p-3 space-y-2 bg-gray-50"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-gray-500">
                            Entry {index + 1}
                          </span>
                          {entries.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeEntry(index)}
                              disabled={formDisabled}
                              className="p-1 rounded text-red-500 hover:bg-red-50 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-medium text-gray-500 mb-1">
                              Date <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="date"
                              value={entry.date}
                              onChange={(e) =>
                                updateEntry(index, "date", e.target.value)
                              }
                              disabled={formDisabled}
                              required
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-gray-500 mb-1">
                              Amount <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
                                ₹
                              </span>
                              <input
                                type="number"
                                min="1"
                                step="0.01"
                                value={entry.amount}
                                onChange={(e) =>
                                  updateEntry(
                                    index,
                                    "amount",
                                    e.target.value
                                  )
                                }
                                placeholder="Enter amount"
                                disabled={formDisabled}
                                required
                                className="w-full border border-gray-300 rounded-lg pl-8 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                              />
                            </div>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={entry.description}
                          onChange={(e) =>
                            updateEntry(index, "description", e.target.value)
                          }
                          placeholder="Enter description"
                          disabled={formDisabled}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        />
                      </div>
                    ))}

                    <div className="flex items-center justify-between px-4 py-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <span className="text-sm font-medium text-blue-800">
                        Total Given Amount
                      </span>
                      <span className="text-base font-semibold text-blue-900">
                        {formatCurrency(totalGivenAmount)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Buttons */}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || fetching || allPaid}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg flex items-center gap-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading
                    ? "Saving..."
                    : allPaid
                    ? "Locked"
                    : isEditing
                    ? "Update Amount"
                    : "Save Amount"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ───────── Internal helper (add at bottom or near top) ───────── */
function byProgramLookup(
  map: Record<string, { label: string; tuitionFee: number; otherFee: number }>,
  programId: string
) {
  return map[programId] ?? null;
}