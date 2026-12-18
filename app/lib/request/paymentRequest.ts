// paymentRequest.ts
// ------------------------------------------------------
// Frontend API client for all Payment endpoints
// ------------------------------------------------------

import axios from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// ---------------- REQUEST INTERCEPTOR ----------------
api.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("token");
      if (token) config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ---------------- RESPONSE INTERCEPTOR ----------------
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== "undefined") {
      const status = error?.response?.status;
      const message = error?.response?.data?.message;

      if (status === 401 || message === "SESSION_EXPIRED") {
        localStorage.removeItem("token");
        window.location.href = "/";
      }
    }
    return Promise.reject(error);
  }
);

// ======================================================
// TYPES
// ======================================================

/** Matches the backend `pagination` object exactly. */
export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedResponse<T> {
  success: boolean;
  message?: string;
  data: T[];
  pagination: Pagination;
}

export type PaymentGateway = "razorpay" | "instamojo" | "ccavenue";
export type PaymentStatus = "pending" | "paid" | "failed";

export interface PaidPaymentStudent {
  _id: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  mobileNo?: string;
  username?: string;
  studentId?: string;
}

export interface PaidPaymentInstitute {
  _id: string;
  name?: string;
  instituteName?: string;
  code?: string;
  instituteId?: string;
}

export interface PaidPayment {
  _id: string;
  studentId: string;
  instituteId: string;
  student: PaidPaymentStudent | null;
  institute: PaidPaymentInstitute | null;
  applicationId: string;
  amount: number;
  gstAmount: number;
  totalAmount: number;
  orderId: string;
  paymentId?: string;
  status: PaymentStatus;
  gateway: PaymentGateway;
  createdAt: string;
  updatedAt: string;
}

export interface PaidPaymentSummary {
  totalPaidAmount: number;
  totalBaseAmount: number;
  totalGst: number;
  totalPaidCount: number;
}

export interface PaidPaymentsFiltersEcho {
  startDate: string | null;
  endDate: string | null;
  search: string | null;
  gateway: string;
  instituteId: string | null;
}

export interface PaidPaymentsResponse
  extends PaginatedResponse<PaidPayment> {
  summary: PaidPaymentSummary;
  filters: PaidPaymentsFiltersEcho;
}

// ======================================================
// GET ALL PAID PAYMENTS
// ======================================================
export interface GetPaidPaymentsParams {
  page?: number;
  limit?: number;
  search?: string;
  startDate?: string;
  endDate?: string;
  gateway?: PaymentGateway | "all";
  instituteId?: string;
}


// ======================================================
// EXPORT PAID PAYMENTS
// ======================================================
export interface ExportResponse<T> {
  success: boolean;
  message?: string;
  data: T[];
  totalCount: number;
}

// ======================================================
// ADVANCE TOKEN PAYMENT TYPES
// ======================================================
export interface AdvanceTokenPaymentStudent {
  _id: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  mobileNo?: string;
  username?: string;
  studentId?: string;
}

export interface AdvanceTokenPaymentInstitute {
  _id: string;
  name?: string;
  instituteName?: string;
  code?: string;
  instituteId?: string;
}

export interface AdvanceTokenPayment {
  _id: string;
  studentId: string;
  instituteId: string;
  student: AdvanceTokenPaymentStudent | null;
  institute: AdvanceTokenPaymentInstitute | null;
  applicationId: string;
  programId: string;
  academicYear: string;

  amount: number;
  gstAmount: number;
  totalAmount: number;

  orderId: string;
  paymentId?: string;

  status: PaymentStatus;
  gateway: PaymentGateway;

  adjusted: boolean;
  adjustedAt?: string | null;
  adjustedIntoYear?: number | null;

  createdAt: string;
  updatedAt: string;
}

export interface AdvanceTokenPaymentSummary {
  totalPaidAmount: number;
  totalBaseAmount: number;
  totalGst: number;
  totalPaidCount: number;
}

export interface AdvanceTokenPaymentsFiltersEcho {
  startDate: string | null;
  endDate: string | null;
  search: string | null;
  gateway: string;
  instituteId: string | null;
}

export interface AdvanceTokenPaymentsResponse
  extends PaginatedResponse<AdvanceTokenPayment> {
  summary: AdvanceTokenPaymentSummary;
  filters: AdvanceTokenPaymentsFiltersEcho;
}

export interface GetAdvanceTokenPaymentsParams {
  page?: number;
  limit?: number;
  search?: string;
  startDate?: string;
  endDate?: string;
  gateway?: PaymentGateway | "all";
  instituteId?: string;
}

export type ExportAdvanceTokenPaymentsParams = Omit<
  GetAdvanceTokenPaymentsParams,
  "page" | "limit"
>;

export interface ExportAdvanceTokenPaymentsResponse {
  success: boolean;
  message?: string;
  data: AdvanceTokenPayment[];
  totalCount: number;
  filters?: AdvanceTokenPaymentsFiltersEcho;
}




export type ExportPaidPaymentsParams = Omit<
  GetPaidPaymentsParams,
  "page" | "limit"
>;

export interface ExportPaidPaymentsResponse {
  success: boolean;
  message?: string;
  data: PaidPayment[];
  totalCount: number;
  filters?: PaidPaymentsFiltersEcho;
}

export async function getPaidPayments(
  params?: GetPaidPaymentsParams
): Promise<PaidPaymentsResponse> {
  try {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", String(params.page));
    if (params?.limit) query.append("limit", String(params.limit));
    if (params?.search) query.append("search", params.search);
    if (params?.startDate) query.append("startDate", params.startDate);
    if (params?.endDate) query.append("endDate", params.endDate);
    if (params?.gateway && params.gateway !== "all") {
      query.append("gateway", params.gateway);
    }
    if (params?.instituteId) {
      query.append("instituteId", params.instituteId);
    }

    const response = await api.get<PaidPaymentsResponse>(
      `/payments/paid?${query.toString()}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to fetch paid payments."));
  }
}

// ======================================================
// GET ALL PAYMENTS
// ======================================================
export interface GetPaymentsParams {
  page?: number;
  limit?: number;
  status?: PaymentStatus | "all";
  gateway?: PaymentGateway | "all";
  instituteId?: string;
}

export async function getAllPayments(params?: GetPaymentsParams) {
  try {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", String(params.page));
    if (params?.limit) query.append("limit", String(params.limit));
    if (params?.status && params.status !== "all") {
      query.append("status", params.status);
    }
    if (params?.gateway && params.gateway !== "all") {
      query.append("gateway", params.gateway);
    }
    if (params?.instituteId) {
      query.append("instituteId", params.instituteId);
    }

    const response = await api.get<PaginatedResponse<PaidPayment>>(
      `/payments?${query.toString()}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to fetch payments."));
  }
}



export async function exportPaidPayments(
  params?: ExportPaidPaymentsParams
): Promise<ExportPaidPaymentsResponse> {
  try {
    const query = new URLSearchParams();
    if (params?.search) query.append("search", params.search);
    if (params?.startDate) query.append("startDate", params.startDate);
    if (params?.endDate) query.append("endDate", params.endDate);
    if (params?.gateway && params.gateway !== "all") {
      query.append("gateway", params.gateway);
    }
    if (params?.instituteId) {
      query.append("instituteId", params.instituteId);
    }

    const response = await api.get<ExportPaidPaymentsResponse>(
      `/payments/paid/export?${query.toString()}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to export paid payments."));
  }
}



// ======================================================
// GET ALL PAID ADVANCE TOKEN PAYMENTS
// ======================================================
export async function getPaidAdvanceTokenPayments(
  params?: GetAdvanceTokenPaymentsParams
): Promise<AdvanceTokenPaymentsResponse> {
  try {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", String(params.page));
    if (params?.limit) query.append("limit", String(params.limit));
    if (params?.search) query.append("search", params.search);
    if (params?.startDate) query.append("startDate", params.startDate);
    if (params?.endDate) query.append("endDate", params.endDate);
    if (params?.gateway && params.gateway !== "all") {
      query.append("gateway", params.gateway);
    }
    if (params?.instituteId) {
      query.append("instituteId", params.instituteId);
    }

    const response = await api.get<AdvanceTokenPaymentsResponse>(
      `/advancetoken-amount/paid?${query.toString()}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(
      extractError(error, "Failed to fetch advance token payments.")
    );
  }
}

// ======================================================
// EXPORT PAID ADVANCE TOKEN PAYMENTS
// ======================================================
export async function exportPaidAdvanceTokenPayments(
  params?: ExportAdvanceTokenPaymentsParams
): Promise<ExportAdvanceTokenPaymentsResponse> {
  try {
    const query = new URLSearchParams();
    if (params?.search) query.append("search", params.search);
    if (params?.startDate) query.append("startDate", params.startDate);
    if (params?.endDate) query.append("endDate", params.endDate);
    if (params?.gateway && params.gateway !== "all") {
      query.append("gateway", params.gateway);
    }
    if (params?.instituteId) {
      query.append("instituteId", params.instituteId);
    }

    const response = await api.get<ExportAdvanceTokenPaymentsResponse>(
      `/advancetoken-amount/paid/export?${query.toString()}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(
      extractError(error, "Failed to export advance token payments.")
    );
  }
}

// ======================================================
// TUITION FEE (Fee Collection + Payment History)
// ======================================================
export type TuitionGateway = PaymentGateway | "manual";
export type CollectionStatus = "cleared" | "partial" | "pending";

export interface TuitionStudent {
  _id: string;
  studentId?: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  mobileNo?: string;
  username?: string;
}

export interface TuitionInstitute {
  _id: string;
  instituteId?: string;
  name?: string;
}

export interface TuitionInstallmentRow {
  number: number;
  amount: number;
  payableAmount: number;
  appliedNow: number;
  dueDate?: string;
  status: "pending" | "paid" | "partial" | "overdue";
  paidAmount: number;
  paidDate?: string;
}

export interface TuitionCollectionPayment {
  _id: string;
  amount: number;
  gstAmount: number;
  totalAmount: number;
  gateway: TuitionGateway;
  installmentNumber?: number;
  orderId?: string;
  paymentId?: string;
  paidDate?: string;
  createdAt?: string;
  remarks?: string;
}

export interface TuitionGivenEntry {
  date: string;
  amount: number;
  description?: string;
}

export interface TuitionCollectionRow {
  _id: string;
  studentObjectId: string;
  studentCode?: string;
  student: TuitionStudent | null;
  institute: TuitionInstitute | null;
  instituteId: string;
  programId?: string;
  courseName: string;
  year: number;
  academicYear?: string;
  paymentOptionId: string;
  paymentOptionName: string;
  paymentOptionType: string;

  tuitionFee: number;
  otherFee: number;
  tuitionConcession: number;
  otherFeeConcession: number;
  concessionPercentage: number;
  concessionName: string;

  /** Total tuition amount payable after concession */
  netPayable: number;
  paidOnline: number;
  paidManual: number;
  /** Manually entered ("given") amount */
  enteredAmount: number;
  collected: number;
  balance: number;
  collectionStatus: CollectionStatus;

  installments: TuitionInstallmentRow[];
  givenEntries: TuitionGivenEntry[];
  payments: TuitionCollectionPayment[];

  createdAt: string;
  updatedAt: string;
}

export interface TuitionCollectionSummary {
  totalStudents: number;
  totalNetPayable: number;
  totalPaidOnline: number;
  totalPaidManual: number;
  totalEntered: number;
  totalCollected: number;
  totalBalance: number;
  clearedCount: number;
  partialCount: number;
  pendingCount: number;
}

export interface GetTuitionCollectionParams {
  page?: number;
  limit?: number;
  search?: string;
  academicYear?: string;
  programId?: string;
  year?: string;
  status?: CollectionStatus | "due" | "all";
  instituteId?: string;
}

export interface TuitionCollectionResponse
  extends PaginatedResponse<TuitionCollectionRow> {
  summary: TuitionCollectionSummary;
}

export interface TuitionHistoryRow {
  _id: string;
  studentId: string;
  instituteId: string;
  student: TuitionStudent | null;
  institute: TuitionInstitute | null;
  courseId: string;
  courseName: string;
  academicYear: string;
  year: string;
  installmentNumber: number;
  paymentOptionName?: string;
  paymentType?: string;
  originalAmount: number;
  concessionAmount?: number;
  amount: number;
  gstAmount: number;
  totalAmount: number;
  orderId: string;
  paymentId?: string;
  status: PaymentStatus;
  gateway: TuitionGateway;
  isManual: boolean;
  remarks?: string;
  recordedBy?: string;
  paidDate?: string;
  createdAt: string;
}

export interface TuitionHistorySummary {
  totalPaidAmount: number;
  totalBaseAmount: number;
  totalGst: number;
  totalConcession: number;
  onlineAmount: number;
  manualAmount: number;
  onlineCount: number;
  manualCount: number;
  totalPaidCount: number;
}

export interface GetTuitionHistoryParams {
  page?: number;
  limit?: number;
  search?: string;
  startDate?: string;
  endDate?: string;
  gateway?: TuitionGateway | "online" | "all";
  status?: PaymentStatus | "all";
  academicYear?: string;
  programId?: string;
  year?: string;
  instituteId?: string;
}

export interface TuitionHistoryResponse
  extends PaginatedResponse<TuitionHistoryRow> {
  summary: TuitionHistorySummary;
}

const buildQuery = (params: Record<string, unknown> | undefined) => {
  const q = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "" || v === "all") return;
    q.append(k, String(v));
  });
  return q.toString();
};

export async function getTuitionCollection(
  params?: GetTuitionCollectionParams
): Promise<TuitionCollectionResponse> {
  try {
    const response = await api.get<TuitionCollectionResponse>(
      `/tuition-fee/admin/collection?${buildQuery(params as Record<string, unknown>)}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to fetch tuition fee collection."));
  }
}

export async function exportTuitionCollection(
  params?: Omit<GetTuitionCollectionParams, "page" | "limit">
): Promise<{
  success: boolean;
  data: TuitionCollectionRow[];
  totalCount: number;
  summary: TuitionCollectionSummary;
}> {
  try {
    const response = await api.get(
      `/tuition-fee/admin/collection/export?${buildQuery(params as Record<string, unknown>)}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to export tuition fee collection."));
  }
}

export async function getTuitionPaymentHistory(
  params?: GetTuitionHistoryParams
): Promise<TuitionHistoryResponse> {
  try {
    const response = await api.get<TuitionHistoryResponse>(
      `/tuition-fee/admin/history?${buildQuery(params as Record<string, unknown>)}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to fetch tuition payment history."));
  }
}

export async function exportTuitionPaymentHistory(
  params?: Omit<GetTuitionHistoryParams, "page" | "limit">
): Promise<{
  success: boolean;
  data: TuitionHistoryRow[];
  totalCount: number;
  summary: TuitionHistorySummary;
}> {
  try {
    const response = await api.get(
      `/tuition-fee/admin/history/export?${buildQuery(params as Record<string, unknown>)}`
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to export tuition payment history."));
  }
}

// ----- Filter dropdown options (Academic Year + Program) -----
export interface TuitionFilterOptions {
  academicYears: string[];
  programs: { value: string; label: string }[];
}

export async function getTuitionFilterOptions(
  instituteId?: string
): Promise<TuitionFilterOptions> {
  try {
    const response = await api.get<{
      success: boolean;
      data: TuitionFilterOptions;
    }>(`/tuition-fee/admin/filters?${buildQuery({ instituteId })}`);
    return response.data.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to load filter options."));
  }
}

// ----- Tuition Fee permissions + manual payment CRUD -----
export interface TuitionPermissions {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  filter: boolean;
  download: boolean;
}

export async function getMyTuitionPermissions(): Promise<TuitionPermissions> {
  try {
    const response = await api.get<{ success: boolean; data: TuitionPermissions }>(
      "/tuition-fee/admin/permissions"
    );
    return response.data.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to load permissions."));
  }
}

export interface ManualTuitionPaymentPayload {
  studentId: string; // Student _id
  year: number;
  installmentNumber: number;
  paymentOptionId: string;
  amount: number;
  transactionId: string;
  paymentDate?: string;
  remarks?: string;
}

export async function createManualTuitionPayment(
  payload: ManualTuitionPaymentPayload
) {
  try {
    const response = await api.post("/tuition-fee/manual-payment", payload);
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to record manual payment."));
  }
}

export interface UpdateManualTuitionPaymentPayload {
  amount?: number;
  transactionId?: string;
  paymentDate?: string;
  remarks?: string;
}

export async function updateManualTuitionPayment(
  id: string,
  payload: UpdateManualTuitionPaymentPayload
) {
  try {
    const response = await api.put(`/tuition-fee/admin/payment/${id}`, payload);
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to update manual payment."));
  }
}

export async function deleteManualTuitionPayment(id: string) {
  try {
    const response = await api.delete(`/tuition-fee/admin/payment/${id}`);
    return response.data;
  } catch (error: unknown) {
    throw new Error(extractError(error, "Failed to delete manual payment."));
  }
}

// ======================================================
// HELPERS
// ======================================================
function extractError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}