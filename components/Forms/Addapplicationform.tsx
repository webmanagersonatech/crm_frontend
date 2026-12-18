"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import Select from "react-select"
import { toast } from "react-toastify";

import { getActiveInstitutions } from "@/app/lib/request/institutionRequest"
import { getFormByInstituteId } from "@/app/lib/request/formManager"
import { createApplication, getApplicationById, updateApplication } from "@/app/lib/request/application"
import { getSettingsByInstitute } from "@/app/lib/request/settingRequest"
import SignatureCanvas from 'react-signature-canvas';
import { getLeadsByPhone } from "@/app/lib/request/leadRequest";
import { Country, State, City } from "country-state-city"
import { toISTDateString } from "@/app/lib/istDate";


interface OptionType {
    value: string
    label: string
}

type SelectedLead = {
    _id: string;
    instituteId?: string;
    candidateName?: string;
    program?: string;
    programId?: string;
    phoneNumber?: string;
    dateOfBirth?: string;
    country?: string;
    state?: string;
    city?: string;
    status?: string;
};



type Tab = "personal" | "education"

export default function AddApplicationForm({
    instituteId,
    LeadId,
    isEdit = false,
    applicationId,
    onSuccess,
    refetch,
    selectedLead,
    applicationSource,
}: {
    instituteId?: string
    applicationId?: string
    LeadId?: string
    isEdit?: boolean
    selectedLead?: SelectedLead;
    applicationSource?: "online" | "offline" | "lead";
    onSuccess?: () => void
    refetch?: () => Promise<void>
}) {
    const router = useRouter()
    const [loading, setLoading] = useState(false)
    const [institutions, setInstitutions] = useState<OptionType[]>([])
    const [selectedInstitute, setSelectedInstitute] = useState("")
    const [programOptions, setProgramOptions] = useState<OptionType[]>([])
    const [programId, setProgramId] = useState("")
    const [userDepartments, setUserDepartments] = useState<string[]>([]);
    const [formConfig, setFormConfig] = useState<any>(null)
    const [minApplicantAge, setMinApplicantAge] = useState<number | null>(null)
    const [formData, setFormData] = useState<Record<string, any>>({})
    const [files, setFiles] = useState<Record<string, File>>({})
    const [activeTab, setActiveTab] = useState<Tab>("personal")
    const [showCustomField, setShowCustomField] = useState(false)
    const [showAcademicYear, setShowAcademicYear] = useState(false)
    const [academicYear, setAcademicYear] = useState<string>('')
    const [startYear, setStartYear] = useState<OptionType | null>(null)
    const [endYear, setEndYear] = useState<OptionType | null>(null)
    const [sameAddress, setSameAddress] = useState(false);
    const [signatures, setSignatures] = useState<Record<string, SignatureCanvas | null>>({});
    const [signaturesData, setSignaturesData] = useState<Record<string, string>>({});
    const signaturesLoaded = useRef<Record<string, boolean>>({}); // Track loaded signatures
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    // ── Matched leads (phone → lead) ──────────────────
    const [matchedLeads, setMatchedLeads] = useState<
        { leadId: string; leadName: string; phoneNumber: string; status: string; leadGivenBy: string }[]
    >([]);
    const [matchedLeadsLoading, setMatchedLeadsLoading] = useState(false);
    const [matchedLeadsSearched, setMatchedLeadsSearched] = useState(false);
    const [pickedLeadId, setPickedLeadId] = useState<string>("");
    const countryOptions = Country.getAllCountries().map(c => ({
        value: c.isoCode,
        label: c.name,
    }))

    const [showInstituteDropdown, setShowInstituteDropdown] = useState(true)
    const [newField, setNewField] = useState({
        tab: "personal" as Tab,
        sectionName: "",
        fieldName: "",
        fieldType: "",
        options: "",
        required: false,
    })
    // Add this function after your existing validation functions

    const signatureRefs = useRef<Record<string, SignatureCanvas | null>>({});

    useEffect(() => {
        if (!formConfig) return;

        // 🎯 Idhula irukka fields required auto-maari aagadhu
        const EXCLUDE_FROM_AUTO_REQUIRED = [
            "Class 12 Backlogs", "Diploma Backlogs"
        ];

        const updateRequiredFields = (details: any[]) => {
            return details.map((section: any) => ({
                ...section,
                fields: section.fields.map((field: any) => {
                    // ✅ EXCLUDE list la irundha - required change panna vendam
                    if (EXCLUDE_FROM_AUTO_REQUIRED.includes(field.fieldName)) {
                        return field; // Original required value ah ve vitru
                    }

                    if (!field.showWhen) return field;

                    const conditionMet =
                        formData[field.showWhen.field] === field.showWhen.value;

                    return {
                        ...field,
                        required: conditionMet ? true : false,
                    };
                }),
            }));
        };

        setFormConfig((prev: any) => ({
            ...prev,
            personalDetails: updateRequiredFields(prev.personalDetails || []),
            educationDetails: updateRequiredFields(prev.educationDetails || []),
        }));
    }, [formData]);


    // Auto-search leads when Contact Number changes (debounced)
    useEffect(() => {
        if (!selectedInstitute) return;
        if (isEdit) return;              // don't interfere with edit mode
        if (LeadId) return;              // leadId already supplied from props

        const phone = formData["Contact Number"];
        const digits = String(phone ?? "").replace(/\D/g, "").slice(-10);

        // Reset when input is too short
        if (digits.length < 10) {
            setMatchedLeads([]);
            setMatchedLeadsSearched(false);
            setPickedLeadId("");
            return;
        }

        let cancelled = false;
        const t = setTimeout(async () => {
            try {
                setMatchedLeadsLoading(true);
                setMatchedLeadsSearched(false);

                const res = await getLeadsByPhone(digits, selectedInstitute);
                if (cancelled) return;

                const list = res?.success ? res.data || [] : [];
                setMatchedLeads(list);

                // Auto-pick when exactly one match
                if (list.length === 1) {
                    setPickedLeadId(list[0].leadId);
                } else if (list.length === 0) {
                    setPickedLeadId("");
                }

                setMatchedLeadsSearched(true);
            } catch {
                if (!cancelled) {
                    setMatchedLeads([]);
                    setMatchedLeadsSearched(true);
                }
            } finally {
                if (!cancelled) setMatchedLeadsLoading(false);
            }
        }, 500);

        return () => {
            cancelled = true;
            clearTimeout(t);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData["Contact Number"], selectedInstitute, isEdit, LeadId]);


    const validateField = (field: any, value: any): string => {
        // Required field validation
        if (field.required && (!value || value.toString().trim() === "")) {
            return `${field.fieldName} is required`;
        }

        if (value && value.toString().trim() !== "") {
            // Email validation
            if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                return "Invalid email format";
            }

            // Date of birth validation
            if (field.type === "date" && field.fieldName.toLowerCase().includes("date of birth")) {
                if (!isValidDOB(value)) {
                    return `Student must be at least ${minApplicantAge ?? 16} years old and DOB cannot be in the future`;
                }
            }

            // MIN LENGTH VALIDATION - NEW
            if (field.minLength && value.toString().length < field.minLength) {
                return `${field.fieldName} must be at least ${field.minLength} characters`;
            }

            // MAX LENGTH VALIDATION (already exists in your inputs)
            if (field.maxLength && value.toString().length > field.maxLength) {
                return `${field.fieldName} cannot exceed ${field.maxLength} characters`;
            }

            if (
                field.minValue !== undefined &&
                !isNaN(Number(value)) &&
                Number(value) < field.minValue
            ) {
                return `${field.fieldName} must be at least ${field.minValue}`;
            }

            // Max Value
            if (
                field.maxValue !== undefined &&
                !isNaN(Number(value)) &&
                Number(value) > field.maxValue
            ) {
                return `${field.fieldName} cannot exceed ${field.maxValue}`;
            }
        }


        return "";
    };

    useEffect(() => {
        if (sameAddress) {
            setFormData((prev) => ({
                ...prev,

                "Permanent  Country": prev["Country"] || "",
                "Permanent  State": prev["State"] || "",
                "Permanent City": prev["City"] || "",
                "Permanent Pincode": prev["Pincode"] || "",
                "Permanent Address": prev["Address"] || "",
            }));
        }
    }, [
        sameAddress,
        formData["Country"],
        formData["State"],
        formData["City"],
        formData["Pincode"],
        formData["Address"],
    ]);

    useEffect(() => {
        const relationship =
            formData["Relationship with Emergency Contact Person"];

        if (!relationship) return;

        if (relationship === "Father") {
            setFormData((prev) => ({
                ...prev,
                "Emergency Contact Name":
                    prev["Father Name"] || "",
                "Emergency Contact Person Primary Contact Number":
                    prev["Father Contact No"] || "",
            }));
        }

        if (relationship === "Mother") {
            setFormData((prev) => ({
                ...prev,
                "Emergency Contact Name":
                    prev["Mother Name"] || "",
                "Emergency Contact Person Primary Contact Number":
                    prev["Mother Contact No"] || "",
            }));
        }

        if (relationship === "Guardian") {
            setFormData((prev) => ({
                ...prev,
                "Emergency Contact Name":
                    prev["Guardian Name"] || "",
                "Emergency Contact Person Primary Contact Number":
                    prev["Guardian Contact No"] || "",
            }));
        }
    }, [
        formData["Relationship with Emergency Contact Person"],
        formData["Father Name"],
        formData["Father Contact No"],
        formData["Mother Name"],
        formData["Mother Contact No"],
        formData["Guardian Name"],
        formData["Guardian Contact No"],
    ]);
    // Set default values for Country, State, and Date
    useEffect(() => {
        // Only set defaults if formConfig is loaded and we're not editing an existing application
        if (!formConfig || isEdit) return;

        const updates: Record<string, string> = {};

        // Set default country (India)
        if (!formData["Country"] || formData["Country"].trim() === "") {
            updates["Country"] = "India";
            if (!formData["Permanent  Country"] || formData["Permanent  Country"].trim() === "") {
                updates["Permanent  Country"] = "India";
            }
        }

        // Set default state (Tamil Nadu)
        if (!formData["State"] || formData["State"].trim() === "") {
            updates["State"] = "Tamil Nadu";
            if (!formData["Permanent  State"] || formData["Permanent  State"].trim() === "") {
                updates["Permanent  State"] = "Tamil Nadu";
            }
        }

        // Set default date to today
        if (!formData["Date "] || formData["Date "].trim() === "") {
            const today = new Date();
            updates["Date "] = toISTDateString(today);
        }

        // Apply all updates at once
        if (Object.keys(updates).length > 0) {
            setFormData(prev => ({
                ...prev,
                ...updates
            }));
        }

    }, [formConfig, isEdit]);
    useEffect(() => {
        if (!formConfig?.educationDetails) return;

        const cutoffSection = formConfig.educationDetails.find(
            (section: any) => section.sectionName === "Cutoff Details (12th)"
        );

        if (!cutoffSection) return;

        const hasBiologyField = cutoffSection.fields.some(
            (field: any) => field.fieldName === "Subject3(Biology)"
        );

        const hasMathsField = cutoffSection.fields.some(
            (field: any) => field.fieldName === "Subject3(Mathematics)"
        );

        const isMedicalInstitute = hasBiologyField;
        const isEngineeringInstitute = hasMathsField;

        let physics = parseFloat(formData["Subject1(Physics)"] || "0");
        let chemistry = parseFloat(formData["Subject2(Chemistry)"] || "0");
        let thirdSubject = 0;

        let cutoff = 0;

        if (isMedicalInstitute) {
            // 🩺 Medical cutoff
            thirdSubject = parseFloat(formData["Subject3(Biology)"] || "0");
            cutoff = (physics / 2) + (chemistry / 2) + thirdSubject;

        } else if (isEngineeringInstitute) {
            // ⚙️ Engineering cutoff
            thirdSubject = parseFloat(formData["Subject3(Mathematics)"] || "0");
            cutoff = (physics / 2) + (chemistry / 2) + thirdSubject;

        } else {
            // fallback (optional)
            thirdSubject = parseFloat(
                formData["Subject3(Biology)"] || formData["Subject3(Mathematics)"] || "0"
            );
            cutoff = (physics / 2) + (chemistry / 2) + thirdSubject;
        }

        if (physics > 0 || chemistry > 0 || thirdSubject > 0) {
            const roundedCutoff = Math.round(cutoff * 100) / 100;

            const currentCutoff = parseFloat(formData["Cutoff"] || "0");

            if (Math.abs(roundedCutoff - currentCutoff) > 0.01) {
                setFormData(prev => ({
                    ...prev,
                    "Cutoff": roundedCutoff.toString()
                }));

                setFieldErrors(prev => ({
                    ...prev,
                    "Cutoff": ''
                }));
            }
        } else {
            setFormData(prev => ({
                ...prev,
                "Cutoff": ""
            }));
        }

    }, [
        formData["Subject1(Physics)"],
        formData["Subject2(Chemistry)"],
        formData["Subject3(Biology)"],
        formData["Subject3(Mathematics)"],
        formConfig
    ]);

    useEffect(() => {
        const dob = formData["Date of Birth"];

        if (!dob) {
            setFormData((prev) => ({
                ...prev,
                Age: "",
            }));
            return;
        }

        const birthDate = new Date(dob);
        const today = new Date();

        let age = today.getFullYear() - birthDate.getFullYear();

        const monthDiff = today.getMonth() - birthDate.getMonth();

        if (
            monthDiff < 0 ||
            (monthDiff === 0 && today.getDate() < birthDate.getDate())
        ) {
            age--;
        }

        setFormData((prev) => ({
            ...prev,
            Age: age > 0 ? age.toString() : "",
        }));
    }, [formData["Date of Birth"]]);
    // Add this function after handleFileChange
    const handleBlur = (
        e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;

        // Find the field configuration
        let fieldConfig = null;
        ['personal', 'education'].forEach(tab => {
            formConfig?.[`${tab}Details`]?.forEach((section: any) => {
                const found = section.fields.find((f: any) => f.fieldName === name);
                if (found) fieldConfig = found;
            });
        });

        if (fieldConfig) {
            const error = validateField(fieldConfig, value);
            setFieldErrors(prev => ({
                ...prev,
                [name]: error
            }));
        }
    }




    // const BASE_URL = "http://localhost:4000/uploads/";
    const BASE_URL = "https://hikabackend.sonastar.com/uploads/";


    const renderSignatureField = (field: any) => {
        const existingSignature = formData[field.fieldName];
        const currentSignatureData = signaturesData[field.fieldName] || "";

        return (
            <div className="space-y-2">
                <div className="border rounded p-2 bg-white">
                    <SignatureCanvas
                        ref={(ref) => {
                            if (!ref) return;

                            // Only update if ref changed
                            if (signatureRefs.current[field.fieldName] !== ref) {
                                signatureRefs.current[field.fieldName] = ref;
                                // Only update state if needed for other components
                                setSignatures(prev => ({
                                    ...prev,
                                    [field.fieldName]: ref
                                }));
                            }

                            // Load existing signature if available and not already loaded
                            if (existingSignature && !signaturesData[field.fieldName] && !signaturesLoaded.current[field.fieldName]) {
                                signaturesLoaded.current[field.fieldName] = true;

                                setTimeout(() => {
                                    const img = new Image();
                                    img.onload = () => {
                                        ref.clear();
                                        ref.fromDataURL(existingSignature);
                                        setSignaturesData(prev => ({
                                            ...prev,
                                            [field.fieldName]: existingSignature
                                        }));
                                    };
                                    img.src = existingSignature;
                                }, 100);
                            }
                        }}
                        canvasProps={{
                            className: "signature-canvas w-full h-32 border rounded",
                            style: { border: "1px solid #ccc" }
                        }}
                        backgroundColor="rgb(255,255,255)"
                        onEnd={() => {
                            const currentSig = signatures[field.fieldName];
                            if (currentSig) {
                                const dataUrl = currentSig.toDataURL();
                                setSignaturesData(prev => ({
                                    ...prev,
                                    [field.fieldName]: dataUrl
                                }));
                                setFormData(prev => ({
                                    ...prev,
                                    [field.fieldName]: dataUrl
                                }));
                                setFieldErrors(prev => ({ ...prev, [field.fieldName]: '' }));
                            }
                        }}
                    />
                </div>
                {/* Rest of the buttons and preview remain the same */}
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            const currentSig = signatures[field.fieldName];
                            if (currentSig) {
                                currentSig.clear();
                                setSignaturesData(prev => ({
                                    ...prev,
                                    [field.fieldName]: ""
                                }));
                                setFormData(prev => ({
                                    ...prev,
                                    [field.fieldName]: ""
                                }));
                                // Reset loaded flag if cleared
                                signaturesLoaded.current[field.fieldName] = false;
                            }
                        }}
                        className="px-3 py-1 text-sm bg-gray-500 text-white rounded hover:bg-gray-600"
                    >
                        Clear
                    </button>
                    {currentSignatureData && (
                        <button
                            type="button"
                            onClick={() => {
                                const dataUrl = currentSignatureData;
                                const link = document.createElement('a');
                                link.download = `${field.fieldName}.png`;
                                link.href = dataUrl;
                                link.click();
                            }}
                            className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                        >
                            Download
                        </button>
                    )}
                </div>
                {currentSignatureData && (
                    <div className="mt-2">
                        <p className="text-xs text-gray-500">Preview:</p>
                        <img src={currentSignatureData} alt={`${field.fieldName} preview`} className="h-16 border rounded mt-1" />
                    </div>
                )}
            </div>
        );
    };

    const inputClass =
        "border border-gray-300  w-full p-2 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#5667a8]"

    const fromYear = 2018
    const toYear = 2060

    const startYearOptions: OptionType[] = Array.from(
        { length: toYear - fromYear + 1 },
        (_, i) => {
            const year = fromYear + i
            return { value: year.toString(), label: year.toString() }
        }
    )

    const mapLeadToFormData = (lead: any) => {
        const fullName = lead.candidateName || "";


        const firstName = fullName.split(" ")[0] || "";

        return {
            "First Name": firstName,
            "Full Name": fullName,
            "Email Address": lead.email || "",
            "Contact Number": lead.phoneNumber || "",
            "Date of Birth": lead.dateOfBirth
                ? lead.dateOfBirth.split("T")[0]
                : "",
            "Country": lead.country || "",
            "State": lead.state || "",
            "City": lead.city || "",
            "Status": lead.status || "",
        };
    };


    const endYearOptions: OptionType[] = startYear
        ? Array.from(
            { length: 2060 - Number(startYear.value) },
            (_, i) => {
                const year = Number(startYear.value) + i + 1
                return { value: year.toString(), label: year.toString() }
            }
        )
        : []

    useEffect(() => {
        if (!selectedLead || !formConfig) return;

        // 🔹 set program separately
        if (selectedLead.programId) {
            setProgramId(selectedLead.programId);
        }

        // 🔹 map lead fields
        const leadData = mapLeadToFormData(selectedLead);

        setFormData((prev) => ({
            ...prev,
            ...leadData,
        }));

    }, [selectedLead, formConfig]);

    useEffect(() => {
        if (selectedLead?.instituteId) {
            setSelectedInstitute(selectedLead.instituteId);
            setShowInstituteDropdown(false);
        }
    }, [selectedLead]);


    useEffect(() => {
        const count = Number(formData["Sibling Count"]) || 0
        if (!formConfig) return

        const siblingSection = formConfig.personalDetails.find(
            (s: any) => s.sectionName === "Sibling Details"
        )
        if (!siblingSection) return

        // 1️⃣ Base fields = everything EXCEPT Sibling Count and generated fields
        const baseFields = siblingSection.fields.filter(
            (f: any) =>
                !f.isCustom &&
                f.fieldName !== "Sibling Count"
        )

        // 2️⃣ Remove previously generated sibling fields
        siblingSection.fields = siblingSection.fields.filter(
            (f: any) => !f.isCustom
        )

        // 3️⃣ Generate siblings dynamically
        for (let i = 2; i <= count; i++) {
            baseFields.forEach((field: any) => {
                siblingSection.fields.push({
                    ...field,
                    fieldName: `${field.fieldName} ${i}`,
                    label: `${field.label} ${i}`,
                    isCustom: true,
                })
            })
        }

        setFormConfig({ ...formConfig })
    }, [formData["Sibling Count"]])


    // Auto-calculate 10th Standard Total Marks
    useEffect(() => {
        if (!formConfig?.educationDetails) return;

        // Check if 10th standard section exists
        const tenthSection = formConfig.educationDetails.find(
            (section: any) => section.sectionName === "10th Standard  – Marks Details"
        );

        if (!tenthSection) return;

        // Get all subject marks for 10th
        const subjects = [
            "10th Standard First Language Marks",
            "10th Standard English Marks",
            "10th Standard Mathematics Marks",
            "10th Standard Science Marks",
            "10th Standard Social Science Marks"
        ];

        let total = 0;
        let hasAnyValue = false;

        subjects.forEach(subject => {
            const value = parseFloat(formData[subject] || "0");
            if (!isNaN(value) && value > 0) {
                total += value;
                hasAnyValue = true;
            }
        });

        // Only calculate if at least one subject has a value
        if (hasAnyValue) {
            const currentTotal = parseFloat(formData["10th Standard Total Marks"] || "0");

            // Only update if value changed significantly
            if (Math.abs(total - currentTotal) > 0.01) {
                setFormData(prev => ({
                    ...prev,
                    "10th Standard Total Marks": total.toString()
                }));

                // Clear any error for this field
                setFieldErrors(prev => ({
                    ...prev,
                    "10th Standard Total Marks": ''
                }));
            }
        } else {
            // Clear total if no marks entered
            if (formData["10th Standard Total Marks"] && formData["10th Standard Total Marks"] !== "") {
                setFormData(prev => ({
                    ...prev,
                    "10th Standard Total Marks": ""
                }));
            }
        }
    }, [
        formData["10th Standard First Language Marks"],
        formData["10th Standard English Marks"],
        formData["10th Standard Mathematics Marks"],
        formData["10th Standard Science Marks"],
        formData["10th Standard Social Science Marks"],
        formConfig
    ]);

    // Auto-calculate 11th Standard Obtained Total Mark
    useEffect(() => {
        if (!formConfig?.educationDetails) return;

        // Check if 11th marks section exists
        const eleventhMarksSection = formConfig.educationDetails.find(
            (section: any) => section.sectionName === "11th Standard(HSC) – Marks Details"
        );

        if (!eleventhMarksSection) return;

        // Get all subject marks for 11th (excluding optional subjects that might be empty)
        const subjects = [
            "11th Language Mark",
            "11th English Mark",
            "11th Mathematics Mark",
            "11th Physics Mark",
            "11th Chemistry Mark"
        ];

        // Optional subjects (only add if they have values)
        const optionalSubjects = [
            "11th Biology Mark",
            "11th Computer Science Mark"
        ];

        let total = 0;
        let hasAnyValue = false;

        // Add required subjects
        subjects.forEach(subject => {
            const value = parseFloat(formData[subject] || "0");
            if (!isNaN(value) && value > 0) {
                total += value;
                hasAnyValue = true;
            }
        });

        // Add optional subjects only if they have values
        optionalSubjects.forEach(subject => {
            const value = parseFloat(formData[subject] || "0");
            if (!isNaN(value) && value > 0) {
                total += value;
                hasAnyValue = true;
            }
        });

        // Only calculate if at least one subject has a value
        if (hasAnyValue) {
            const currentTotal = parseFloat(formData["11th Obtained Total Mark"] || "0");

            // Only update if value changed significantly
            if (Math.abs(total - currentTotal) > 0.01) {
                setFormData(prev => ({
                    ...prev,
                    "11th Obtained Total Mark": total.toString()
                }));

                // Clear any error for this field
                setFieldErrors(prev => ({
                    ...prev,
                    "11th Obtained Total Mark": ''
                }));
            }
        } else {
            // Clear total if no marks entered
            if (formData["11th Obtained Total Mark"] && formData["11th Obtained Total Mark"] !== "") {
                setFormData(prev => ({
                    ...prev,
                    "11th Obtained Total Mark": ""
                }));
            }
        }
    }, [
        formData["11th Language Mark"],
        formData["11th English Mark"],
        formData["11th Mathematics Mark"],
        formData["11th Physics Mark"],
        formData["11th Chemistry Mark"],
        formData["11th Biology Mark"],
        formData["11th Computer Science Mark"],
        formConfig
    ]);

    // Auto-calculate 12th Standard Obtained Total Mark
    useEffect(() => {
        if (!formConfig?.educationDetails) return;

        // Check if 12th marks section exists
        const twelfthMarksSection = formConfig.educationDetails.find(
            (section: any) => section.sectionName === "12th Standard  – Marks Details"
        );

        if (!twelfthMarksSection) return;

        // Check if result is declared before calculating
        const resultStatus = formData["12th Result Status"];
        if (resultStatus !== "Declared") {
            // Clear total if result not declared
            if (formData["12th Obtained Total Mark"] && formData["12th Obtained Total Mark"] !== "") {
                setFormData(prev => ({
                    ...prev,
                    "12th Obtained Total Mark": ""
                }));
            }
            return;
        }

        // Get all subject marks for 12th
        const subjects = [
            "12th Language Mark",
            "12th English Mark",
            "12th Mathematics Mark",
            "12th Physics Mark",
            "12th Chemistry Mark"
        ];

        // Optional subjects (only add if they have values)
        const optionalSubjects = [
            "12th Biology Mark",
            "12th Computer Science Mark"
        ];

        let total = 0;
        let hasAnyValue = false;

        // Add required subjects
        subjects.forEach(subject => {
            const value = parseFloat(formData[subject] || "0");
            if (!isNaN(value) && value > 0) {
                total += value;
                hasAnyValue = true;
            }
        });

        // Add optional subjects only if they have values
        optionalSubjects.forEach(subject => {
            const value = parseFloat(formData[subject] || "0");
            if (!isNaN(value) && value > 0) {
                total += value;
                hasAnyValue = true;
            }
        });

        // Only calculate if at least one subject has a value
        if (hasAnyValue) {
            const currentTotal = parseFloat(formData["12th Obtained Total Mark"] || "0");

            // Only update if value changed significantly
            if (Math.abs(total - currentTotal) > 0.01) {
                setFormData(prev => ({
                    ...prev,
                    "12th Obtained Total Mark": total.toString()
                }));

                // Clear any error for this field
                setFieldErrors(prev => ({
                    ...prev,
                    "12th Obtained Total Mark": ''
                }));
            }
        } else {
            // Clear total if no marks entered
            if (formData["12th Obtained Total Mark"] && formData["12th Obtained Total Mark"] !== "") {
                setFormData(prev => ({
                    ...prev,
                    "12th Obtained Total Mark": ""
                }));
            }
        }
    }, [
        formData["12th Result Status"],
        formData["12th Language Mark"],
        formData["12th English Mark"],
        formData["12th Mathematics Mark"],
        formData["12th Physics Mark"],
        formData["12th Chemistry Mark"],
        formData["12th Biology Mark"],
        formData["12th Computer Science Mark"],
        formConfig
    ]);
    // Load token-based institute
    useEffect(() => {
        const token = localStorage.getItem("token")
        if (!token) return
        try {
            const payload = JSON.parse(atob(token.split(".")[1]))


            if (payload?.instituteId) {
                setSelectedInstitute(payload.instituteId)
                setShowInstituteDropdown(false)
            }

            if (Array.isArray(payload?.departments) && payload.departments.length > 0) {
                setUserDepartments(payload.departments);
            } else {
                setUserDepartments([]);
            }
        } catch {
            setShowInstituteDropdown(true)
        }
    }, [instituteId])


    useEffect(() => {
        if (!isEdit || !applicationId) return;

        getApplicationById(applicationId)
            .then((res) => {
                const app = res.data;

                // Set institute and program
                setSelectedInstitute(app.instituteId);
                setShowInstituteDropdown(false);
                setProgramId(app.programId);

                // Flatten application data for formData
                const flatData: Record<string, any> = {};
                app.personalDetails?.forEach((section: any) => {
                    Object.entries(section.fields).forEach(([k, v]) => {
                        flatData[k] = v;
                    });
                });
                app.educationDetails?.forEach((section: any) => {
                    Object.entries(section.fields).forEach(([k, v]) => {
                        flatData[k] = v;
                    });
                });
                setFormData(flatData);

                // Load original form config
                getFormByInstituteId(app.instituteId)
                    .then((res) => {
                        let config = res.data;
                        if (!config) return;

                        const mergeCustomFields = (tab: "personal" | "education", details: any[]) => {
                            details.forEach((section) => {
                                const targetSection = config[`${tab}Details`].find(
                                    (s: any) => s.sectionName === section.sectionName
                                );

                                if (targetSection) {
                                    Object.entries(section.fields).forEach(([key, value]) => {
                                        if (!targetSection.fields.some((f: any) => f.fieldName === key)) {
                                            targetSection.fields.push({
                                                fieldName: key,
                                                label: key,
                                                type:
                                                    typeof value === "string" &&
                                                        value.match(/\.(jpg|jpeg|png|webp|pdf|doc|docx)$/i)
                                                        ? "file"
                                                        : "text",
                                                required: false,
                                                isCustom: true,
                                            });
                                        }
                                    });
                                } else {
                                    // Section doesn't exist, create it
                                    config[`${tab}Details`].push({
                                        sectionName: section.sectionName,
                                        fields: Object.entries(section.fields).map(([key, value]) => ({
                                            fieldName: key,
                                            label: key,
                                            type:
                                                typeof value === "string" &&
                                                    value.match(/\.(jpg|jpeg|png|webp|pdf|doc|docx)$/i)
                                                    ? "file"
                                                    : "text",
                                            required: false,
                                            isCustom: true,
                                        })),
                                    });
                                }
                            });
                        };

                        mergeCustomFields("personal", app.personalDetails);
                        mergeCustomFields("education", app.educationDetails);
                        // 👇 AFTER you get app data
                        if (app.academicYear) {
                            setAcademicYear(app.academicYear)

                            const [s, e] = app.academicYear.split('-')
                            setStartYear({ value: s, label: s })
                            setEndYear({ value: e, label: e })
                        }

                        setFormConfig(config);
                    })
                    .catch(() => toast.error("Failed to load form config"));
            })
            .catch(() => toast.error("Failed to load application"));
    }, [isEdit, applicationId]);

    useEffect(() => {
        if (instituteId) {
            setSelectedInstitute(instituteId);
            setShowInstituteDropdown(false);
        }
    }, [instituteId]);

    // Load institutes
    useEffect(() => {
        getActiveInstitutions()
            .then((res) =>
                setInstitutions(
                    res.map((i: any) => ({ value: i.instituteId, label: i.name }))
                )
            )
            .catch(() => toast.error("Failed to load institutes"))
    }, [])

    const handleAddManualField = () => {
        const { tab, sectionName, fieldName, fieldType, options, required } = newField

        if (!sectionName || !fieldName || !fieldType) {
            toast.error("Section, field name and type are required")
            return
        }

        const sections = formConfig?.[`${tab}Details`] || []

        const targetSection = sections.find(
            (s: any) => s.sectionName === sectionName
        )

        if (!targetSection) {
            toast.error("Invalid section selected")
            return
        }

        //  DUPLICATE CHECK (BEFORE setState)
        const alreadyExists = targetSection.fields.some(
            (f: any) =>
                f.fieldName.trim().toLowerCase() === fieldName.trim().toLowerCase()
        )

        if (alreadyExists) {
            toast.error("Field name already exists in this section")
            return
        }

        //  SAFE STATE UPDATE
        setFormConfig((prev: any) => {
            const updatedSections = prev[`${tab}Details`].map((section: any) => {
                if (section.sectionName !== sectionName) return section

                return {
                    ...section,
                    fields: [
                        ...section.fields,
                        {
                            fieldName: fieldName.trim(),
                            label: fieldName.trim(),
                            type: fieldType,
                            required,

                            options:
                                ["select", "checkbox", "radiobutton"].includes(fieldType)
                                    ? options
                                        .split(",")
                                        .map((o) => o.trim())
                                        .filter(Boolean)
                                    : [],
                            multiple: fieldType === "checkbox",
                            isCustom: true,
                        },
                    ],
                }
            })

            return {
                ...prev,
                [`${tab}Details`]: updatedSections,
            }
        })

        toast.success("Field added")

        setNewField({
            tab,
            sectionName: "",
            fieldName: "",
            fieldType: "",
            options: "",
            required: false,
        })
    }



    const removeField = (tab: Tab, sectionName: string, fieldName: string) => {
        setFormConfig((prev: any) => {
            const sections = prev?.[`${tab}Details`] || []

            const updatedSections = sections.map((section: any) => {
                if (section.sectionName !== sectionName) return section

                return {
                    ...section,
                    fields: section.fields.filter(
                        (f: any) => f.fieldName !== fieldName
                    ),
                }
            })

            return {
                ...prev,
                [`${tab}Details`]: updatedSections,
            }
        })
    }


    // Load form config
    useEffect(() => {
        if (!selectedInstitute) return
        getFormByInstituteId(selectedInstitute)
            .then((res) => {
                if (!res?.data) {
                    toast.error("No form configuration found")
                    setFormConfig(null)
                    return
                }
                setFormConfig(res.data)
                setMinApplicantAge(res.age ?? null)
            })
            .catch(() => {
                toast.error("Failed to load form")
                setMinApplicantAge(null)
            })
    }, [selectedInstitute])

    // Load programs
    useEffect(() => {
        if (!selectedInstitute) return

        getSettingsByInstitute(selectedInstitute)
            .then((res) => {

                setAcademicYear(res?.academicYear || '')
                if (res?.academicYear) {
                    const [s, e] = res.academicYear.split('-')
                    setStartYear({ value: s, label: s })
                    setEndYear({ value: e, label: e })
                }
                if (!res?.courses?.length) {
                    toast.error("No programs found")
                    setProgramOptions([])
                    return
                }
                let filteredCourses = res.courses;
                if (userDepartments && userDepartments.length > 0) {
                    filteredCourses = res.courses.filter((course: any) =>
                        userDepartments.includes(course.courseId)
                    );
                }


                setProgramOptions(
                    filteredCourses.map((course: any) => ({
                        value: course.courseId,
                        label: course.name,
                    }))
                );
            })
            .catch(() => toast.error("Failed to load programs"))
    }, [selectedInstitute])

    const validateProgram = () => {
        if (!programId) {
            toast.error("Please select a program")
            return false
        }
        return true
    }





    // Update validateSection function to clear previous errors
    const validateSection = (sections?: any[]) => {
        if (!Array.isArray(sections)) return true

        let isValid = true;
        const newErrors: Record<string, string> = {};

        for (const section of sections) {
            for (const field of section.fields || []) {
                const value = formData[field.fieldName];
                const error = validateField(field, value);

                if (error) {
                    newErrors[field.fieldName] = error;
                    isValid = false;
                }
            }
        }

        setFieldErrors(prev => ({ ...prev, ...newErrors }));
        return isValid;
    }

    // Input handler
    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
    ) => {
        const { name, value, type, checked } = e.target as HTMLInputElement
        const newValue = type === "checkbox" ? checked : value

        setFormData(p => ({ ...p, [name]: newValue }))

        // Clear error when user starts typing
        setFieldErrors(prev => ({
            ...prev,
            [name]: ''
        }));
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        const fieldName = e.target.name;

        if (!file) return;

        const MAX_SIZE = 2 * 1024 * 1024; // 2MB

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ];

        // File size validation
        if (file.size > MAX_SIZE) {
            toast.error("File size must be less than 2MB");
            e.target.value = "";
            return;
        }

        // File type validation
        if (!allowedTypes.includes(file.type)) {
            toast.error("Invalid file type. Only images and documents allowed.");
            e.target.value = "";
            return;
        }

        // Save file
        setFiles(prev => ({ ...prev, [fieldName]: file }));
        setFormData(prev => ({ ...prev, [fieldName]: file.name }));

        // Find field config for validation
        let fieldConfig: any = null;

        ["personal", "education"].forEach(tab => {
            formConfig?.[`${tab}Details`]?.forEach((section: any) => {
                const found = section.fields.find((f: any) => f.fieldName === fieldName);
                if (found) fieldConfig = found;
            });
        });

        // Run existing validation
        if (fieldConfig) {
            const error = validateField(fieldConfig, file.name);
            setFieldErrors(prev => ({
                ...prev,
                [fieldName]: error
            }));
        }
    };



    const renderField = (field: any) => {
        const value = formData[field.fieldName] ?? (field.type === "checkbox" ? [] : "");
        const error = fieldErrors[field.fieldName];
        const hasError = !!error;

        if (field.fieldName === "Cutoff") {
            return (
                <div>
                    <input
                        type="text"
                        name={field.fieldName}
                        value={value || ""}
                        readOnly
                        disabled
                        className={`${inputClass} bg-gray-100 cursor-not-allowed ${hasError ? 'border-red-500' : ''}`}
                    />
                    {hasError && <p className="text-red-500 text-xs mt-1">{error}</p>}
                    <p className="text-xs text-gray-500 mt-1">This field is auto-calculated based on subject marks</p>
                </div>
            );
        }

        /* =========================
           COUNTRY
        ========================= */
        if (field.fieldName === "Country" || field.fieldName === "Permanent  Country") {

            const isPermanent = field.fieldName.includes("Permanent");

            const countryField = isPermanent ? "Permanent  Country" : "Country";
            const stateField = isPermanent ? "Permanent  State" : "State";
            const cityField = isPermanent ? "Permanent City" : "City";

            return (
                <div>
                    <Select
                        options={countryOptions}
                        value={countryOptions.find(o => o.label === formData[countryField]) || null}
                        onChange={(val) => {
                            setFormData(p => ({
                                ...p,
                                [countryField]: val?.label || "",
                                [stateField]: "",
                                [cityField]: "",
                            }));

                            setFieldErrors(prev => ({ ...prev, [countryField]: '' }));
                        }}
                        onBlur={() => {
                            const error = validateField(field, formData[countryField]);
                            setFieldErrors(prev => ({ ...prev, [countryField]: error }));
                        }}
                        placeholder="Select Country"
                    />

                    {hasError && <p className="text-red-500 text-xs mt-1">{error}</p>}
                </div>
            );
        }

        /* =========================
           STATE
        ========================= */
        if (field.fieldName === "State" || field.fieldName === "Permanent  State") {

            const isPermanent = field.fieldName.includes("Permanent");

            const countryField = isPermanent ? "Permanent  Country" : "Country";
            const stateField = isPermanent ? "Permanent  State" : "State";
            const cityField = isPermanent ? "Permanent City" : "City";

            let options: any[] = [];

            const countryCode = Country.getAllCountries()
                .find(c => c.name === formData[countryField])?.isoCode;

            options = countryCode
                ? State.getStatesOfCountry(countryCode).map(s => ({
                    value: s.isoCode,
                    label: s.name
                }))
                : [];

            return (
                <div>
                    <Select
                        options={options}
                        value={options.find(o => o.label === formData[stateField]) || null}
                        onChange={(val) => {
                            setFormData(p => ({
                                ...p,
                                [stateField]: val?.label || "",
                                [cityField]: ""
                            }));

                            setFieldErrors(prev => ({ ...prev, [stateField]: '' }));
                        }}
                        isDisabled={!formData[countryField]}
                        placeholder="Select State"
                    />

                    {hasError && <p className="text-red-500 text-xs mt-1">{error}</p>}
                </div>
            );
        }
        /* =========================
           CITY
        ========================= */
        if (field.fieldName === "City" || field.fieldName === "Permanent City") {

            const isPermanent = field.fieldName.includes("Permanent");

            const countryField = isPermanent ? "Permanent  Country" : "Country";
            const stateField = isPermanent ? "Permanent  State" : "State";
            const cityField = isPermanent ? "Permanent City" : "City";

            let options: any[] = [];

            const countryCode =
                Country.getAllCountries().find(c => c.name === formData[countryField])
                    ?.isoCode;

            const stateCode =
                State.getStatesOfCountry(countryCode || "")
                    .find(s => s.name === formData[stateField])?.isoCode;

            if (stateCode) {
                options = City.getCitiesOfState(countryCode!, stateCode).map(c => ({
                    value: c.name,
                    label: c.name
                }));
            }

            return (
                <div>
                    <Select
                        options={options}
                        value={options.find(o => o.label === formData[cityField]) || null}
                        onChange={(val) => {
                            setFormData(p => ({
                                ...p,
                                [cityField]: val?.label || ""
                            }));

                            setFieldErrors(prev => ({ ...prev, [cityField]: '' }));
                        }}
                        isDisabled={!formData[stateField]}
                        placeholder="Select City"
                    />

                    {hasError && <p className="text-red-500 text-xs mt-1">{error}</p>}
                </div>
            );
        }

        /* =========================
           TYPE BASED RENDERING
        ========================= */
        const renderInput = () => {
            switch (field.type) {
                /* TEXTAREA */
                case "textarea":
                    return (
                        <textarea
                            name={field.fieldName}
                            value={value}
                            onChange={handleChange}
                            onBlur={handleBlur}
                            className={`${inputClass} ${hasError ? 'border-red-500' : ''}`}
                            minLength={field.minLength} // Add this
                            maxLength={field.maxLength ?? 500}
                        />
                    );
                /* SELECT */
                case "select":
                    return (
                        <select
                            name={field.fieldName}
                            value={value}
                            onChange={handleChange}
                            onBlur={handleBlur}
                            className={`${inputClass} ${hasError ? 'border-red-500' : ''}`}
                        >
                            <option value="">Select</option>
                            {field.options?.map((o: string) => (
                                <option key={o} value={o}>
                                    {o}
                                </option>
                            ))}
                        </select>
                    );
                case "signature":
                    return renderSignatureField(field);
                /* RADIO */
                case "radiobutton":
                    return (
                        <div className="space-y-1">
                            {field.options?.map((o: string) => (
                                <label key={o} className="flex items-center gap-2 text-sm">
                                    <input
                                        type="radio"
                                        name={field.fieldName}
                                        value={o}
                                        checked={value === o}
                                        onChange={() => {
                                            setFormData(p => ({
                                                ...p,
                                                [field.fieldName]: o,
                                            }));
                                            // Clear error on change
                                            setFieldErrors(prev => ({ ...prev, [field.fieldName]: '' }));
                                        }}
                                        onBlur={() => {
                                            const error = validateField(field, value);
                                            setFieldErrors(prev => ({ ...prev, [field.fieldName]: error }));
                                        }}
                                    />
                                    {o}
                                </label>
                            ))}
                        </div>
                    );

                /* CHECKBOX */
                case "checkbox":
                    return (
                        <div className="space-y-1">
                            {field.options?.map((o: string) => (
                                <label key={o} className="flex items-center gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        checked={(value || []).includes(o)}
                                        onChange={(e) => {
                                            const updated = e.target.checked
                                                ? [...value, o]
                                                : value.filter((v: string) => v !== o);

                                            setFormData(p => ({
                                                ...p,
                                                [field.fieldName]: updated,
                                            }));
                                            setFieldErrors(prev => ({ ...prev, [field.fieldName]: '' }));
                                        }}
                                        onBlur={() => {
                                            const error = validateField(field, value);
                                            setFieldErrors(prev => ({ ...prev, [field.fieldName]: error }));
                                        }}
                                    />
                                    {o}
                                </label>
                            ))}
                        </div>
                    );

                /* FILE */
                case "file":
                    const isImage = (filename: string) => {
                        const ext = filename?.split('.').pop()?.toLowerCase();
                        return ['jpg', 'jpeg', 'png', 'webp'].includes(ext || '');
                    };

                    const isPDF = (filename: string) => {
                        const ext = filename?.split('.').pop()?.toLowerCase();
                        return ext === 'pdf';
                    };

                    const isDocument = (filename: string) => {
                        const ext = filename?.split('.').pop()?.toLowerCase();
                        return ['doc', 'docx'].includes(ext || '');
                    };

                    const getFileIcon = (filename: string) => {
                        if (isPDF(filename)) return '📄';
                        if (isDocument(filename)) return '📝';
                        return '📎';
                    };

                    const currentFile = files[field.fieldName]?.name || formData[field.fieldName];

                    return (
                        <div>
                            <input
                                type="file"
                                name={field.fieldName}
                                onChange={handleFileChange}
                                onBlur={() => {
                                    const error = validateField(field, files[field.fieldName]?.name || formData[field.fieldName]);
                                    setFieldErrors(prev => ({ ...prev, [field.fieldName]: error }));
                                }}
                                className={`${inputClass} ${hasError ? 'border-red-500' : ''}`}
                                accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
                            />

                            {/* Preview for newly uploaded files */}
                            {files[field.fieldName] && (
                                <div className="mt-2 p-2 border rounded bg-gray-50">
                                    {isImage(files[field.fieldName].name) ? (
                                        <img
                                            src={URL.createObjectURL(files[field.fieldName])}
                                            alt="Preview"
                                            className="max-h-20 rounded border"
                                            onLoad={() => URL.revokeObjectURL(URL.createObjectURL(files[field.fieldName]))}
                                        />
                                    ) : (
                                        <div className="flex items-center gap-2 text-sm">
                                            <span className="text-2xl">{getFileIcon(files[field.fieldName].name)}</span>
                                            <span className="text-gray-600 truncate max-w-[200px]">
                                                {files[field.fieldName].name}
                                            </span>
                                            <span className="text-xs text-gray-500">
                                                ({(files[field.fieldName].size / 1024).toFixed(2)} KB)
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Existing file from server */}
                            {formData[field.fieldName] && !files[field.fieldName] && (
                                <div className="mt-2 p-2 border rounded bg-gray-50">
                                    {isImage(formData[field.fieldName]) ? (
                                        <img
                                            src={`${BASE_URL}${formData[field.fieldName]}`}
                                            alt="Current file"
                                            className="max-h-20 rounded border"
                                        />
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            <span className="text-2xl">{getFileIcon(formData[field.fieldName])}</span>
                                            <a
                                                href={`${BASE_URL}${formData[field.fieldName]}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-blue-600 text-sm hover:underline truncate max-w-[200px]"
                                            >
                                                {formData[field.fieldName]}
                                            </a>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );

                /* DECLARATION */
                case "declaration":
                    return (
                        <div>
                            <textarea
                                name={field.fieldName}
                                value={field.declarationText || "No declaration text provided"}
                                readOnly
                                disabled
                                className={`${inputClass} bg-gray-100 cursor-not-allowed'}`}
                                rows={4}
                            />
                            <p className="text-xs text-gray-500 mt-1">This is a declaration field and cannot be edited</p>
                        </div>
                    );

                /* NUMBER */
                /* NUMBER */
                case "number":
                    return (
                        <input
                            type="text"
                            name={field.fieldName}
                            value={value}
                            className={`${inputClass} ${hasError ? "border-red-500" : ""}`}
                            inputMode="numeric"
                            maxLength={field.maxLength ?? 15}
                            onChange={(e) => {
                                const numericValue = e.target.value.replace(/\D/g, "");

                                // Prevent leading zero
                                if (
                                    numericValue.length > 1 &&
                                    numericValue.startsWith("0")
                                ) {
                                    return;
                                }

                                const num = Number(numericValue);

                                // Max value restriction while typing
                                if (
                                    numericValue &&
                                    field.maxValue !== undefined &&
                                    num > field.maxValue
                                ) {
                                    return;
                                }

                                setFormData((p) => ({
                                    ...p,
                                    [field.fieldName]: numericValue,
                                }));

                                setFieldErrors((prev) => ({
                                    ...prev,
                                    [field.fieldName]: "",
                                }));
                            }}
                            onBlur={(e) => {
                                const val = e.target.value;
                                const num = Number(val);

                                if (val.length > 0 && val.startsWith("0")) {
                                    setFieldErrors((prev) => ({
                                        ...prev,
                                        [field.fieldName]:
                                            `${field.fieldName} cannot start with zero`,
                                    }));
                                }
                                else if (
                                    field.minLength &&
                                    val.length < field.minLength
                                ) {
                                    setFieldErrors((prev) => ({
                                        ...prev,
                                        [field.fieldName]:
                                            `${field.fieldName} must be at least ${field.minLength} digits`,
                                    }));
                                }
                                else if (
                                    field.maxLength &&
                                    val.length > field.maxLength
                                ) {
                                    setFieldErrors((prev) => ({
                                        ...prev,
                                        [field.fieldName]:
                                            `${field.fieldName} cannot exceed ${field.maxLength} digits`,
                                    }));
                                }
                                else if (
                                    val &&
                                    field.minValue !== undefined &&
                                    num < field.minValue
                                ) {
                                    setFieldErrors((prev) => ({
                                        ...prev,
                                        [field.fieldName]:
                                            `${field.fieldName} must be at least ${field.minValue}`,
                                    }));
                                }
                                else if (
                                    val &&
                                    field.maxValue !== undefined &&
                                    num > field.maxValue
                                ) {
                                    setFieldErrors((prev) => ({
                                        ...prev,
                                        [field.fieldName]:
                                            `${field.fieldName} cannot exceed ${field.maxValue}`,
                                    }));
                                }
                                else {
                                    handleBlur(e);
                                }
                            }}
                        />
                    );

                /* DECIMAL */
                case "decimal":
                    return (
                        <input
                            type="text"
                            name={field.fieldName}
                            value={value}
                            className={`${inputClass} ${hasError ? "border-red-500" : ""}`}
                            inputMode="decimal"
                            onChange={(e) => {
                                let val = e.target.value;

                                // Allow only numbers + one decimal point
                                val = val.replace(/[^0-9.]/g, "");

                                const parts = val.split(".");
                                if (parts.length > 2) {
                                    val = parts[0] + "." + parts[1];
                                }

                                const num = Number(val);

                                // Max value restriction while typing
                                if (
                                    val &&
                                    field.maxValue !== undefined &&
                                    num > field.maxValue
                                ) {
                                    return;
                                }

                                setFormData((p) => ({
                                    ...p,
                                    [field.fieldName]: val,
                                }));

                                setFieldErrors((prev) => ({
                                    ...prev,
                                    [field.fieldName]: "",
                                }));
                            }}
                            onBlur={(e) => {
                                const val = e.target.value;
                                const num = Number(val);

                                if (
                                    val &&
                                    field.minValue !== undefined &&
                                    num < field.minValue
                                ) {
                                    setFieldErrors((prev) => ({
                                        ...prev,
                                        [field.fieldName]:
                                            `${field.fieldName} must be at least ${field.minValue}`,
                                    }));
                                }
                                else if (
                                    val &&
                                    field.maxValue !== undefined &&
                                    num > field.maxValue
                                ) {
                                    setFieldErrors((prev) => ({
                                        ...prev,
                                        [field.fieldName]:
                                            `${field.fieldName} cannot exceed ${field.maxValue}`,
                                    }));
                                }
                                else {
                                    handleBlur(e);
                                }
                            }}
                        />
                    );
                /* TEXT */
                case "text":
                    return (
                        <input
                            type="text"
                            name={field.fieldName}
                            value={value}
                            className={`${inputClass} ${hasError ? 'border-red-500' : ''}`}
                            minLength={field.minLength} // Add this
                            maxLength={field.maxLength ?? 100}
                            onChange={(e) => {
                                const textValue = e.target.value.replace(/[^a-zA-Z\s]/g, "");
                                setFormData(p => ({ ...p, [field.fieldName]: textValue }));
                                setFieldErrors(prev => ({ ...prev, [field.fieldName]: '' }));
                            }}
                            onBlur={handleBlur}
                        />
                    );

                /* ALPHANUMERIC */
                case "alphanumeric":
                    return (
                        <input
                            type="text"
                            name={field.fieldName}
                            value={value}
                            className={`${inputClass} ${hasError ? 'border-red-500' : ''}`}
                            minLength={field.minLength} // Add this
                            maxLength={field.maxLength ?? 100}
                            onChange={(e) => {
                                const alphanumericValue = e.target.value.replace(/[^a-zA-Z0-9\s]/g, "");
                                setFormData(p => ({ ...p, [field.fieldName]: alphanumericValue }));
                                setFieldErrors(prev => ({ ...prev, [field.fieldName]: '' }));
                            }}
                            onBlur={handleBlur}
                        />
                    );
                /* ANY */
                case "any":
                    return (
                        <input
                            type="text"
                            name={field.fieldName}
                            value={value}
                            className={`${inputClass} ${hasError ? 'border-red-500' : ''}`}
                            minLength={field.minLength} // Add this
                            maxLength={field.maxLength ?? 300}
                            onChange={handleChange}
                            onBlur={handleBlur}
                        />
                    );

                default:
                    return (
                        <input
                            type={field.type}
                            name={field.fieldName}
                            value={value}
                            onChange={handleChange}
                            onBlur={handleBlur}
                            className={`${inputClass} ${hasError ? 'border-red-500' : ''}`}
                            maxLength={field.maxLength || undefined}
                        />
                    );
            }
        };

        return (
            <div>
                {renderInput()}
                {hasError && <p className="text-red-500 text-xs mt-1">{error}</p>}
            </div>
        );
    };


    // Navigation handlers
    // Update handleNext function
    const handleNext = () => {
        if (!validateSection(formConfig?.personalDetails)) return
        setFieldErrors({}); // Clear errors when moving to next tab
        setActiveTab("education")
    }

    // Update handlePrev function
    const handlePrev = () => {
        if (activeTab === "education") {
            setFieldErrors({}); // Clear errors when moving back
            setActiveTab("personal");
        }
    }

    const mapSectionData = (sections?: any[]) => {
        if (!Array.isArray(sections)) return []

        return sections.map((section) => {
            const sectionObj: any = {
                sectionName: section.sectionName,
                fields: {},
            }

            section.fields.forEach((field: any) => {
                if (field.type === "file") {
                    // Preserve old file if no new file uploaded
                    sectionObj.fields[field.fieldName] =
                        files[field.fieldName]?.name || formData[field.fieldName] || ""
                }
                else if (field.type === "declaration") {
                    // For declaration fields, send the declarationText from config
                    sectionObj.fields[field.fieldName] = field.declarationText || ""
                }
                else if (field.type === "signature") {
                    // For signature fields, send the base64 data
                    sectionObj.fields[field.fieldName] = formData[field.fieldName] || ""
                }

                else {
                    sectionObj.fields[field.fieldName] = formData[field.fieldName] || ""
                }
            })

            return sectionObj
        })
    }

    const isValidDOB = (dob: string) => {
        if (!dob) return false

        const birthDate = new Date(dob)
        const today = new Date()

        //  future date check
        if (birthDate > today) return false

        const minAge = minApplicantAge ?? 16

        let age = today.getFullYear() - birthDate.getFullYear()
        const m = today.getMonth() - birthDate.getMonth()

        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--
        }

        return age >= minAge
    }

    useEffect(() => {
        if (startYear && endYear) {
            setAcademicYear(`${startYear.value}-${endYear.value}`)
        }
    }, [startYear, endYear])


    // Submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!selectedInstitute) {
            toast.error("Institute is required")
            return
        }

        if (!validateProgram()) return
        if (!validateSection(formConfig?.educationDetails)) return

        try {
            setLoading(true)

            const fd = new FormData()

            fd.append("instituteId", selectedInstitute)
            fd.append("programId", programId)
            fd.append("academicYear", academicYear)

            if (applicationSource) {
                fd.append("applicationSource", applicationSource);
            }
            if (LeadId) {
                fd.append("leadId", LeadId)
            } else if (pickedLeadId) {
                fd.append("leadId", pickedLeadId)
            }


            fd.append(
                "personalDetails",
                JSON.stringify(mapSectionData(formConfig?.personalDetails))
            )

            fd.append(
                "educationDetails",
                JSON.stringify(mapSectionData(formConfig?.educationDetails))
            )

            Object.entries(files).forEach(([k, f]) => {
                fd.append(k, f)
            })

            if (isEdit && applicationId) {
                await updateApplication(applicationId, fd, true)
                toast.success("Application updated successfully")
            } else {
                await createApplication(fd, true)
                toast.success("Application submitted successfully")
            }

            await refetch?.()
            onSuccess ? onSuccess() : router.push("/applications")
        } catch (err: any) {
            toast.error(err?.message || "Submission failed")
        } finally {
            setLoading(false)
        }
    }



    return (
        <form onSubmit={handleSubmit} className="bg-white p-6 rounded shadow space-y-6">


            {/* Institute */}
            {showInstituteDropdown && (
                <Select
                    options={institutions}
                    onChange={(o) => setSelectedInstitute(o?.value || "")}
                    placeholder="Select Institute"
                />
            )}

            {/* Program */}
            {selectedInstitute && (
                <Select
                    options={programOptions}
                    value={programOptions.find((p) => p.value === programId) || null}
                    onChange={(o) => setProgramId(o?.value || "")}
                    placeholder="Select Program"
                />

            )}
            <div className="flex items-center justify-between mb-4 p-3 border rounded bg-white">
                <div>
                    <h3 className="text-sm font-semibold text-gray-800">
                        Add Custom Field
                    </h3>
                    <p className="text-xs text-gray-500">
                        Enable to add manual fields to the form
                    </p>
                </div>

                {/* TOGGLE */}
                <button
                    type="button"
                    onClick={() => setShowCustomField(!showCustomField)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition
      ${showCustomField ? "bg-blue-600" : "bg-gray-300"}`}
                >
                    <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition
        ${showCustomField ? "translate-x-6" : "translate-x-1"}`}
                    />
                </button>



            </div>
            <div className="flex items-center justify-between mb-3 p-3 border rounded bg-white">
                <div>
                    <h3 className="text-sm font-semibold text-gray-800">
                        Manual Academic Year
                    </h3>
                    <p className="text-xs text-gray-500">
                        Enable to manually select academic year
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setShowAcademicYear(!showAcademicYear)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition
      ${showAcademicYear ? "bg-blue-600" : "bg-gray-300"}`}
                >
                    <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition
        ${showAcademicYear ? "translate-x-6" : "translate-x-1"}`}
                    />
                </button>
            </div>


            {/* MANUAL FIELD BUILDER */}
            {showCustomField && (
                <div className="border p-4 rounded bg-gray-50 space-y-4">
                    {/* HEADER */}
                    <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-sm flex items-center gap-2">
                            ➕ Add Custom Field
                        </h3>


                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* TAB */}
                        <select
                            className={inputClass}
                            value={newField.tab}
                            onChange={(e) =>
                                setNewField({ ...newField, tab: e.target.value as Tab })
                            }
                        >
                            <option value="personal">Personal</option>
                            <option value="education">Education</option>
                        </select>

                        {/* SECTION */}
                        <select
                            className={inputClass}
                            value={newField.sectionName}
                            onChange={(e) =>
                                setNewField({ ...newField, sectionName: e.target.value })
                            }
                        >
                            <option value="">Select Section</option>
                            {formConfig?.[`${newField.tab}Details`]?.map((s: any) => (
                                <option key={s.sectionName} value={s.sectionName}>
                                    {s.sectionName}
                                </option>
                            ))}
                        </select>

                        {/* FIELD NAME */}
                        <input
                            className={inputClass}
                            placeholder="Field Name"
                            value={newField.fieldName}
                            onChange={(e) =>
                                setNewField({ ...newField, fieldName: e.target.value })
                            }
                        />

                        {/* FIELD TYPE */}
                        <select
                            className={inputClass}
                            value={newField.fieldType}
                            onChange={(e) =>
                                setNewField({ ...newField, fieldType: e.target.value })
                            }
                        >
                            <option value="">Select Type</option>
                            <option value="text">Text</option>
                            <option value="number">Number</option>
                            <option value="alphanumeric">Text + Number</option>
                            <option value="any">Any (Allow All)</option> {/* NEW */}
                            <option value="file">File Upload</option>
                        </select>

                        {/* OPTIONS */}
                        {["select", "checkbox", "radiobutton"].includes(newField.fieldType) && (
                            <input
                                className={inputClass}
                                placeholder="Options (comma separated)"
                                value={newField.options}
                                onChange={(e) =>
                                    setNewField({ ...newField, options: e.target.value })
                                }
                            />
                        )}

                        {/* REQUIRED */}
                        <label className="flex gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={newField.required}
                                onChange={(e) =>
                                    setNewField({ ...newField, required: e.target.checked })
                                }
                            />
                            Required
                        </label>
                    </div>
                    <button
                        type="button"
                        onClick={handleAddManualField}
                        className="bg-blue-600 text-white px-4 py-2 rounded"
                    >
                        Add Field
                    </button>
                </div>
            )}
            {showAcademicYear && (
                <div className="mb-4 p-3 border rounded bg-gray-50">
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">
                        Academic Year
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Select
                            options={startYearOptions}
                            value={startYear}
                            onChange={(val) => {
                                setStartYear(val)
                                setEndYear(null)
                            }}
                            placeholder="Start Year"
                        />

                        <Select
                            options={endYearOptions}
                            value={endYear}
                            onChange={(val) => setEndYear(val)}
                            placeholder="End Year"
                            isDisabled={!startYear}
                        />
                    </div>
                </div>
            )}

            {/* ─── Matched Lead Picker (phone → lead) ─── */}
            {!isEdit &&
                !LeadId &&
                formData["Contact Number"] &&
                String(formData["Contact Number"]).replace(/\D/g, "").length >= 10 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-semibold text-amber-900">
                                    Lead Match by Contact Number
                                </h3>
                                <p className="text-[11px] text-amber-800">
                                    Matching leads for{" "}
                                    <span className="font-mono">{formData["Contact Number"]}</span>.
                                    Pick one to attach this application to that lead.
                                </p>
                            </div>
                            {matchedLeadsLoading && (
                                <span className="text-[11px] text-amber-800">Searching…</span>
                            )}
                        </div>

                        {/* No matches */}
                        {matchedLeadsSearched && matchedLeads.length === 0 && (
                            <p className="text-xs text-gray-600">
                                No matching leads found. You can continue and create a new
                                application without a lead.
                            </p>
                        )}

                        {/* Matches */}
                        {matchedLeads.length > 0 && (
                            <div className="space-y-2">
                                {/* "Don't attach" option */}
                                <label
                                    className={`flex items-start gap-2 p-2 rounded border cursor-pointer ${pickedLeadId === ""
                                        ? "bg-white border-amber-500 ring-1 ring-amber-500"
                                        : "bg-white border-gray-200"
                                        }`}
                                >
                                    <input
                                        type="radio"
                                        name="pickedLead"
                                        value=""
                                        checked={pickedLeadId === ""}
                                        onChange={() => setPickedLeadId("")}
                                        className="mt-1"
                                    />
                                    <div className="text-xs">
                                        <span className="font-semibold text-gray-800">
                                            Don't attach any lead
                                        </span>
                                        <p className="text-gray-500">
                                            Create the application without linking to a lead.
                                        </p>
                                    </div>
                                </label>

                                {matchedLeads.map((lead) => {
                                    const isPicked = pickedLeadId === lead.leadId;
                                    return (
                                        <label
                                            key={lead.leadId}
                                            className={`flex items-start gap-2 p-2 rounded border cursor-pointer ${isPicked
                                                ? "bg-white border-amber-500 ring-1 ring-amber-500"
                                                : "bg-white border-gray-200"
                                                }`}
                                        >
                                            <input
                                                type="radio"
                                                name="pickedLead"
                                                value={lead.leadId}
                                                checked={isPicked}
                                                onChange={() => setPickedLeadId(lead.leadId)}
                                                className="mt-1"
                                            />
                                            <div className="text-xs space-y-0.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-semibold text-gray-800">
                                                        {lead.leadName || "Unnamed Lead"}
                                                    </span>
                                                    <span className="font-mono text-[10px] text-gray-500">
                                                        {lead.leadId}
                                                    </span>
                                                    {lead.status && (
                                                        <span className="text-[10px] bg-blue-100 text-blue-800 border border-blue-200 px-1.5 py-0.5 rounded-full">
                                                            {lead.status}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-gray-600">
                                                    📞 {lead.phoneNumber}
                                                    {lead.leadGivenBy
                                                        ? ` • Given by ${lead.leadGivenBy}`
                                                        : ""}
                                                </p>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}


            {/* Step Form */}
            <div className="border p-4 rounded">
                <h2 className="font-semibold text-lg mb-3">
                    {activeTab === "personal" ? "Personal Details" : "Education Details"}
                </h2>

                {formConfig?.[`${activeTab}Details`]
                    ?.filter((section: any) => {
                        const visibleFields = section.fields.filter((f: any) => {
                            if (!f.showWhen) return true;

                            return (
                                formData[f.showWhen.field] === f.showWhen.value
                            );
                        });

                        return visibleFields.length > 0;
                    })
                    .map((section: any) => (
                        <div key={section.sectionName} className="border p-3 rounded mb-4">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="font-semibold">
                                    {section.sectionName === "Personal Details"
                                        ? "Student Details"
                                        : section.sectionName}
                                </h3>

                                {section.sectionName === "Permanent Address Details" && (
                                    <label className="flex items-center gap-2 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={sameAddress}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setSameAddress(checked);

                                                if (checked) {
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        "Permanent  Country": prev["Country"] || "",
                                                        "Permanent  State": prev["State"] || "",
                                                        "Permanent City": prev["City"] || "",
                                                        "Permanent Pincode": prev["Pincode"] || "",
                                                        "Permanent Address": prev["Address"] || "",
                                                    }));
                                                } else {
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        "Permanent  Country": "",
                                                        "Permanent  State": "",
                                                        "Permanent City": "",
                                                        "Permanent Pincode": "",
                                                        "Permanent Address": "",
                                                    }));
                                                }
                                            }}
                                        />
                                        Same as Current Address
                                    </label>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {section.fields
                                    .filter((f: any) => {
                                        if (!f.showWhen) return true;

                                        return (
                                            formData[f.showWhen.field] === f.showWhen.value
                                        );
                                    })
                                    .map((f: any) => (
                                        <div
                                            key={f.fieldName}
                                            className={`flex flex-col relative border rounded p-2 ${f.type === "declaration"
                                                ? "col-span-1 sm:col-span-2 lg:col-span-3"
                                                : ""
                                                }`}
                                        >
                                            {/* REMOVE BUTTON */}
                                            {f.isCustom && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        removeField(
                                                            activeTab,
                                                            section.sectionName,
                                                            f.fieldName
                                                        )
                                                    }
                                                    className="absolute top-1 right-1 text-red-600 font-bold text-sm"
                                                    title="Remove field"
                                                >
                                                    ✕
                                                </button>
                                            )}

                                            <label className="text-xs font-semibold mb-1">
                                                {f.fieldName}
                                                {f.required && (
                                                    <span className="text-red-500"> *</span>
                                                )}
                                            </label>

                                            {renderField(f)}
                                        </div>
                                    ))}
                            </div>
                        </div>
                    ))}

            </div>

            {/* Navigation Buttons */}
            <div className="flex justify-end gap-2">
                {activeTab === "education" && (
                    <button type="button" onClick={handlePrev} className="px-4 py-2 bg-gray-500 text-white rounded">
                        ← Previous
                    </button>
                )}
                {activeTab === "personal" && (
                    <button type="button" onClick={handleNext} className="px-4 py-2 bg-blue-600 text-white rounded">
                        Next →
                    </button>
                )}
                {activeTab === "education" && (
                    <button type="submit" disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded">
                        {loading ? "Submitting..." : "Submit"}
                    </button>
                )}
            </div>
        </form>
    )
}
