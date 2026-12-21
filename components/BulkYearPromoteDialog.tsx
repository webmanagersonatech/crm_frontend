"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Loader2, X } from "lucide-react";
import { getSettingsByInstitute } from "@/app/lib/request/settingRequest";
import {
  bulkPromoteYearRequest,
  BulkPromoteSummary,
} from "@/app/lib/request/studentRequest";

interface Option {
  value: string;
  label: string;
}

interface Props {
  open: boolean;
  role: string;
  institutions: Option[];
  /** Programs of the logged-in user's own college (used when not superadmin) */
  ownPrograms: Option[];
  onClose: () => void;
  onSuccess: () => void;
}

const CONFIRM_TEXT = "bulk promote";

const ordinal = (n: number) =>
  `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"} Year`;

export default function BulkYearPromoteDialog({
  open,
  role,
  institutions,
  ownPrograms,
  onClose,
  onSuccess,
}: Props) {
  const isSuperAdmin = role === "superadmin";

  const [instituteId, setInstituteId] = useState("");
  const [programs, setPrograms] = useState<Option[]>([]);
  const [programId, setProgramId] = useState("all");
  const [fromYear, setFromYear] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [preview, setPreview] = useState<BulkPromoteSummary | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [programCount, setProgramCount] = useState<number | null>(null);
  const [result, setResult] = useState<BulkPromoteSummary | null>(null);

  // Reset when closed
  useEffect(() => {
    if (!open) {
      setInstituteId("");
      setPrograms([]);
      setProgramId("all");
      setFromYear("");
      setConfirmText("");
      setPreview(null);
      setResult(null);
    }
  }, [open]);

  // Programs: superadmin -> chosen college, others -> own college
  useEffect(() => {
    if (!open) return;
    setProgramId("all");
    setPreview(null);
    if (!isSuperAdmin) {
      setPrograms(ownPrograms);
      return;
    }
    if (!instituteId) {
      setPrograms([]);
      return;
    }
    (async () => {
      try {
        const data = await getSettingsByInstitute(instituteId);
        setPrograms(
          (data.courses || [])
            .filter((c: any) => c && typeof c === "object" && c.courseId)
            .map((c: any) => ({ value: c.courseId, label: c.name }))
        );
      } catch (e: any) {
        setPrograms([]);
        toast.error(e.message || "Failed to load programs");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, instituteId, isSuperAdmin]);

  // Student count as soon as a program is chosen
  useEffect(() => {
    setProgramCount(null);
    if (!open || result || (isSuperAdmin && !instituteId)) return;
    let cancelled = false;
    bulkPromoteYearRequest({
      instituteId: isSuperAdmin ? instituteId : undefined,
      programId,
      dryRun: true,
    })
      .then((res) => !cancelled && setProgramCount(res.data.total))
      .catch((e) => !cancelled && toast.error(e.message));
    return () => {
      cancelled = true;
    };
  }, [open, instituteId, programId, isSuperAdmin, result]);

  // Preview (dry run): eligible vs skipped (final year)
  useEffect(() => {
    if (!open || !fromYear || result) {
      return;
    }
    if (isSuperAdmin && !instituteId) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    bulkPromoteYearRequest({
      instituteId: isSuperAdmin ? instituteId : undefined,
      programId,
      fromYear: Number(fromYear),
      dryRun: true,
    })
      .then((res) => !cancelled && setPreview(res.data))
      .catch((e) => {
        if (!cancelled) {
          setPreview(null);
          toast.error(e.message);
        }
      })
      .finally(() => !cancelled && setPreviewLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, instituteId, programId, fromYear, isSuperAdmin, result]);

  if (!open) return null;

  const confirmed = confirmText.trim().toLowerCase() === CONFIRM_TEXT;
  const canSubmit =
    confirmed &&
    !!fromYear &&
    (!isSuperAdmin || !!instituteId) &&
    (preview?.eligible ?? 0) > 0 &&
    !submitting &&
    !previewLoading;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      setSubmitting(true);
      const res = await bulkPromoteYearRequest({
        instituteId: isSuperAdmin ? instituteId : undefined,
        programId,
        fromYear: Number(fromYear),
        confirmText: confirmText.trim(),
      });
      toast.success(res.message || "Students promoted");
      setResult(res.data);
      onSuccess();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectClass =
    "border rounded-md px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#3a4480]";

  const SkippedList = ({ data }: { data: BulkPromoteSummary }) =>
    data.skipped.length > 0 ? (
      <div className="border rounded-md max-h-48 overflow-auto">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="text-left px-2 py-1">Student</th>
              <th className="text-left px-2 py-1">Reason</th>
            </tr>
          </thead>
          <tbody>
            {data.skipped.map((s) => (
              <tr key={s._id} className="border-t">
                <td className="px-2 py-1">
                  {s.name}
                  <div className="text-gray-400">{s.studentId}</div>
                </td>
                <td className="px-2 py-1">{s.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="font-semibold text-gray-800">Bulk Promote Year</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-auto">
          {result ? (
            <>
              <div className="rounded-md bg-green-50 border border-green-200 text-green-800 text-sm px-3 py-2">
                <b>{result.promoted ?? result.eligible}</b> student(s) promoted from{" "}
                {ordinal(result.fromYear)} to {ordinal(result.toYear)}.
                {result.skippedCount > 0 && (
                  <>
                    {" "}
                    <b>{result.skippedCount}</b> student(s) were skipped:
                  </>
                )}
              </div>
              <SkippedList data={result} />
            </>
          ) : (
            <>
              {isSuperAdmin && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    College <span className="text-red-500">*</span>
                  </label>
                  <select
                    className={selectClass}
                    value={instituteId}
                    onChange={(e) => setInstituteId(e.target.value)}
                  >
                    <option value="">Select college</option>
                    {institutions.map((i) => (
                      <option key={i.value} value={i.value}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Program</label>
                <select
                  className={selectClass}
                  value={programId}
                  onChange={(e) => setProgramId(e.target.value)}
                  disabled={isSuperAdmin && !instituteId}
                >
                  <option value="all">All programs</option>
                  {programs.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
                {programCount !== null && (
                  <p className="text-xs text-gray-500 mt-1">
                    <b>{programCount}</b> active student(s) in total (all years)
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Promote students from <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={fromYear}
                  onChange={(e) => setFromYear(e.target.value)}
                >
                  <option value="">Select year</option>
                  {[1, 2, 3, 4, 5].map((y) => (
                    <option key={y} value={y}>
                      {ordinal(y)} → {ordinal(y + 1)}
                    </option>
                  ))}
                </select>
              </div>

              {fromYear && (
                <div className="text-sm rounded-md bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 space-y-2">
                  {previewLoading ? (
                    "Counting students..."
                  ) : preview ? (
                    <>
                      <div>
                        <b>{preview.eligible}</b> of <b>{preview.total}</b> active student(s) will
                        move to {ordinal(preview.toYear)}.{" "}
                        {preview.skippedCount > 0 && (
                          <>
                            <b>{preview.skippedCount}</b> will be <b>skipped</b> (not moved):
                          </>
                        )}
                      </div>
                      <SkippedList data={preview} />
                    </>
                  ) : null}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Type <span className="font-mono font-bold">{CONFIRM_TEXT}</span> to confirm
                </label>
                <input
                  className={selectClass}
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={CONFIRM_TEXT}
                  autoComplete="off"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-md bg-gray-200 hover:bg-gray-300"
          >
            {result ? "Close" : "Cancel"}
          </button>
          {!result && (
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="flex items-center gap-1 px-4 py-2 text-sm rounded-md bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Promote
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
