import axios from "axios";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://api.example.com";

/* =======================
   Student Types
======================= */

export interface Student {
  _id: string;
  firstname: string;
  lastname: string;
  email: string;
  mobileNo: string;
  instituteId: string;
  studentId: string;
  country?: string;
  state?: string;
  city?: string;
  status: "active" | "inactive";
  createdAt: string;
  community?: string;
  updatedAt: string;
}

/* =======================
   New & Admitted Students
======================= */

export interface NewAndAdmittedStudent {
  _id: string;
  firstname: string;
  lastname: string;
  email: string;
  mobileNo: string;
  username: string;
  instituteId?: string;
  country?: string;
  state?: string;
  city?: string;
}

export interface NewAndAdmittedStudentsResponse {
  success: boolean;
  message?: string;
  data: {
    docs: NewAndAdmittedStudent[];
    totalDocs: number;
    limit: number;
    page: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    nextPage: number | null;
    prevPage: number | null;
  };
}

export interface CreateStudentData {
  firstname: string;
  lastname: string;
  email: string;
  password: string;
  mobileNo: string;
  instituteId: string;
  country?: string;
  state?: string;
  city?: string;
  community?: string;
  status?: "active" | "inactive";
}


export interface ReshareCredentialsResponse {
  success: boolean;
  message: string;
  data?: {
    studentId: string;
    username: string;
    email: string;
    name: string;
  };
}
export interface ExportResponse<T> {
  status: boolean;
  message?: string;
  data: T[];
  totalCount: number;
}



export interface PaidFeeEntry {
  date?: string;
  amount: number;
  description?: string;
}

export interface PaidFeeRecord {
  _id: string;
  studentId: string;
  studentCode?: string;
  instituteId: string;
  programId?: string;
  year: number;
  entries: PaidFeeEntry[];
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface YearOption {
  value: number;
  label: string;

  hasEntry: boolean;
  hasSnapshot: boolean;
}

export interface AddPaidFeeResponse {
  success: boolean;
  message: string;
  data: PaidFeeRecord;
}



export interface YearFeePayload {
  year: number;
  source: "studentFeeStructure" | "feeConfiguration";

  academicYear: string | null;
  courseId: string | null;
  courseName: string;

  totalAmount: number;
  tuitionFee: number;
  otherFee: number;
  otherFeeDescription?: string;

  concessionPercentage: number;
  concessionName: string;
  appliedReferrals: Array<{
    referralId: string;
    name: string;
    percentage: number;
  }>;
  tuitionConcession: number;
  otherFeeConcession: number;
  concessionAmount: number;

  // 🔹 Given-amount block
  givenAmount?: number;
  givenEntries?: Array<{
    date: string;
    amount: number;
    description?: string;
  }>;

  paymentOption: {
    paymentOptionId: string;
    name: string;
    type: "full_payment" | "installment";
    installments: Array<{
      number: number;
      amount: number;
      tuitionFee: number;
      otherFee: number;
      tuitionConcession?: number;
      otherFeeConcession?: number;
      concessionPercentage?: number;
      payableAmount?: number;
      dueDate: string;
      status: string;
      paidAmount?: number;
      paidDate?: string | null;
      paymentId?: string | null;
      appliedNow?: number; // 🔹 ADDED
    }>;
  } | null;

  paymentOptions?: Array<{
    paymentOptionId: string;
    name: string;
    type: "full_payment" | "installment";
    installments: Array<{
      number: number;
      amount: number;
      tuitionFee: number;
      otherFee: number;
      dueDate: string;
    }>;
  }>;
}

export interface GetPaidFeesResponse {
  success: boolean;
  data: {
    years: YearFeePayload[];
    paidFees: PaidFeeRecord[];
    grandTotal: number;
    courseYears: number;
    yearOptions: YearOption[];
    student: {
      _id: string;
      studentId: string;
      firstname: string;
      lastname: string;
      programId?: string;
      instituteId: string;
      academicYear?: string;
      year?: string | number;
    };
  };
}


/* =======================
   Student Fee Structure
======================= */

export interface UpsertStudentFeeStructurePayload {
  studentId: string;
  programId: string;
  instituteId: string;
  year: number;
  academicYear?: string;
  courseName?: string;

  totalAmount: number;
  tuitionFee: number;
  otherFee: number;
  otherFeeDescription?: string;

  concessionPercentage: number;
  tuitionConcession: number;
  otherFeeConcession: number;
  concessionAmount: number;
  concessionName?: string;
  appliedReferrals?: Array<{
    referralId: string;
    name: string;
    percentage: number;
  }>;

  paymentOption: {
    paymentOptionId: string;
    type: "full_payment" | "installment";
    name: string;
    installments: Array<{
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
    }>;
  };

  givenAmount: number;
  givenEntries: Array<{
    date: string;
    amount: number;
    description?: string;
  }>;
  offer?: boolean;
  editReason?: string;
}

export interface UpsertStudentFeeStructureResponse {
  success: boolean;
  message: string;
  data: any;
}


/* =======================
   Axios Instance
======================= */

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);


/* =======================
   Paid Fee APIs
======================= */

export async function upsertStudentFeeStructureRequest(
  payload: UpsertStudentFeeStructurePayload
): Promise<UpsertStudentFeeStructureResponse> {
  try {
    const res = await api.post(
      "/studentfeestructure/upsert",
      payload
    );
    return res.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
      "Failed to save student fee structure."
    );
  }
}

export async function getPaidFeesRequest(
  studentId: string
): Promise<GetPaidFeesResponse> {
  try {
    const res = await api.get(`/paid-fees/${studentId}`);
    return res.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to fetch paid fees."
    );
  }
}


/* =======================
   New & Admitted Students API
======================= */

export async function getNewAndAdmittedStudentsRequest({
  page = 1,
  limit = 10,
  search = "",
  instituteId,
}: {
  page?: number;
  limit?: number;
  search?: string;
  instituteId?: string;
}): Promise<NewAndAdmittedStudentsResponse> {
  try {
    const params: Record<string, any> = {
      page,
      limit,
      search,
    };

    // Only superadmin needs this — harmless to omit for admins
    if (instituteId && instituteId !== "all") {
      params.instituteId = instituteId;
    }

    const response = await api.get<NewAndAdmittedStudentsResponse>(
      "/student/new-and-admitted",
      { params }
    );

    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
      "Failed to load students. Please try again."
    );
  }
}


/* =======================
   Admin Edit Registration Details
======================= */

export interface StudentRegistrationPayload {
  firstname: string;
  lastname: string;
  email: string;
  mobileNo: string;
  country: string;
  state: string;
  city: string;
}

export async function updateStudentRegistrationRequest(
  studentId: string,
  payload: StudentRegistrationPayload
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await api.put(`/student/admin/registration/${studentId}`, payload);
    return res.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to update student details."
    );
  }
}

/* =======================
   Admin Change Student Password
======================= */

export interface AdminChangeStudentPasswordPayload {
  studentId: string;
  newPassword: string;
}

export interface AdminChangeStudentPasswordPayload {
  studentId: string;
  newPassword: string;
}

export async function adminChangeStudentPasswordRequest({
  studentId,
  newPassword,
}: AdminChangeStudentPasswordPayload): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    const res = await api.put(`/student/admin/change-password/${studentId}`, {
      password: newPassword,
    });
    return res.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to change password."
    );
  }
}
/* =======================
   Student APIs
======================= */

/** 📄 List Students (pagination + filters) */
export async function listStudentsRequest({
  page = 1,
  limit = 10,
  search = "",
  status = "all",
  instituteId = "all",
  academicYear = "all",
  bloodGroup = "all",
  bloodDonate = "all",
  hostelWilling = "all",
  quota = "all",
  country = "all",
  state = "all",
  city = "all",
  program,
  year,
  feedbackRating = "all",
  familyOccupation = "all",
  startCutoff,
  community,
  endCutoff,
}: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  instituteId?: string;
  academicYear?: string;
  bloodGroup?: string;
  program?: string | string[];
  year?: string[];
  bloodDonate?: string;
  hostelWilling?: string;
  quota?: string;
  country?: string;
  state?: string;
  city?: string | string[];
  feedbackRating?: string;
  familyOccupation?: string;
  startCutoff?: number;
  endCutoff?: number;
  community?: string | string[];
}) {
  try {
    const params: any = {
      page,
      limit: limit,
      search,
      status,
      instituteId,
      academicYear,
      bloodGroup,
      bloodDonate,
      hostelWilling,
      quota,
      country,
      state,
      feedbackRating,
      familyOccupation,
    };

    //  multi-city safe handling
    if (city !== "all") {
      params.city = city;
    }
    // 🔥 Cutoff range
    if (startCutoff !== undefined) {
      params.startCutoff = startCutoff;
    }
    if (year) {
      params.year = year;
    }
    if (program) {
      params.program = program;
    }
    if (endCutoff !== undefined) {
      params.endCutoff = endCutoff;
    }

    if (community && community !== "all") {
      params.community = community;
    }

    const response = await api.get("/student", { params });
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
      "Failed to load students. Please try again."
    );
  }
}

export async function exportStudentsRequest({
  search = "",
  status = "all",
  instituteId = "all",
  academicYear = "all",
  bloodGroup = "all",
  bloodDonate = "all",
  hostelWilling = "all",
  quota = "all",
  country = "all",
  program,
  year,
  state = "all",
  city = "all",
  feedbackRating = "all",
  familyOccupation = "all",
  startCutoff,
  endCutoff,
  community,
}: {
  search?: string;
  status?: string;
  instituteId?: string;
  academicYear?: string;
  program?: string | string[];
  year?: string[];
  bloodGroup?: string;
  bloodDonate?: string;
  hostelWilling?: string;
  quota?: string;
  country?: string;
  state?: string;
  city?: string | string[];
  feedbackRating?: string;
  familyOccupation?: string;
  startCutoff?: number;
  endCutoff?: number;
  community?: string | string[];
}) {
  try {
    const params: any = {
      search,
      status,
      instituteId,
      academicYear,
      bloodGroup,
      bloodDonate,
      hostelWilling,
      quota,
      country,
      state,
      feedbackRating,
      familyOccupation,
    };

    // Handle multi-city safely
    if (city !== "all") {
      params.city = city;
    }

    if (startCutoff !== undefined) {
      params.startCutoff = startCutoff;
    }
    if (year) {
      params.year = year;
    }
    if (program) {
      params.program = program;
    }

    if (endCutoff !== undefined) {
      params.endCutoff = endCutoff;
    }
    if (community && community !== "all") {
      params.community = community;
    }

    const response = await api.get<ExportResponse<Student>>("/student/export", { params });
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to export students."
    );
  }
}


/** 👤 Get Single Student */
export async function getStudentRequest(studentId: string) {
  try {
    const response = await api.get(`/student/${studentId}`);
    // Merge courseYears into data object
    return {
      ...response?.data?.data,
      courseYears: response?.data?.courseYears || 0
    };
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to fetch student details."
    );
  }
}
export async function uploadStudentImageByAdmin(
  studentId: string,
  file: File
): Promise<{ success: boolean; message: string; filename: string }> {
  try {
    // Create FormData
    const formData = new FormData();
    formData.append("studentImage", file);

    // Make API request
    const response = await api.post(
      `/student/admin/upload-image/${studentId}`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to upload student image"
    );
  }
}
/** 🎓 Get Overall Referrals By Institute (Student ID based) */

export async function reshareCredentialsRequest(
  studentId: string
): Promise<ReshareCredentialsResponse> {
  try {
    const response = await api.post<ReshareCredentialsResponse>(
      `/student/reshare-credentials/${studentId}`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to reshare credentials. Please try again."
    );
  }
}

export async function getOverallReferralsByInstitute(studentId: string) {
  try {
    const response = await api.get(
      `/student/overall-referrals/${studentId}`
    );

    return response.data;

  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
      "Failed to fetch referrals."
    );
  }
}
export function validateStudentImage(file: File): boolean {
  // Allowed file types
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

  // Max file size (5MB)
  const maxSize = 5 * 1024 * 1024;

  // Check file type
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only PNG, WebP, and JPEG images are allowed");
  }

  // Check file extension
  const extension = "." + file.name.split(".").pop()?.toLowerCase();
  if (!allowedExtensions.includes(extension)) {
    throw new Error("Invalid file extension. Only .jpg, .jpeg, .png, .webp are allowed");
  }

  // Check file size
  if (file.size > maxSize) {
    throw new Error("File size must be less than 5MB");
  }

  return true;
}
/** ➕ Create Student */
export async function createStudentRequest(data: CreateStudentData) {
  try {
    const response = await api.post("/student", data);
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to create student."
    );
  }
}

/** ✏️ Update Student */
export async function updateStudentRequest(
  studentId: string,
  data: Partial<CreateStudentData>
) {
  try {
    const response = await api.put(`/student/${studentId}`, data);
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to update student."
    );
  }
}

/** 🔁 Toggle Student Status */
export async function toggleStudentStatusRequest(
  studentId: string,
  status: "active" | "inactive"
) {
  try {
    const response = await api.put(`/student/${studentId}`, { status });
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to update student status."
    );
  }
}

export async function updateStudentIndividualRequest(
  studentId: string,
  data: any
) {
  try {
    const response = await api.put(`/student/${studentId}`, data);
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to update student details."
    );
  }
}



/**  Delete Student (if enabled) */
export async function deleteStudentRequest(studentId: string) {
  try {
    const response = await api.delete(`/student/${studentId}`);
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || "Failed to delete student."
    );
  }
}

export default api;


/** 🔁 Bulk change program of students (and their applications) */
export async function bulkChangeProgramRequest(payload: {
  instituteId?: string;
  fromProgramId: string;
  toProgramId?: string;
  confirmText?: string;
  dryRun?: boolean;
}) {
  try {
    const response = await api.post("/student/bulk-program-change", payload);
    return response.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || "Failed to change program.");
  }
}


export interface BulkPromoteSkipped {
  _id: string;
  name: string;
  studentId: string;
  reason: string;
}

export interface BulkPromoteSummary {
  fromYear: number;
  toYear: number;
  total: number;
  eligible: number;
  skippedCount: number;
  skipped: BulkPromoteSkipped[];
  promoted?: number;
}

/** 🎓 Bulk promote students to the next year (final-year students are skipped) */
export async function bulkPromoteYearRequest(payload: {
  instituteId?: string;
  programId?: string;
  fromYear?: number;
  confirmText?: string;
  dryRun?: boolean;
}): Promise<{ success: boolean; message?: string; data: BulkPromoteSummary }> {
  try {
    const response = await api.post("/student/bulk-year-promote", payload);
    return response.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || "Failed to promote students.");
  }
}
