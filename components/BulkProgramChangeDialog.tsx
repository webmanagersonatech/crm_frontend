"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Loader2, X } from "lucide-react";
import { getSettingsByInstitute } from "@/app/lib/request/settingRequest";
import { bulkChangeProgramRequest } from "@/app/lib/request/studentRequest";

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
// Bulk program change is allowed for this institute only
export const BULK_PROGRAM_CHANGE_INSTITUTE_ID = "INS-3-ZXYXKM";

export default function BulkProgramChangeDialog({
  open,
  role,
  institutions,
  ownPrograms,
  onClose,
  onSuccess,
}: Props) {
  const isSuperAdmin = role === "superadmin";

  const allowedInstitutions = institutions.filter(
    (i) => i.value === BULK_PROGRAM_CHANGE_INSTITUTE_ID
  );
  const [instituteId, setInstituteId] = useState("");
  const [programs, setPrograms] = useState<Option[]>([]);
  const [fromProgram, setFromProgram] = useState("");
  const [toProgram, setToProgram] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [count, setCount] = useState<{ students: number; applications: number } | null>(null);
  const [countLoading, setCountLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setInstituteId("");
    setPrograms([]);
    setFromProgram("");
    setToProgram("");
    setConfirmText("");
    setCount(null);
  };


  // Reset every time the dialog is closed
  useEffect(() => {
    if (!open) reset();
  }, [open]);

  // Programs: superadmin -> by chosen college, others -> own college
  useEffect(() => {
    if (!open) return;
    setFromProgram("");
    setToProgram("");
    setCount(null);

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
        const opts = (data.courses || [])
          .filter((c: any) => c && typeof c === "object" && c.courseId)
          .map((c: any) => ({ value: c.courseId, label: c.name }));
        setPrograms(opts);
      } catch (e: any) {
        setPrograms([]);
        toast.error(e.message || "Failed to load programs");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, instituteId, isSuperAdmin]);

  // Preview how many students will move
  useEffect(() => {
    if (!open || !fromProgram) {
      setCount(null);
      return;
    }
    if (isSuperAdmin && !instituteId) return;

    let cancelled = false;
    setCountLoading(true);
    bulkChangeProgramRequest({
      instituteId: isSuperAdmin ? instituteId : undefined,
      fromProgramId: fromProgram,
      dryRun: true,
    })
      .then((res) => !cancelled && setCount(res.data))
      .catch((e) => {
        if (!cancelled) {
          setCount(null);
          toast.error(e.message);
        }
      })
      .finally(() => !cancelled && setCountLoading(false));

    return () => {
      cancelled = true;
    };
  }, [open, instituteId, fromProgram, isSuperAdmin]);

  if (!open) return null;

  const confirmed = confirmText.trim().toLowerCase() === CONFIRM_TEXT;
  const canSubmit =
    confirmed &&
    !!fromProgram &&
    !!toProgram &&
    fromProgram !== toProgram &&
    (!isSuperAdmin || !!instituteId) &&
    (count?.students ?? 0) > 0 &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      setSubmitting(true);
      const res = await bulkChangeProgramRequest({
        instituteId: isSuperAdmin ? instituteId : undefined,
        fromProgramId: fromProgram,
        toProgramId: toProgram,
        confirmText: confirmText.trim(),
      });
      toast.success(res.message || "Program changed");
      onSuccess();
      onClose();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectClass =
    "border rounded-md px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#3a4480]";
  const label = (id: string) => programs.find((p) => p.value === id)?.label || id;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="font-semibold text-gray-800">Bulk Change Program</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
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
                {allowedInstitutions.map((i) => (
                  <option key={i.value} value={i.value}>
                    {i.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Current Program <span className="text-red-500">*</span>
            </label>
            <select
              className={selectClass}
              value={fromProgram}
              onChange={(e) => setFromProgram(e.target.value)}
              disabled={programs.length === 0}
            >
              <option value="">Select current program</option>
              {programs.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Change To Program <span className="text-red-500">*</span>
            </label>
            <select
              className={selectClass}
              value={toProgram}
              onChange={(e) => setToProgram(e.target.value)}
              disabled={!fromProgram}
            >
              <option value="">Select new program</option>
              {programs
                .filter((p) => p.value !== fromProgram)
                .map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
            </select>
          </div>

          {fromProgram && (
            <div className="text-sm rounded-md bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2">
              {countLoading ? (
                "Counting students..."
              ) : count ? (
                count.students > 0 ? (
                  <>
                    <b>{count.students}</b> student(s) and their <b>{count.applications}</b>{" "}
                    application(s) will be moved from <b>{label(fromProgram)}</b>
                    {toProgram && (
                      <>
                        {" "}to <b>{label(toProgram)}</b>
                      </>
                    )}
                    .
                  </>
                ) : (
                  "No students found in the selected program."
                )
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
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-md bg-gray-200 hover:bg-gray-300"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex items-center gap-1 px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Change Program
          </button>
        </div>
      </div>
    </div>
  );
}
