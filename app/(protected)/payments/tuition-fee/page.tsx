"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  GraduationCap,
  Search,
  Settings,
  X,
  Receipt,
  CreditCard,
  FileDown,
  Loader2,
  Wallet,
  History,
  Layers,
  Plus,
  Pencil,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import { toast } from "react-toastify";
import { motion, AnimatePresence } from "framer-motion";

import { DataTable, Column } from "@/components/Tablecomponents";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";
import ExportModal from "@/components/ExportModal";
import ConfirmDialog from "@/components/ConfirmDialog";

import {
  getTuitionCollection,
  exportTuitionCollection,
  getTuitionPaymentHistory,
  exportTuitionPaymentHistory,
  getMyTuitionPermissions,
  getTuitionFilterOptions,
  TuitionFilterOptions,
  createManualTuitionPayment,
  updateManualTuitionPayment,
  deleteManualTuitionPayment,
  TuitionPermissions,
  TuitionCollectionRow,
  TuitionCollectionSummary,
  TuitionHistoryRow,
  TuitionHistorySummary,
  TuitionGateway,
  CollectionStatus,
} from "@/app/lib/request/paymentRequest";
import { getActiveInstitutions } from "@/app/lib/request/institutionRequest";
import { todayIST, toISTDateString } from "@/app/lib/istDate";

/* ============================================================
   Helpers
============================================================ */
const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n || 0);

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

const formatDay = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

const fullName = (
  s?: { firstname?: string; lastname?: string } | null
): string => (s ? `${s.firstname ?? ""} ${s.lastname ?? ""}`.trim() : "");

const GATEWAY_BADGE: Record<TuitionGateway, string> = {
  razorpay: "bg-blue-100 text-blue-700",
  instamojo: "bg-orange-100 text-orange-700",
  ccavenue: "bg-purple-100 text-purple-700",
  manual: "bg-amber-100 text-amber-800",
};

const STATUS_BADGE: Record<CollectionStatus, string> = {
  cleared: "bg-green-100 text-green-700",
  partial: "bg-yellow-100 text-yellow-800",
  pending: "bg-red-100 text-red-700",
};

const STATUS_LABEL: Record<CollectionStatus, string> = {
  cleared: "Cleared",
  partial: "Partial",
  pending: "Not Paid",
};

/* ----- column options ----- */
const COLLECTION_COLUMNS = [
  { key: "student", label: "Student" },
  { key: "course", label: "Course / Year" },
  { key: "option", label: "Payment Option" },
  { key: "net", label: "Total Tuition Amount" },
  { key: "online", label: "Paid Online" },
  { key: "manual", label: "Paid Manually" },
  { key: "entered", label: "Entered Amount" },
  { key: "balance", label: "Balance" },
  { key: "status", label: "Status" },
  { key: "actions", label: "Actions" },
] as const;

const HISTORY_COLUMNS = [
  { key: "student", label: "Student" },
  { key: "course", label: "Course / Year" },
  { key: "installment", label: "Installment" },
  { key: "gateway", label: "Mode" },
  { key: "amount", label: "Amount" },
  { key: "orderId", label: "Order ID" },
  { key: "paymentId", label: "Payment / Txn ID" },
  { key: "date", label: "Paid Date" },
  { key: "actions", label: "Actions" },
] as const;

type Visibility = Record<string, boolean>;
const allOn = (cols: readonly { key: string }[]): Visibility =>
  Object.fromEntries(cols.map((c) => [c.key, true]));

type TabKey = "collection" | "history";

/* ============================================================
   Page
============================================================ */
export default function TuitionFeePage() {
  const [tab, setTab] = useState<TabKey>("collection");

  /* ---------- shared filters ---------- */
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [academicYearTerm, setAcademicYearTerm] = useState("");
  const [programId, setProgramId] = useState("");
  const [filterOptions, setFilterOptions] = useState<TuitionFilterOptions>({
    academicYears: [],
    programs: [],
  });
  const [year, setYear] = useState("");
  const [limit, setLimit] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  /* ---------- tab specific filters ---------- */
  const [collectionStatus, setCollectionStatus] = useState<
    CollectionStatus | "due" | "all"
  >("all");
  const [gateway, setGateway] = useState<TuitionGateway | "online" | "all">(
    "all"
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  /* ---------- role & institutions ---------- */
  const [role, setRole] = useState("");
  const [selectedInstitution, setSelectedInstitution] = useState("all");
  const [institutions, setInstitutions] = useState<
    { value: string; label: string }[]
  >([]);

  /* ---------- data ---------- */
  const [collectionRows, setCollectionRows] = useState<TuitionCollectionRow[]>(
    []
  );
  const [historyRows, setHistoryRows] = useState<TuitionHistoryRow[]>([]);
  const [summary, setSummary] = useState<TuitionCollectionSummary | null>(null);
  const [historySummary, setHistorySummary] =
    useState<TuitionHistorySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEntries, setTotalEntries] = useState(0);

  /* ---------- dialogs ---------- */
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [collectionVisibility, setCollectionVisibility] = useState<Visibility>(
    allOn(COLLECTION_COLUMNS)
  );
  const [historyVisibility, setHistoryVisibility] = useState<Visibility>(
    allOn(HISTORY_COLUMNS)
  );
  const [detailRow, setDetailRow] = useState<TuitionCollectionRow | null>(null);
  const [detailPayment, setDetailPayment] = useState<TuitionHistoryRow | null>(
    null
  );

  /* ---------- permissions + CRUD dialogs ---------- */
  const [perm, setPerm] = useState<TuitionPermissions | null>(null);
  const [permLoading, setPermLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [addTarget, setAddTarget] = useState<TuitionCollectionRow | null>(null);
  const [editTarget, setEditTarget] = useState<TuitionHistoryRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TuitionHistoryRow | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  /* ---------- export ---------- */
  const [exportOpen, setExportOpen] = useState(false);
  const [exportData, setExportData] = useState<Record<string, unknown>[]>([]);
  const [exportLoading, setExportLoading] = useState(false);

  const instituteParam =
    role === "superadmin" && selectedInstitution !== "all"
      ? selectedInstitution
      : undefined;

  /* ============================================================
     Load permissions (enforced again by the backend on every call)
  ============================================================ */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await getMyTuitionPermissions();
        if (!cancelled) setPerm(p);
      } catch {
        if (!cancelled) setPerm(null);
      } finally {
        if (!cancelled) setPermLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ============================================================
     Debounce text inputs
  ============================================================ */
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setAcademicYearTerm(academicYear.trim());
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput, academicYear]);

  /* ============================================================
     Role from JWT
  ============================================================ */
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      setRole(payload?.role || "");
    } catch (e) {
      console.error("Failed to decode token", e);
    }
  }, []);

  /* ============================================================
     Institutions (superadmin)
  ============================================================ */
  useEffect(() => {
    if (role !== "superadmin") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await getActiveInstitutions();
        if (cancelled) return;
        setInstitutions(
          res.map((i: { instituteId: string; name: string }) => ({
            value: i.instituteId,
            label: i.name,
          }))
        );
      } catch {
        if (!cancelled) toast.error("Failed to load institutions");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role]);

  /* ============================================================
     Academic Year + Program dropdown options
  ============================================================ */
  useEffect(() => {
    if (permLoading || !perm?.view) return;
    let cancelled = false;
    (async () => {
      try {
        const opts = await getTuitionFilterOptions(instituteParam);
        if (!cancelled) setFilterOptions(opts);
      } catch {
        if (!cancelled) setFilterOptions({ academicYears: [], programs: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [permLoading, perm, instituteParam, reloadKey]);

  /* ============================================================
     Fetch data for the active tab
  ============================================================ */
  useEffect(() => {
    if (permLoading) return;
    if (!perm?.view) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        if (tab === "collection") {
          const res = await getTuitionCollection({
            page: currentPage,
            limit,
            search: searchTerm || undefined,
            academicYear: academicYearTerm || undefined,
            programId: programId || undefined,
            year: year || undefined,
            status: collectionStatus,
            instituteId: instituteParam,
          });
          if (cancelled) return;
          setCollectionRows(res.data ?? []);
          setSummary(res.summary ?? null);
          setTotalPages(res.pagination?.totalPages ?? 1);
          setTotalEntries(res.pagination?.total ?? 0);
        } else {
          const [hist, coll] = await Promise.all([
            getTuitionPaymentHistory({
              page: currentPage,
              limit,
              search: searchTerm || undefined,
              startDate: startDate || undefined,
              endDate: endDate || undefined,
              gateway,
              academicYear: academicYearTerm || undefined,
              programId: programId || undefined,
              year: year || undefined,
              status: "paid",
              instituteId: instituteParam,
            }),
            // totals (total tuition / entered / balance) for the cards
            getTuitionCollection({
              page: 1,
              limit: 1,
              academicYear: academicYearTerm || undefined,
              programId: programId || undefined,
              year: year || undefined,
              instituteId: instituteParam,
            }),
          ]);
          if (cancelled) return;
          setHistoryRows(hist.data ?? []);
          setHistorySummary(hist.summary ?? null);
          setSummary(coll.summary ?? null);
          setTotalPages(hist.pagination?.totalPages ?? 1);
          setTotalEntries(hist.pagination?.total ?? 0);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Failed to load data";
        setError(msg);
        toast.error(msg);
        setCollectionRows([]);
        setHistoryRows([]);
        setTotalPages(1);
        setTotalEntries(0);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    tab,
    currentPage,
    limit,
    searchTerm,
    academicYearTerm,
    programId,
    year,
    collectionStatus,
    gateway,
    startDate,
    endDate,
    instituteParam,
    perm,
    permLoading,
    reloadKey,
  ]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteManualTuitionPayment(deleteTarget._id);
      toast.success(res?.message || "Payment deleted");
      setDeleteTarget(null);
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const switchTab = (next: TabKey) => {
    if (next === tab) return;
    setTab(next);
    setCurrentPage(1);
    setTotalEntries(0);
    setTotalPages(1);
  };

  const resetFilters = useCallback(() => {
    setSearchInput("");
    setSearchTerm("");
    setAcademicYear("");
    setAcademicYearTerm("");
    setProgramId("");
    setYear("");
    setCollectionStatus("all");
    setGateway("all");
    setStartDate("");
    setEndDate("");
    setSelectedInstitution("all");
    setCurrentPage(1);
  }, []);

  /* ============================================================
     Export
  ============================================================ */
  const handleExport = useCallback(async () => {
    setExportLoading(true);
    try {
      if (tab === "collection") {
        const res = await exportTuitionCollection({
          search: searchTerm || undefined,
          academicYear: academicYearTerm || undefined,
          programId: programId || undefined,
          year: year || undefined,
          status: collectionStatus,
          instituteId: instituteParam,
        });
        if (!res.data?.length) {
          toast.info("No data to export");
          return;
        }
        const v = collectionVisibility;
        const rows = res.data.map((r) => {
          const o: Record<string, unknown> = {};
          if (v.student) {
            o.Student = fullName(r.student) || "-";
            o.StudentID = r.studentCode || r.student?.studentId || "-";
            o.Email = r.student?.email || "-";
            o.Mobile = r.student?.mobileNo || "-";
            if (role === "superadmin") {
              o.Institute = r.institute?.name || r.instituteId || "-";
            }
          }
          if (v.course) {
            o.Course = r.courseName;
            o.AcademicYear = r.academicYear || "-";
            o.Year = r.year;
          }
          if (v.option) o.PaymentOption = r.paymentOptionName || "-";
          if (v.net) {
            o.TuitionFee = r.tuitionFee;
            o.OtherFee = r.otherFee;
            o.Concession = r.tuitionConcession + r.otherFeeConcession;
            o.TotalTuitionAmount = r.netPayable;
          }
          if (v.online) o.PaidOnline = r.paidOnline;
          if (v.manual) o.PaidManually = r.paidManual;
          if (v.entered) o.EnteredAmount = r.enteredAmount;
          o.TotalCollected = r.collected;
          if (v.balance) o.Balance = r.balance;
          if (v.status) o.Status = STATUS_LABEL[r.collectionStatus];
          return o;
        });
        setExportData(rows);
      } else {
        const res = await exportTuitionPaymentHistory({
          search: searchTerm || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          gateway,
          status: "paid",
          academicYear: academicYearTerm || undefined,
          programId: programId || undefined,
          year: year || undefined,
          instituteId: instituteParam,
        });
        if (!res.data?.length) {
          toast.info("No data to export");
          return;
        }
        const v = historyVisibility;
        const rows = res.data.map((p) => {
          const o: Record<string, unknown> = {};
          if (v.student) {
            o.Student = fullName(p.student) || "-";
            o.StudentID = p.studentId;
            o.Email = p.student?.email || "-";
            o.Mobile = p.student?.mobileNo || "-";
            if (role === "superadmin") {
              o.Institute = p.institute?.name || p.instituteId || "-";
            }
          }
          if (v.course) {
            o.Course = p.courseName;
            o.AcademicYear = p.academicYear;
            o.Year = p.year;
          }
          if (v.installment) o.Installment = p.installmentNumber;
          if (v.gateway) o.Mode = p.isManual ? "Manual" : p.gateway;
          if (v.amount) {
            o.BaseAmount = p.amount;
            o.GST = p.gstAmount;
            o.Total = p.totalAmount;
          }
          if (v.orderId) o.OrderID = p.orderId || "-";
          if (v.paymentId) o.PaymentID = p.paymentId || "-";
          if (v.date) o.PaidDate = formatDate(p.paidDate || p.createdAt);
          o.Remarks = p.remarks || "-";
          return o;
        });
        setExportData(rows);
      }
      setExportOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExportLoading(false);
    }
  }, [
    tab,
    searchTerm,
    academicYearTerm,
    programId,
    year,
    collectionStatus,
    gateway,
    startDate,
    endDate,
    instituteParam,
    role,
    collectionVisibility,
    historyVisibility,
  ]);

  /* ============================================================
     Columns
  ============================================================ */
  const collectionColumns = useMemo<Column<TuitionCollectionRow>[]>(() => {
    const v = collectionVisibility;
    const all: (Column<TuitionCollectionRow> | false)[] = [
      v.student && {
        header: "Student",
        render: (r) => (
          <div>
            <div className="font-medium text-gray-900">
              {fullName(r.student) || "-"}
            </div>
            <div className="text-xs text-gray-500">
              {r.studentCode || r.student?.studentId || "-"}
              {r.student?.email ? ` · ${r.student.email}` : ""}
            </div>
          </div>
        ),
      },
      v.course && {
        header: "Course / Year",
        render: (r) => (
          <div>
            <div className="text-sm">{r.courseName}</div>
            <div className="text-xs text-gray-500">
              Year {r.year}
              {r.academicYear ? ` · ${r.academicYear}` : ""}
            </div>
          </div>
        ),
      },
    v.option && {
  header: "Payment Option",
  render: (r) => (
    <span className="text-xs text-gray-700">
      {r.paymentOptionType?.toUpperCase() || "-"} ({r.installments?.length || ""})
    </span>
  ),
},
      v.net && {
        header: "Total Tuition",
        render: (r) => (
          <div>
            <span className="text-sm font-semibold">
              {formatINR(r.netPayable)}
            </span>
            {r.tuitionConcession + r.otherFeeConcession > 0 && (
              <div className="text-[11px] text-gray-500">
                after concession{" "}
                {formatINR(r.tuitionConcession + r.otherFeeConcession)}
              </div>
            )}
          </div>
        ),
      },
      v.online && {
        header: "Paid Online",
        render: (r) => (
          <span className="text-sm text-blue-700">{formatINR(r.paidOnline)}</span>
        ),
      },
      v.manual && {
        header: "Paid Manually",
        render: (r) => (
          <span className="text-sm text-amber-700">
            {formatINR(r.paidManual)}
          </span>
        ),
      },
      v.entered && {
        header: "Entered Amount",
        render: (r) => (
          <span className="text-sm text-indigo-700">
            {formatINR(r.enteredAmount)}
          </span>
        ),
      },
      v.balance && {
        header: "Balance",
        render: (r) => (
          <span
            className={`text-sm font-semibold ${
              r.balance > 0 ? "text-red-600" : "text-green-700"
            }`}
          >
            {formatINR(r.balance)}
          </span>
        ),
      },
      v.status && {
        header: "Status",
        render: (r) => (
          <span
            className={`px-2 py-0.5 rounded text-xs font-medium ${
              STATUS_BADGE[r.collectionStatus]
            }`}
          >
            {STATUS_LABEL[r.collectionStatus]}
          </span>
        ),
      },
      v.actions && {
        header: "Actions",
        render: (r) => (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDetailRow(r)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1"
            >
              <Receipt className="w-3.5 h-3.5" />
              View
            </button>
            {perm?.create &&
              r.balance > 0 &&
              r.installments.some((i) => i.status !== "paid") && (
                <button
                  type="button"
                  onClick={() => setAddTarget(r)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Payment
                </button>
              )}
          </div>
        ),
      },
    ];
    return all.filter(Boolean) as Column<TuitionCollectionRow>[];
  }, [collectionVisibility, perm]);

  const historyColumns = useMemo<Column<TuitionHistoryRow>[]>(() => {
    const v = historyVisibility;
    const all: (Column<TuitionHistoryRow> | false)[] = [
      v.student && {
        header: "Student",
        render: (p) => (
          <div>
            <div className="font-medium text-gray-900">
              {fullName(p.student) || "-"}
            </div>
            <div className="text-xs text-gray-500">
              {p.studentId}
              {p.student?.email ? ` · ${p.student.email}` : ""}
            </div>
          </div>
        ),
      },
      v.course && {
        header: "Course / Year",
        render: (p) => (
          <div>
            <div className="text-sm">{p.courseName}</div>
            <div className="text-xs text-gray-500">
              Year {p.year} · {p.academicYear}
            </div>
          </div>
        ),
      },
      v.installment && {
        header: "Installment",
        render: (p) => (
          <span className="text-sm">
            #{p.installmentNumber}
            {p.paymentOptionName ? (
              <span className="block text-[11px] text-gray-500">
                {p.paymentOptionName}
              </span>
            ) : null}
          </span>
        ),
      },
      v.gateway && {
        header: "Mode",
        render: (p) => (
          <span
            className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${
              GATEWAY_BADGE[p.gateway] ?? "bg-gray-100 text-gray-700"
            }`}
          >
            {p.isManual ? "Manual" : p.gateway}
          </span>
        ),
      },
      v.amount && {
        header: "Amount",
        render: (p) => (
          <span className="font-semibold text-green-700">
            {formatINR(p.totalAmount)}
          </span>
        ),
      },
      v.orderId && {
        header: "Order ID",
        render: (p) => (
          <span className="text-xs text-gray-600 font-mono">
            {p.orderId ? `${p.orderId.slice(0, 16)}…` : "-"}
          </span>
        ),
      },
      v.paymentId && {
        header: "Payment / Txn ID",
        render: (p) => (
          <span className="text-xs text-gray-600 font-mono">
            {p.paymentId ? `${p.paymentId.slice(0, 18)}…` : "-"}
          </span>
        ),
      },
      v.date && {
        header: "Paid Date",
        render: (p) => (
          <span className="text-xs">{formatDate(p.paidDate || p.createdAt)}</span>
        ),
      },
      v.actions && {
        header: "Actions",
        render: (p) => (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDetailPayment(p)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1"
            >
              <Receipt className="w-3.5 h-3.5" />
              View
            </button>
            {perm?.edit && (p.isManual || p.gateway === "manual") && (
              <button
                type="button"
                onClick={() => setEditTarget(p)}
                className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            )}
            {perm?.delete && (p.isManual || p.gateway === "manual") && (
              <button
                type="button"
                onClick={() => setDeleteTarget(p)}
                className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>
        ),
      },
    ];
    return all.filter(Boolean) as Column<TuitionHistoryRow>[];
  }, [historyVisibility, perm]);

  /* ============================================================
     Render
  ============================================================ */
  if (permLoading) {
    return (
      <div className="p-6 flex items-center gap-2 text-sm text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        Checking permissions...
      </div>
    );
  }

  if (!perm?.view) {
    return (
      <div className="p-6">
        <div className="flex items-center gap-3 p-6 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <ShieldAlert className="w-5 h-5" />
          You do not have permission to view Tuition Fee.
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* ---------- Header ---------- */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-6 h-6 text-blue-700" />
          <h1 className="text-2xl font-semibold">Tuition Fee</h1>
        </div>

        {perm.download && (
        <button
          type="button"
          onClick={handleExport}
          disabled={exportLoading}
          className={`inline-flex items-center gap-2 px-3 py-2 text-sm rounded-md text-white ${
            exportLoading
              ? "bg-emerald-400 cursor-not-allowed"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {exportLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Fetching...
            </>
          ) : (
            <>
              <FileDown className="w-4 h-4" />
              Export
            </>
          )}
        </button>
        )}
      </div>

      {/* ---------- Tabs ---------- */}
      <div className="flex gap-1 border-b border-gray-200">
        <TabButton
          active={tab === "collection"}
          onClick={() => switchTab("collection")}
          icon={<Layers className="w-4 h-4" />}
          label="Fee Collection"
        />
        <TabButton
          active={tab === "history"}
          onClick={() => switchTab("history")}
          icon={<History className="w-4 h-4" />}
          label="Tuition Payment History"
        />
      </div>

      {/* ---------- Summary ---------- */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <SummaryCard
            label="Total Tuition Amount"
            value={formatINR(summary.totalNetPayable)}
            hint={`${summary.totalStudents} fee structures`}
          />
          <SummaryCard
            label="Paid Online"
            value={formatINR(summary.totalPaidOnline)}
            accent="text-blue-700"
          />
          <SummaryCard
            label="Paid Manually"
            value={formatINR(summary.totalPaidManual)}
            accent="text-amber-700"
          />
          <SummaryCard
            label="Entered Amount"
            value={formatINR(summary.totalEntered)}
            accent="text-indigo-700"
          />
          <SummaryCard
            label="Total Collected"
            value={formatINR(summary.totalCollected)}
            accent="text-green-700"
          />
          <SummaryCard
            label="Balance Amount"
            value={formatINR(summary.totalBalance)}
            accent="text-red-600"
          />
        </div>
      )}

      {tab === "history" && historySummary && (
        <div className="text-xs text-gray-600 bg-white border rounded-lg px-4 py-2 flex flex-wrap gap-x-6 gap-y-1">
          <span>
            Filtered transactions:{" "}
            <b>{historySummary.totalPaidCount}</b>
          </span>
          <span>
            Online: <b>{formatINR(historySummary.onlineAmount)}</b> (
            {historySummary.onlineCount})
          </span>
          <span>
            Manual: <b>{formatINR(historySummary.manualAmount)}</b> (
            {historySummary.manualCount})
          </span>
          <span>
            Total: <b>{formatINR(historySummary.totalPaidAmount)}</b>
          </span>
        </div>
      )}

      {/* ---------- Controls ---------- */}
      <div className="flex flex-col gap-3 p-4 bg-white rounded-lg shadow-sm">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className="flex items-center gap-1 bg-gradient-to-b from-blue-600 to-blue-700 text-white px-3 py-2 text-sm rounded-md"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Customize Columns</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 ml-auto">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Show
            </span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-3 py-1.5 text-xs border border-gray-200 rounded-md bg-white"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span className="text-xs font-medium text-gray-500">entries</span>
          </div>
        </div>

        {perm.filter && (
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <div className="relative md:col-span-2">
            <Search className="absolute left-2 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={
                tab === "collection"
                  ? "Search name, email, mobile, student ID, course"
                  : "Search name, student ID, order ID, payment ID"
              }
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
            />
          </div>

          <select
            value={academicYear}
            onChange={(e) => {
              setAcademicYear(e.target.value);
              setCurrentPage(1);
            }}
            className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
          >
            <option value="">All Academic Years</option>
            {filterOptions.academicYears.map((ay) => (
              <option key={ay} value={ay}>
                {ay}
              </option>
            ))}
          </select>

          <select
            value={programId}
            onChange={(e) => {
              setProgramId(e.target.value);
              setCurrentPage(1);
            }}
            className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
          >
            <option value="">All Programs</option>
            {filterOptions.programs.map((pr) => (
              <option key={pr.value} value={pr.value}>
                {pr.label}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setCurrentPage(1);
            }}
            className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
          >
            <option value="">All Years</option>
            {[1, 2, 3, 4, 5, 6].map((y) => (
              <option key={y} value={y}>
                Year {y}
              </option>
            ))}
          </select>

          {tab === "collection" ? (
            <select
              value={collectionStatus}
              onChange={(e) => {
                setCollectionStatus(
                  e.target.value as CollectionStatus | "due" | "all"
                );
                setCurrentPage(1);
              }}
              className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
            >
              <option value="all">All Statuses</option>
              <option value="due">Balance Due</option>
              <option value="cleared">Cleared</option>
              <option value="partial">Partially Paid</option>
              <option value="pending">Not Paid</option>
            </select>
          ) : (
            <select
              value={gateway}
              onChange={(e) => {
                setGateway(e.target.value as TuitionGateway | "online" | "all");
                setCurrentPage(1);
              }}
              className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
            >
              <option value="all">All Modes</option>
              <option value="online">All Online</option>
              <option value="razorpay">Razorpay</option>
              <option value="instamojo">Instamojo</option>
              <option value="ccavenue">CCAvenue</option>
              <option value="manual">Manual</option>
            </select>
          )}
        </div>
        )}

        {perm.filter && (
        <div className="flex flex-wrap items-center gap-2">
          {tab === "history" && (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
              />
            </>
          )}

          {role === "superadmin" && (
            <select
              value={selectedInstitution}
              onChange={(e) => {
                setSelectedInstitution(e.target.value);
                setCurrentPage(1);
              }}
              className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
            >
              <option value="all">All Institutions</option>
              {institutions.map((inst) => (
                <option key={inst.value} value={inst.value}>
                  {inst.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto text-xs px-3 py-2 rounded-md border border-gray-300 hover:bg-gray-50"
          >
            Reset Filters
          </button>
        </div>
        )}
      </div>

      {/* ---------- Table ---------- */}
      {error && !loading ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      ) : tab === "collection" ? (
        <DataTable
          columns={collectionColumns}
          data={collectionRows}
          loading={loading}
          totalEntries={totalEntries}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      ) : (
        <DataTable
          columns={historyColumns}
          data={historyRows}
          loading={loading}
          totalEntries={totalEntries}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      )}

      {/* ---------- Detail modals ---------- */}
      <CollectionDetailModal
        row={detailRow}
        onClose={() => setDetailRow(null)}
      />
      <HistoryDetailModal
        payment={detailPayment}
        onClose={() => setDetailPayment(null)}
      />

      <ManualPaymentFormModal
        mode="add"
        row={addTarget}
        payment={null}
        onClose={() => setAddTarget(null)}
        onSaved={() => {
          setAddTarget(null);
          reload();
        }}
      />
      <ManualPaymentFormModal
        mode="edit"
        row={null}
        payment={editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={() => {
          setEditTarget(null);
          reload();
        }}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Manual Payment"
        message={
          deleteTarget
            ? `Delete the manual payment of ${formatINR(
                deleteTarget.totalAmount
              )} (installment #${deleteTarget.installmentNumber}) for ${
                fullName(deleteTarget.student) || deleteTarget.studentId
              }? The installment will be re-opened and the balance will increase.`
            : ""
        }
        confirmLabel={deleting ? "Deleting..." : "Delete"}
        onConfirm={handleDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      {/* ---------- Export Modal ---------- */}
      <ExportModal
        open={exportOpen}
        title={
          tab === "collection"
            ? "Tuition Fee Collection"
            : "Tuition Payment History"
        }
        data={exportData}
        onClose={() => {
          setExportOpen(false);
          setTimeout(() => setExportData([]), 300);
        }}
        loading={exportLoading}
      />

      {/* ---------- Customize Columns ---------- */}
      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Columns"
        columns={
          (tab === "collection"
            ? COLLECTION_COLUMNS
            : HISTORY_COLUMNS) as unknown as { key: string; label: string }[]
        }
        selected={tab === "collection" ? collectionVisibility : historyVisibility}
        onChange={(v) =>
          tab === "collection"
            ? setCollectionVisibility((p) => ({ ...p, ...v }))
            : setHistoryVisibility((p) => ({ ...p, ...v }))
        }
        onClose={() => setCustomizeOpen(false)}
      />
    </div>
  );
}

/* ============================================================
   Collection detail modal
============================================================ */
function CollectionDetailModal({
  row,
  onClose,
}: {
  row: TuitionCollectionRow | null;
  onClose: () => void;
}) {

 
  return (
    <ModalShell open={!!row} onClose={onClose} title="Student Fee Structure" wide>
      {row && (
        <div className="space-y-4">
          <div className="rounded-lg border bg-gray-50 p-4 space-y-2 text-sm">
            <Row label="Student" value={fullName(row.student) || "-"} />
            <Row
              label="Student ID"
              value={row.studentCode || row.student?.studentId || "-"}
              mono
            />
            <Row label="Email" value={row.student?.email || "-"} />
            <Row label="Mobile" value={row.student?.mobileNo || "-"} />
            <Row label="Course" value={row.courseName} />
            <Row
              label="Year / Academic Year"
              value={`Year ${row.year} · ${row.academicYear || "-"}`}
            />
            <Row label="PaymentOption Type" value={row.paymentOptionType || "-"} />
            {row.concessionName && (
              <Row
                label="Concession"
                value={`${row.concessionName} (${row.concessionPercentage}%)`}
              />
            )}
          </div>

          <div className="rounded-lg border p-4 space-y-2 text-sm">
            <Row label="Tuition Fee" value={formatINR(row.tuitionFee)} />
            <Row label="Other Fee" value={formatINR(row.otherFee)} />
            <Row
              label="Concession"
              value={`- ${formatINR(
                row.tuitionConcession + row.otherFeeConcession
              )}`}
            />
            <div className="border-t pt-2 flex justify-between">
              <span className="font-medium">Total Tuition Amount</span>
              <span className="font-bold">{formatINR(row.netPayable)}</span>
            </div>
            <Row label="Paid Online" value={formatINR(row.paidOnline)} />
            <Row label="Paid Manually" value={formatINR(row.paidManual)} />
            <Row label="Entered Amount" value={formatINR(row.enteredAmount)} />
            <div className="border-t pt-2 flex justify-between">
              <span className="font-medium">Total Collected</span>
              <span className="font-bold text-green-700">
                {formatINR(row.collected)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium">Balance</span>
              <span
                className={`font-bold ${
                  row.balance > 0 ? "text-red-600" : "text-green-700"
                }`}
              >
                {formatINR(row.balance)}
              </span>
            </div>
          </div>

          {row.installments.length > 0 && (
            <MiniTable
              title="Installments"
              head={["#", "Due", "Payable", "Entered", "Status", "Paid"]}
              rows={row.installments.map((i) => [
                String(i.number),
                formatDay(i.dueDate),
                formatINR(i.payableAmount),
                formatINR(i.appliedNow),
                i.status,
                i.paidAmount ? formatINR(i.paidAmount) : "-",
              ])}
            />
          )}

          {row.payments.length > 0 && (
            <MiniTable
              title="Payments"
              head={["Inst.", "Mode", "Amount", "Txn ID", "Date"]}
              rows={row.payments.map((p) => [
                p.installmentNumber ? `#${p.installmentNumber}` : "-",
                p.gateway === "manual" ? "Manual" : p.gateway,
                formatINR(p.totalAmount || p.amount),
                p.paymentId || "-",
                formatDay(p.paidDate || p.createdAt),
              ])}
            />
          )}

          {row.givenEntries.length > 0 && (
            <MiniTable
              title="Entered Amounts"
              head={["Date", "Amount", "Description"]}
              rows={row.givenEntries.map((g) => [
                formatDay(g.date),
                formatINR(g.amount),
                g.description || "-",
              ])}
            />
          )}
        </div>
      )}
    </ModalShell>
  );
}

/* ============================================================
   History detail modal
============================================================ */
function HistoryDetailModal({
  payment,
  onClose,
}: {
  payment: TuitionHistoryRow | null;
  onClose: () => void;
}) {
  return (
    <ModalShell open={!!payment} onClose={onClose} title="Payment Details">
      {payment && (
        <div className="space-y-4">
          <div className="rounded-lg border bg-gray-50 p-4 space-y-2 text-sm">
            <Row label="Student" value={fullName(payment.student) || "-"} />
            <Row label="Student ID" value={payment.studentId} mono />
            <Row label="Email" value={payment.student?.email || "-"} />
            <Row label="Mobile" value={payment.student?.mobileNo || "-"} />
            <Row label="Course" value={payment.courseName} />
            <Row
              label="Year / Academic Year"
              value={`Year ${payment.year} · ${payment.academicYear}`}
            />
            <Row
              label="Installment"
              value={`#${payment.installmentNumber}${
                payment.paymentOptionName ? ` (${payment.paymentOptionName})` : ""
              }`}
            />
            <Row
              label="Mode"
              value={payment.isManual ? "Manual" : payment.gateway}
              capitalize
            />
            <Row label="Order ID" value={payment.orderId} mono />
            <Row label="Payment ID" value={payment.paymentId || "-"} mono />
            <Row
              label="Status"
              value={
                <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 text-xs font-medium capitalize">
                  {payment.status}
                </span>
              }
            />
            <Row
              label="Paid Date"
              value={formatDate(payment.paidDate || payment.createdAt)}
            />
            {payment.remarks && <Row label="Remarks" value={payment.remarks} />}
          </div>

          <div className="rounded-lg border p-4 space-y-2 text-sm">
            <Row label="Installment Amount" value={formatINR(payment.originalAmount)} />
            <Row label="Base Amount" value={formatINR(payment.amount)} />
            <Row label="GST" value={formatINR(payment.gstAmount)} />
            <div className="border-t pt-2 flex justify-between">
              <span className="font-medium">Total Paid</span>
              <span className="font-bold text-green-700">
                {formatINR(payment.totalAmount)}
              </span>
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

/* ============================================================
   Add / Edit manual payment modal
============================================================ */
const todayStr = () => todayIST();
const toDateInput = (iso?: string) =>
  iso ? toISTDateString(iso) : todayStr();

function ManualPaymentFormModal({
  mode,
  row,
  payment,
  onClose,
  onSaved,
}: {
  mode: "add" | "edit";
  row: TuitionCollectionRow | null;
  payment: TuitionHistoryRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const open = mode === "add" ? !!row : !!payment;

  const pending = useMemo(
    () => (row?.installments ?? []).filter((i) => i.status !== "paid"),
    [row]
  );

  const [installmentNo, setInstallmentNo] = useState<number | "">("");
  const [amount, setAmount] = useState("");
  const [txnId, setTxnId] = useState("");
  const [date, setDate] = useState(todayStr());
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  // initialise the form whenever the dialog opens
  useEffect(() => {
    if (mode === "add" && row) {
      const first = row.installments.find((i) => i.status !== "paid");
      setInstallmentNo(first ? first.number : "");
      setAmount(first ? String(first.payableAmount) : "");
      setTxnId("");
      setDate(todayStr());
      setRemarks("");
    }
    if (mode === "edit" && payment) {
      setAmount(String(payment.totalAmount));
      setTxnId(payment.paymentId || "");
      setDate(toDateInput(payment.paidDate || payment.createdAt));
      setRemarks(payment.remarks || "");
    }
  }, [mode, row, payment]);

  const onPickInstallment = (n: number) => {
    setInstallmentNo(n);
    const inst = pending.find((i) => i.number === n);
    if (inst) setAmount(String(inst.payableAmount));
  };

  const submit = async () => {
    const amt = Number(amount);
    if (!(amt > 0)) return toast.error("Enter a valid amount");
    if (!txnId.trim()) return toast.error("Transaction / receipt ID is required");
    if (!date) return toast.error("Payment date is required");

    setSaving(true);
    try {
      if (mode === "add" && row) {
        if (installmentNo === "") {
          toast.error("Select an installment");
          return;
        }
        const res = await createManualTuitionPayment({
          studentId: row.studentObjectId,
          year: row.year,
          installmentNumber: Number(installmentNo),
          paymentOptionId: row.paymentOptionId,
          amount: amt,
          transactionId: txnId.trim(),
          paymentDate: date,
          remarks: remarks.trim() || undefined,
        });
        toast.success(res?.message || "Manual payment recorded");
      } else if (mode === "edit" && payment) {
        const res = await updateManualTuitionPayment(payment._id, {
          amount: amt,
          transactionId: txnId.trim(),
          paymentDate: date,
          remarks: remarks.trim(),
        });
        toast.success(res?.message || "Manual payment updated");
      }
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full border text-sm rounded-md py-2 px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480]";

  return (
    <ModalShell
      open={open}
      onClose={() => !saving && onClose()}
      title={mode === "add" ? "Add Manual Payment" : "Edit Manual Payment"}
      hideClose
    >
      {open && (
        <div className="space-y-3 text-sm">
          <div className="rounded-lg border bg-gray-50 p-3 space-y-1">
            <Row
              label="Student"
              value={
                fullName((mode === "add" ? row?.student : payment?.student) ?? null) ||
                "-"
              }
            />
            <Row
              label="Course / Year"
              value={
                mode === "add"
                  ? `${row?.courseName} · Year ${row?.year}`
                  : `${payment?.courseName} · Year ${payment?.year}`
              }
            />
            {mode === "add" && row && (
              <Row label="Balance" value={formatINR(row.balance)} />
            )}
            {mode === "edit" && payment && (
              <Row label="Installment" value={`#${payment.installmentNumber}`} />
            )}
          </div>

          {mode === "add" && (
            <label className="block">
              <span className="text-xs text-gray-500">Installment</span>
              <select
                className={inputCls}
                value={installmentNo}
                onChange={(e) => onPickInstallment(Number(e.target.value))}
                disabled={pending.length === 0}
              >
                {pending.map((i) => (
                  <option key={i.number} value={i.number}>
                    #{i.number} · {formatINR(i.payableAmount)} · due{" "}
                    {formatDay(i.dueDate)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode === "add" ? (
            <div className="block">
              <span className="text-xs text-gray-500">Amount (₹)</span>
              <div
                className={`${inputCls} bg-gray-100 text-gray-800 font-semibold`}
                aria-readonly="true"
              >
                {amount ? formatINR(Number(amount)) : "Select an installment"}
              </div>
              <p className="text-[11px] text-gray-500 mt-1">
                Amount is set by the selected installment.
              </p>
            </div>
          ) : (
            <label className="block">
              <span className="text-xs text-gray-500">Amount (₹)</span>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )}

          <label className="block">
            <span className="text-xs text-gray-500">
              Transaction / Receipt ID
            </span>
            <input
              type="text"
              className={inputCls}
              value={txnId}
              onChange={(e) => setTxnId(e.target.value)}
            />
          </label>

          <label className="block">
            <span className="text-xs text-gray-500">Payment Date</span>
            <input
              type="date"
              className={inputCls}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>

          <label className="block">
            <span className="text-xs text-gray-500">Remarks</span>
            <textarea
              rows={2}
              className={inputCls}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 text-sm rounded-md border border-gray-300 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={submit}
              className="px-4 py-2 text-sm rounded-md bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "add" ? "Record Payment" : "Save Changes"}
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

/* ============================================================
   Shared small components
============================================================ */
function ModalShell({
  open,
  onClose,
  title,
  wide,
  hideClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  wide?: boolean;
  hideClose?: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className={`bg-white rounded-2xl shadow-xl w-full ${
              wide ? "max-w-2xl" : "max-w-lg"
            } relative max-h-[90vh] overflow-y-auto`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 text-gray-500 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
              </div>

              {children}

              {!hideClose && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-sm rounded-md border border-gray-300 hover:bg-gray-50"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
        active
          ? "border-blue-600 text-blue-700"
          : "border-transparent text-gray-500 hover:text-gray-800"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function SummaryCard({
  label,
  value,
  accent = "text-gray-900",
  hint,
}: {
  label: string;
  value: string;
  accent?: string;
  hint?: string;
}) {
  return (
    <div className="border rounded-lg bg-white p-4 shadow-sm">
      <div className="flex items-center gap-1 text-xs uppercase tracking-wider text-gray-500">
        <Wallet className="w-3 h-3" />
        {label}
      </div>
      <div className={`text-xl font-semibold mt-1 ${accent}`}>{value}</div>
      {hint && <div className="text-[11px] text-gray-400 mt-0.5">{hint}</div>}
    </div>
  );
}

function MiniTable({
  title,
  head,
  rows,
}: {
  title: string;
  head: string[];
  rows: string[][];
}) {
  return (
    <div className="rounded-lg border overflow-hidden">
      <div className="px-4 py-2 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-600">
        {title}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="text-gray-500">
            <tr>
              {head.map((h) => (
                <th key={h} className="px-3 py-2 text-left font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t">
                {r.map((c, j) => (
                  <td key={j} className="px-3 py-2">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  mono,
  capitalize,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  capitalize?: boolean;
}) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-gray-500">{label}</span>
      <span
        className={`text-right ${mono ? "font-mono text-xs" : ""} ${
          capitalize ? "capitalize" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
