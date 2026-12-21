"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { usePathname } from "next/navigation";
import { Eye, EyeOff, FileDown, Settings, Search, Pencil, X, GraduationCap, Loader2, Trash2, KeyRound } from "lucide-react";
import { toast } from "react-toastify";
import AsyncSelect from "react-select/async";
import { motion, AnimatePresence } from "framer-motion";
import { Country, State, City } from "country-state-city";

import { DataTable, Column } from "@/components/Tablecomponents";
import ConfirmDialog from "@/components/ConfirmDialog";
import StudentViewDialog from "@/components/StudentViewDialog";
import ExportModal from "@/components/ExportModal";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";
import GivenAmountDialog from "@/components/GivenAmountDialog";
import FeesConcessionDialog from "@/components/FeesConcessionDialog";
import ManualPaymentDialog from "@/components/ManualPaymentDialog";
import BulkProgramChangeDialog, { BULK_PROGRAM_CHANGE_INSTITUTE_ID } from "@/components/BulkProgramChangeDialog";
import BulkYearPromoteDialog from "@/components/BulkYearPromoteDialog";
import StudentCleanupForm from "@/components/Forms/Studentdatacleanform";
import {
  listStudentsRequest,
  deleteStudentRequest,
  toggleStudentStatusRequest,
  exportStudentsRequest,
  reshareCredentialsRequest,
} from "@/app/lib/request/studentRequest";
import { getActiveInstitutions } from "@/app/lib/request/institutionRequest";

/* ================= TYPES ================= */
interface Sibling { _id: string; name: string; age: number; status: string }
interface Institute { _id: string; name: string; instituteId: string }

interface Student {
  _id: string;
  firstname: string;
  lastname: string;
  email: string;
  mobileNo: string;
  instituteId: string;
  studentId: string;
  applicationId: string;
  admissionUniversityRegNo: string;
  admissionQuota: string;
  academicYear: string;
  interactions: string;
  country: string;
  state: string;
  city: string;
  status: string;
  bloodGroup: string;
  bloodWilling: boolean;
  familyOccupation: string;
  familyOtherOccupation: string;
  hostelWilling: boolean;
  hostelReason: string;
  internshipCompany: string;
  internshipDuration: string;
  internshipRemarks: string;
  internshipType: string;
  siblingsCount: number;
  siblingsDetails: Sibling[];
  institute: Institute;
  community: string;
  createdAt: string;
  updatedAt: string;
}

type Option = { value: string; label: string };

/* ================= CONSTANTS ================= */
const UNIV_REG_INSTITUTE = "INS-ESTKLHCB";
const FEE_INSTITUTES = ["INS-3-ZXYXKM", "INS-ESTKLHCB","INS-DHJMFQ6G"];
const PER_PAGE_OPTIONS = [10, 25, 50, 100, 250, 500];

const toOptions = (list: string[]): Option[] => list.map((v) => ({ value: v, label: v }));

const studyYearOptions = [
  { value: "1", label: "1st Year" },
  { value: "2", label: "2nd Year" },
  { value: "3", label: "3rd Year" },
  { value: "4", label: "4th Year" },
  { value: "5", label: "5th Year" },
];
const statusOptions = [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }];
const bloodOptions = toOptions(["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", "Unknown"]);
const donateOptions = [{ value: "true", label: "Yes" }, { value: "false", label: "No" }];
const hostelOptions = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];
const quotaOptions = [
  { value: "government", label: "Government Quota" },
  { value: "management", label: "Management Quota" },
  { value: "sports", label: "Sports Quota" },
  { value: "nri", label: "NRI Quota" },
  { value: "lateral", label: "Lateral Entry" },
  { value: "transfer", label: "Transfer Admission" },
  { value: "other", label: "Other" },
];
const feedbackOptions = [
  { value: "good", label: "Good" },
  { value: "bad", label: "Bad" },
  { value: "worst", label: "Worst" },
];
const occupationOptions = [
  { value: "farmer", label: "Farmer / Agriculture" },
  { value: "business", label: "Business" },
  { value: "private", label: "Private Employee" },
  { value: "government", label: "Government Employee" },
  { value: "self", label: "Self Employed" },
  { value: "daily_wage", label: "Daily Wage Worker" },
  { value: "homemaker", label: "Homemaker" },
  { value: "retired", label: "Retired" },
  { value: "unemployed", label: "Unemployed" },
  { value: "other", label: "Other" },
];
const communityOptions = [
  ...toOptions(["OC", "BC", "BCM", "MBC", "DNC", "SC", "SCA", "ST", "EWS"]),
  { value: "Other", label: "Others" },
];

const EMPTY_FILTERS = {
  search: "",
  institute: "all",
  year: "all",
  status: "all",
  bloodGroup: "all",
  bloodDonate: "all",
  hostelWilling: "all",
  quota: "all",
  feedback: "all",
  occupation: "all",
  country: "all",
  state: "all",
  startCutoff: "",
  endCutoff: "",
  cities: [] as string[],
  communities: [] as string[],
  programs: [] as string[],
  studyYears: [] as string[],
};
type Filters = typeof EMPTY_FILTERS;

/* ================= STYLES ================= */
const inputCls =
  "w-full h-10 bg-white border border-gray-200 text-sm text-gray-700 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition";
const chipCls = "bg-gray-50 text-gray-700 border border-gray-200 px-2.5 py-1 rounded-full text-xs";
const btnCls =
  "flex items-center justify-center gap-1.5 h-10 text-white px-4 text-sm font-medium rounded-lg transition disabled:opacity-60";
const rsStyles = {
  control: (base: any, state: any) => ({
    ...base,
    minHeight: 40,
    borderRadius: 8,
    fontSize: 14,
    borderColor: state.isFocused ? "#3a4480" : "#e5e7eb",
    boxShadow: state.isFocused ? "0 0 0 1px #3a4480" : "none",
  }),
  menu: (base: any) => ({ ...base, zIndex: 30, fontSize: 14 }),
};

const search = (list: Option[], input: string) =>
  list.filter((o) => o.label.toLowerCase().includes(input.toLowerCase())).slice(0, 200);
const labelOf = (list: Option[], v: string) => list.find((o) => o.value === v)?.label ?? v;

// hides email / mobile in the table until the eye icon is clicked
function HiddenValue({ value, label }: { value?: string; label: string }) {
  const [show, setShow] = useState(false);

  if (!value) return <span>-</span>;

  const action = `${show ? "Hide" : "Show"} ${label}`;

  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <span>{show ? value : "••••••••"}</span>
      <button
        type="button"
        title={action}
        aria-label={action}
        onClick={() => setShow((v) => !v)}
        className="text-gray-500 hover:text-blue-700"
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

export default function StudentsPage() {
  const pathname = usePathname();
  const isReportsPage = pathname?.startsWith("/reports");

  const [role, setRole] = useState("");
  const [userInstituteId, setUserInstituteId] = useState("");

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEntries, setTotalEntries] = useState(0);
  const [limit, setLimit] = useState(10);

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState("");

  const [institutions, setInstitutions] = useState<Option[]>([]);
  const [programs, setPrograms] = useState<Option[]>([]);
  const [academicYears, setAcademicYears] = useState<string[]>([]);

  const [selected, setSelected] = useState<Student | null>(null);
  const [confirmType, setConfirmType] = useState<"delete" | "toggle" | null>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [bulkProgramOpen, setBulkProgramOpen] = useState(false);
  const [bulkYearOpen, setBulkYearOpen] = useState(false);
  const [resharingId, setResharingId] = useState<string | null>(null);

  const [exportOpen, setExportOpen] = useState(false);
  const [exportData, setExportData] = useState<any[]>([]);
  const [exportLoading, setExportLoading] = useState(false);

  const [feeDialog, setFeeDialog] = useState<{ type: string; id: string } | null>(null);

  const [columnVisibility, setColumnVisibility] = useState({
    name: true,
    studentId: true,
    applicationId: true,
    UniversityRegNo: true,
    academicYear: true,
    email: true,
    mobile: true,
    instituteName: true,
    status: true,
    bloodGroup: true,
  });

  /* ================= FILTER HELPERS ================= */
  const updateFilters = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setSearchInput("");
    setFilters(EMPTY_FILTERS);
    setCurrentPage(1);
  };

  // call the API only after typing stops
  useEffect(() => {
    const t = setTimeout(() => {
      const value = searchInput.trim();
      setFilters((f) => (f.search === value ? f : { ...f, search: value }));
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  // the same filters are used by the list and the export
  const apiParams = useCallback(
    () => ({
      search: filters.search,
      status: filters.status,
      academicYear: filters.year !== "all" ? filters.year : undefined,
      year: filters.studyYears.length ? filters.studyYears : undefined,
      instituteId: filters.institute,
      bloodGroup: filters.bloodGroup,
      bloodDonate: filters.bloodDonate,
      hostelWilling: filters.hostelWilling,
      quota: filters.quota,
      country: filters.country,
      state: filters.state,
      city: filters.cities.length ? filters.cities : undefined,
      community: filters.communities.length ? filters.communities : undefined,
      program: filters.programs.length ? filters.programs : undefined,
      feedbackRating: filters.feedback,
      familyOccupation: filters.occupation,
      startCutoff: filters.startCutoff ? Number(filters.startCutoff) : undefined,
      endCutoff: filters.endCutoff ? Number(filters.endCutoff) : undefined,
    }),
    [filters]
  );

  /* ================= DATA ================= */
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      setRole(payload.role);
      setUserInstituteId(payload.instituteId || "");
    } catch (error) {
      console.error("Failed to decode token", error);
    }
  }, []);

  useEffect(() => {
    getActiveInstitutions()
      .then((res: any) => setInstitutions(res.map((i: any) => ({ value: i.instituteId, label: i.name }))))
      .catch(() => toast.error("Failed to load institutions"));
  }, []);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listStudentsRequest({ ...apiParams(), page: currentPage, limit });
      setStudents(res.students.docs || []);
      setTotalPages(res.students.totalPages || 1);
      setTotalEntries(res.students.totalDocs || 0);
      if (res.academicYears) setAcademicYears(res.academicYears);
      if (res.courses) setPrograms(res.courses.map((c: any) => ({ value: c.courseId, label: c.name })));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to load students");
    } finally {
      setLoading(false);
    }
  }, [apiParams, currentPage, limit]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  /* ================= LOCATION OPTIONS ================= */
  const countryOptions = useMemo(() => toOptions(Country.getAllCountries().map((c) => c.name)), []);

  const findCountry = useCallback(() => {
    const name = filters.country !== "all" ? filters.country : "India";
    return Country.getAllCountries().find((c) => c.name === name);
  }, [filters.country]);

  const loadStates = useCallback(
    async (input: string) => {
      const country = findCountry();
      if (!country) return [];
      return search(toOptions(State.getStatesOfCountry(country.isoCode).map((s) => s.name)), input);
    },
    [findCountry]
  );

  const loadCities = useCallback(
    async (input: string) => {
      const country = findCountry();
      if (!country) return [];
      const stateName = filters.state !== "all" ? filters.state : "Tamil Nadu";
      const state = State.getStatesOfCountry(country.isoCode).find((s) => s.name === stateName);
      if (!state) return [];
      return search(toOptions(City.getCitiesOfState(country.isoCode, state.isoCode).map((c) => c.name)), input);
    },
    [findCountry, filters.state]
  );

  /* ================= ACTIONS ================= */
  const handleExport = async () => {
    try {
      setExportLoading(true);
      const result = await exportStudentsRequest(apiParams());
      if (!result.data?.length) {
        toast.info("No data to export");
        return;
      }
      const rows = result.data.map((s: any) => {
        const row: any = {};
        const v = columnVisibility;
        if (v.name) row.Name = `${s.firstname || ""} ${s.lastname || ""}`.trim() || "-";
        if (v.studentId) row.StudentID = s.studentId || "-";
        if (v.applicationId) row.ApplicationID = s.applicationId || "-";
        if (v.UniversityRegNo && s.instituteId === UNIV_REG_INSTITUTE)
          row.UniversityRegNo = s.admissionUniversityRegNo || "-";
        if (v.academicYear) row.AcademicYear = s.academicYear || "-";
        if (v.bloodGroup) row.BloodGroup = s.bloodGroup || "-";
        if (v.email) row.Email = s.email || "-";
        if (v.mobile) row.Mobile = s.mobileNo || "-";
        if (role === "superadmin" && v.instituteName) row.Institute = s.institute?.name || s.instituteId || "-";
        if (v.status) row.Status = s.status || "-";
        return row;
      });
      setExportData(rows);
      setExportOpen(true);
    } catch (error: any) {
      toast.error("Failed to export students: " + (error.message || "Unknown error"));
    } finally {
      setExportLoading(false);
    }
  };

  const closeConfirm = () => {
    setConfirmType(null);
    setSelected(null);
  };

  const confirmAction = async () => {
    if (!selected || !confirmType) return;
    try {
      if (confirmType === "delete") {
        await deleteStudentRequest(selected._id);
        toast.success("Student deleted successfully!");
      } else {
        const newStatus = selected.status === "active" ? "inactive" : "active";
        await toggleStudentStatusRequest(selected._id, newStatus);
        toast.success(`Student status changed to ${newStatus}!`);
      }
      await fetchStudents();
    } catch (err: any) {
      toast.error(err?.message || "Action failed");
    } finally {
      closeConfirm();
    }
  };

  const reshare = async (s: Student) => {
    try {
      setResharingId(s._id);
      const res = await reshareCredentialsRequest(s._id);
      toast.success(res.message || "Credentials reshared successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to reshare credentials.");
    } finally {
      setResharingId(null);
    }
  };

  /* ================= TABLE COLUMNS ================= */
  const showUnivReg = filters.institute === UNIV_REG_INSTITUTE;

  const columns = [
    role === "superadmin" && columnVisibility.instituteName && {
      header: "Institute",
      render: (s: Student) => s.institute?.name || "-",
    },
    columnVisibility.name && { header: "Name", render: (s: Student) => `${s.firstname} ${s.lastname}` },
    columnVisibility.studentId && { header: "Student ID", accessor: "studentId" },
    columnVisibility.applicationId && { header: "Application ID", accessor: "applicationId" },
    showUnivReg && columnVisibility.UniversityRegNo && {
      header: "University Reg No",
      accessor: "admissionUniversityRegNo",
    },
    columnVisibility.academicYear && { header: "Academic Year", accessor: "academicYear" },
    columnVisibility.bloodGroup && { header: "Blood Group", accessor: "bloodGroup" },
    columnVisibility.email && {
      header: "Email",
      render: (s: Student) => <HiddenValue key={`${s._id}-email`} value={s.email} label="email" />,
    },
    columnVisibility.mobile && {
      header: "Mobile",
      render: (s: Student) => <HiddenValue key={`${s._id}-mobile`} value={s.mobileNo} label="mobile number" />,
    },
    !isReportsPage && {
      header: "Actions",
      render: (s: Student) => (
        <div className="flex gap-2">
          <button
            onClick={() => { setSelected(s); setConfirmType("toggle"); }}
            className={`w-28 px-3 py-1 rounded-md text-sm ${s.status === "active" ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}
          >
            {s.status === "active" ? "Deactivate" : "Activate"}
          </button>
          {FEE_INSTITUTES.includes(s.instituteId) && (
            <select
              value=""
              onChange={(e) => setFeeDialog({ type: e.target.value, id: s._id })}
              className="w-28 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs font-medium text-gray-700"
            >
              <option value="" disabled>₹ Fee Actions</option>
              <option value="concession">₹ Concession</option>
              <option value="history">₹ History</option>
              <option value="edit">₹ Edit Amount</option>
            </select>
          )}
          <button
            title="Reshare Credentials"
            onClick={() => reshare(s)}
            disabled={resharingId !== null}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1"
          >
            <KeyRound className="w-4 h-4" />
            {resharingId === s._id ? "Sending..." : "Reshare"}
          </button>
          <button title="View" className="icon-btn icon-btn-view" onClick={() => { setSelected(s); setViewOpen(true); }}>
            <Eye className="w-4 h-4" />
          </button>
          <button title="Edit" className="icon-btn icon-btn-edit" onClick={() => { setSelected(s); setEditOpen(true); }}>
            <Pencil className="w-4 h-4" />
          </button>
          {role === "superadmin" && (
            <button title="Delete" className="icon-btn icon-btn-delete" onClick={() => { setSelected(s); setConfirmType("delete"); }}>
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ].filter(Boolean) as Column<Student>[];

  const columnOptions = [
    { key: "name", label: "Name" },
    { key: "applicationId", label: "Application ID" },
    { key: "studentId", label: "Student ID" },
    ...(showUnivReg ? [{ key: "UniversityRegNo", label: "University Reg No" }] : []),
    { key: "academicYear", label: "Academic Year" },
    { key: "email", label: "Email" },
    { key: "mobile", label: "Mobile" },
    { key: "bloodGroup", label: "Blood Group" },
    ...(role === "superadmin" ? [{ key: "instituteName", label: "Institute" }] : []),
    { key: "status", label: "Status" },
  ];

  /* ================= FILTER CONTROLS ================= */
  const dropdowns: { key: keyof Filters; name: string; all: string; options: Option[]; hide?: boolean }[] = [
    { key: "institute", name: "Institution", all: "All Institutions", options: institutions, hide: role !== "superadmin" },
    { key: "year", name: "Academic year", all: "All Academic Years", options: toOptions(academicYears) },
    { key: "status", name: "Status", all: "All Status", options: statusOptions },
    { key: "bloodGroup", name: "Blood group", all: "All Blood Groups", options: bloodOptions },
    { key: "bloodDonate", name: "Blood donate", all: "Blood Donate: All", options: donateOptions },
    { key: "hostelWilling", name: "Hostel", all: "Hostel: All", options: hostelOptions },
    { key: "quota", name: "Quota", all: "All Quotas", options: quotaOptions },
    { key: "feedback", name: "Feedback", all: "All Feedback", options: feedbackOptions },
    { key: "occupation", name: "Occupation", all: "All Occupations", options: occupationOptions },
  ];

  const multiSelects = [
    { key: "studyYears" as const, placeholder: "All Years", options: studyYearOptions },
    { key: "communities" as const, placeholder: "All Communities", options: communityOptions },
    { key: "programs" as const, placeholder: "All Programs", options: programs },
  ];

  const chips = [
    filters.search && `Search: ${filters.search}`,
    ...dropdowns.map((d) => {
      const value = filters[d.key] as string;
      return value !== "all" && `${d.name}: ${labelOf(d.options, value)}`;
    }),
    (filters.startCutoff || filters.endCutoff) && `Cutoff: ${filters.startCutoff || "…"} to ${filters.endCutoff || "…"}`,
    filters.country !== "all" && `Country: ${filters.country}`,
    filters.state !== "all" && `State: ${filters.state}`,
    filters.cities.length > 0 && `City: ${filters.cities.join(", ")}`,
    filters.studyYears.length > 0 && `Year: ${filters.studyYears.map((y) => labelOf(studyYearOptions, y)).join(", ")}`,
    filters.communities.length > 0 && `Community: ${filters.communities.join(", ")}`,
    filters.programs.length > 0 && `Program: ${filters.programs.map((p) => labelOf(programs, p)).join(", ")}`,
  ].filter(Boolean) as string[];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* ================= HEADER ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {!isReportsPage && (
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50">
              <GraduationCap className="w-5 h-5 text-blue-700" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold leading-tight">Students</h1>
              <p className="text-sm text-gray-500">Search, filter and manage students.</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <button onClick={() => setCustomizeOpen(true)} className={`${btnCls} bg-blue-600 hover:bg-blue-700`}>
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Customize Columns</span>
          </button>
          {!isReportsPage &&
            (role === "superadmin" ||
              (role === "admin" && userInstituteId !== BULK_PROGRAM_CHANGE_INSTITUTE_ID)) && (
              <button onClick={() => setBulkYearOpen(true)} className={`${btnCls} bg-indigo-600 hover:bg-indigo-700`}>
                <GraduationCap className="w-4 h-4" />
                <span className="hidden sm:inline">Bulk Promote Year</span>
              </button>
            )}
          {!isReportsPage &&
            (role === "superadmin" ||
              (role === "admin" && userInstituteId === BULK_PROGRAM_CHANGE_INSTITUTE_ID)) && (
              <button onClick={() => setBulkProgramOpen(true)} className={`${btnCls} bg-orange-600 hover:bg-orange-700`}>
                <GraduationCap className="w-4 h-4" />
                <span className="hidden sm:inline">Bulk Change Program</span>
              </button>
            )}
          <button onClick={handleExport} disabled={exportLoading} className={`${btnCls} bg-green-700 hover:bg-green-800`}>
            {exportLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            <span className="hidden sm:inline">{exportLoading ? "Preparing..." : "Export"}</span>
          </button>
        </div>
      </div>

      {/* ================= SEARCH & FILTERS ================= */}
      <div className="w-full bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, email, student ID, univ no, state, city..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="flex items-center gap-2 sm:shrink-0">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Show</span>
            <select
              value={limit}
              onChange={(e) => { setLimit(Number(e.target.value)); setCurrentPage(1); }}
              className={`${inputCls} !w-20 cursor-pointer`}
            >
              {PER_PAGE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span className="text-xs font-medium text-gray-500">entries</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-3">
          {dropdowns.filter((d) => !d.hide).map((d) => (
            <select
              key={d.key}
              value={filters[d.key] as string}
              onChange={(e) => updateFilters({ [d.key]: e.target.value })}
              className={`${inputCls} cursor-pointer`}
            >
              <option value="all">{d.all}</option>
              {d.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ))}

          <div className="flex items-center gap-2">
            {(["startCutoff", "endCutoff"] as const).map((key) => (
              <input
                key={key}
                type="number"
                placeholder={key === "startCutoff" ? "Cutoff Min" : "Cutoff Max"}
                value={filters[key]}
                onChange={(e) => updateFilters({ [key]: e.target.value })}
                className={inputCls}
              />
            ))}
          </div>

          <AsyncSelect
            placeholder="All Countries"
            styles={rsStyles}
            isClearable
            defaultOptions={countryOptions}
            loadOptions={(input) => Promise.resolve(search(countryOptions, input))}
            value={countryOptions.find((c) => c.value === filters.country) || null}
            onChange={(opt: any) => updateFilters({ country: opt?.value || "all", state: "all", cities: [] })}
          />

          <AsyncSelect
            key={`state-${filters.country}`}
            placeholder="All States"
            styles={rsStyles}
            isClearable
            defaultOptions
            loadOptions={loadStates}
            value={filters.state !== "all" ? { value: filters.state, label: filters.state } : null}
            onChange={(opt: any) => updateFilters({ state: opt?.value || "all", cities: [] })}
          />

          <AsyncSelect
            key={`city-${filters.country}-${filters.state}`}
            placeholder="All Cities"
            styles={rsStyles}
            isMulti
            isClearable
            defaultOptions
            loadOptions={loadCities}
            value={toOptions(filters.cities)}
            onChange={(opts: any) => updateFilters({ cities: opts.map((o: Option) => o.value) })}
          />

          {multiSelects.map((m) => (
            <AsyncSelect
              key={`${m.key}-${m.options.length}`}
              placeholder={m.placeholder}
              styles={rsStyles}
              isMulti
              isClearable
              defaultOptions={m.options}
              loadOptions={(input) => Promise.resolve(search(m.options, input))}
              value={m.options.filter((o) => filters[m.key].includes(o.value))}
              onChange={(opts: any) => updateFilters({ [m.key]: opts.map((o: Option) => o.value) })}
            />
          ))}
        </div>

        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
            {chips.map((c) => <span key={c} className={chipCls}>{c}</span>)}
            <button onClick={clearFilters} className="ml-auto flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700">
              <X className="w-3.5 h-3.5" />
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* ================= TABLE ================= */}
      <DataTable
        columns={columns}
        data={students}
        loading={loading}
        totalEntries={totalEntries}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      {/* ================= DIALOGS ================= */}
      <AnimatePresence>
        {editOpen && selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          >
            <motion.div
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-4xl h-[80vh] relative flex flex-col"
            >
              <button onClick={() => setEditOpen(false)} className="absolute top-4 right-4 text-gray-500 hover:text-gray-700">
                <X className="w-6 h-6" />
              </button>
              <div className="overflow-y-auto p-6 flex-1">
                <StudentCleanupForm studentid={selected._id} refetch={fetchStudents} onSuccess={() => setEditOpen(false)} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <FeesConcessionDialog
        open={feeDialog?.type === "concession"}
        studentId={feeDialog?.id ?? null}
        onClose={() => setFeeDialog(null)}
      />
      <ManualPaymentDialog
        open={feeDialog?.type === "history"}
        studentId={feeDialog?.id ?? null}
        onClose={() => setFeeDialog(null)}
      />
      <GivenAmountDialog
        open={feeDialog?.type === "edit"}
        studentId={feeDialog?.id ?? null}
        onClose={() => setFeeDialog(null)}
        onSuccess={() => fetchStudents()}
      />

      <StudentViewDialog open={viewOpen} title="Student Details" data={selected} onClose={() => setViewOpen(false)} />

      <ConfirmDialog
        open={!!confirmType}
        title={confirmType === "delete" ? "Delete Student" : "Change Student Status"}
        message={`Are you sure you want to ${confirmType === "delete" ? "delete" : selected?.status === "active" ? "deactivate" : "activate"
          } student "${selected?.firstname} ${selected?.lastname}"?`}
        onConfirm={confirmAction}
        onCancel={closeConfirm}
      />

      <ExportModal
        open={exportOpen}
        title="Students"
        data={exportData}
        loading={exportLoading}
        onClose={() => {
          setExportOpen(false);
          setTimeout(() => setExportData([]), 300);
        }}
      />

      <BulkProgramChangeDialog
        open={bulkProgramOpen}
        role={role}
        institutions={institutions}
        ownPrograms={programs}
        onClose={() => setBulkProgramOpen(false)}
        onSuccess={() => fetchStudents()}
      />
      <BulkYearPromoteDialog
        open={bulkYearOpen}
        role={role}
        institutions={institutions}
        ownPrograms={programs}
        onClose={() => setBulkYearOpen(false)}
        onSuccess={() => fetchStudents()}
      />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Columns"
        columns={columnOptions}
        selected={columnVisibility}
        onChange={(v) => setColumnVisibility((p) => ({ ...p, ...v }))}
        onClose={() => setCustomizeOpen(false)}
      />
    </div>
  );
}