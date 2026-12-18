"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";;
import { UserPlus2 } from "lucide-react";
import { createLead, Lead, getMediumSources } from "@/app/lib/request/leadRequest";
import { getActiveInstitutions } from "@/app/lib/request/institutionRequest";
import { getSettingsByInstitute } from "@/app/lib/request/settingRequest";
import { Country, State, City } from "country-state-city";
import { todayIST } from "@/app/lib/istDate";

interface OptionType {
    value: string;
    label: string;
}
interface CreateLeadFormProps {
    refetch?: () => void;
    instituteId?: string;
    leadSource?: string;
    applicationId?: string;
    selectedApplication?: any;
    onSuccess?: () => void;
}
export default function CreateLeadForm({
    refetch,
    instituteId,
    leadSource,
    applicationId,
    selectedApplication,
    onSuccess,
}: CreateLeadFormProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [initLoading, setInitLoading] = useState(true);
    const [institutions, setInstitutions] = useState<OptionType[]>([]);
    const [programOptions, setProgramOptions] = useState<OptionType[]>([]);
    const [countryOptions, setCountryOptions] = useState<OptionType[]>([]);
    const [stateOptions, setStateOptions] = useState<OptionType[]>([]);
    const [cityOptions, setCityOptions] = useState<OptionType[]>([]);
    const [showInstituteDropdown, setShowInstituteDropdown] = useState(false);
    const [selectedInstitute, setSelectedInstitute] = useState<string>("");
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [applicantAge, setApplicantAge] = useState<number>(18);
    const [userDepartments, setUserDepartments] = useState<string[]>([]);
    const [mediumOptions, setMediumOptions] = useState<OptionType[]>([]);
    const [isCustomMedium, setIsCustomMedium] = useState(false);
    const [customMedium, setCustomMedium] = useState("");

    const validateForm = () => {
        const newErrors: Record<string, string> = {};

        if (!form.instituteId) newErrors.instituteId = "Institute is required";
        if (!form.programId) newErrors.program = "Program is required";
        if (!form.candidateName?.trim()) newErrors.candidateName = "Candidate name is required";
        if (!form.counsellorName?.trim()) newErrors.counsellorName = "Counsellor name is required";

        if (!form.phoneNumber) {
            newErrors.phoneNumber = "Phone number is required";
        } else if (!/^[0-9]{10}$/.test(form.phoneNumber)) {
            newErrors.phoneNumber = "Enter valid 10 digit phone number";
        }
        if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
            newErrors.email = "Enter a valid email address";
        }
        if (form.dateOfBirth) {
            if (!isValidAge(form.dateOfBirth, applicantAge)) {
                newErrors.dateOfBirth = `Must be at least ${applicantAge} years old`;
            }
        }
        if (!form.leadSource) {
            newErrors.leadSource = "Lead source is required";
        }
        if (!form.country) newErrors.country = "Country is required";
        if (!form.state) newErrors.state = "State is required";
        if (isCustomMedium && !customMedium.trim()) {
            newErrors.medium = "Please enter the medium source name";
        }
        if (!form.city) newErrors.city = "City is required";
        if (!form.communication) newErrors.communication = "Communication is required";
        if (form.status === "Followup" && !form.followUpDate) {
            newErrors.followUpDate = "Follow up date is required";
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };
    const [form, setForm] = useState<Partial<Lead>>({
        instituteId: "",
        programId: "",
        counsellorName: "",
        candidateName: "",
        ugDegree: "",
        phoneNumber: "",
        dateOfBirth: "",
        country: "",
        state: "",
        email: "",
        city: "",
        status: "New",
        communication: "",
        followUpDate: "",
        medium: "",
        description: "",
        leadSource: leadSource || "offline",
    });

    const statusOptions: OptionType[] = [
        { value: "New", label: "New" },
        { value: "Followup", label: "Followup" },
        { value: "Future Followup", label: "Future Followup" },
        { value: "Not Reachable", label: "Not Reachable" },
        { value: "Switched Off", label: "Switched Off" },
        { value: "Not Picked", label: "Not Picked" },
        { value: "Irrelevant", label: "Irrelevant" },
        { value: "Interested", label: "Interested" },
        { value: "Not Interested", label: "Not Interested" },
        { value: "Cut the call", label: "Cut the call" },
        { value: "Admitted", label: "Admitted" },
        { value: "Closed", label: "Closed" },
    ];

    const leadSourceOptions: OptionType[] = [
        { value: "offline", label: "Offline" },
        { value: "online", label: "Online" },
        { value: "application", label: "Application" },
        { value: "sm-26-paid", label: "SM-26-Paid" },
    ];
    const communicationOptions: OptionType[] = [
        { value: "WhatsApp", label: "WhatsApp" },
        { value: "Offline", label: "Offline" },
        { value: "Online", label: "Online" },
        { value: "Phone", label: "Phone" },

    ];

    useEffect(() => {
        if (selectedApplication) {
            const sections = selectedApplication.personalDetails || [];

            let country = "";
            let state = "";
            let city = "";

            // Loop through all sections and pick first non-empty value
            sections.forEach((section: any) => {
                const fields = section.fields || {};
                if (!country && fields["Country"]) country = fields["Country"];
                if (!state && fields["State"]) state = fields["State"];
                if (!city && fields["City"]) city = fields["City"];
            });

            const personal = sections.find((s: any) => s.sectionName === "Personal Details")?.fields || {};
            const firstName = personal["First Name"] || "";
            const lastName = personal["Last Name"] || "";

            const candidateName =
                personal["Full Name"]?.trim() ||
                `${firstName} ${lastName}`.trim();
            setForm((prev) => ({
                ...prev,
                instituteId: selectedApplication.instituteId || prev.instituteId,
                programId: selectedApplication.programId || "",
                candidateName,
                ugDegree: "", // optional
                phoneNumber: personal["Contact Number"] || "",
                email: personal["Email"] || personal["Email Address"] || prev.email || "",
                dateOfBirth: personal["Date of Birth"] || "",
                country,
                state,
                city,
                status: selectedApplication.status || "New",
                communication: "",
                followUpDate: "",
                description: "",
            }));

            // Populate dropdown options dynamically
            if (country) {
                const countryIso = Country.getAllCountries().find((c) => c.name === country)?.isoCode;
                if (countryIso) {
                    const states = State.getStatesOfCountry(countryIso);
                    setStateOptions(states.map((s) => ({ value: s.isoCode, label: s.name })));

                    if (state) {
                        const stateIso = states.find((s) => s.name === state)?.isoCode;
                        if (stateIso) {
                            const cities = City.getCitiesOfState(countryIso, stateIso);
                            setCityOptions(cities.map((c) => ({ value: c.name, label: c.name })));
                        }
                    }
                }
            }

            // Set selected institute for program dropdown
            if (selectedApplication.instituteId) {
                setSelectedInstitute(selectedApplication.instituteId);
            }
        }
    }, [selectedApplication]);
    // --- Load Medium Sources ---
    useEffect(() => {
        const loadMediumSources = async () => {
            try {
                const targetInstitute = instituteId || selectedInstitute || undefined;
                const res = await getMediumSources(targetInstitute);

                const options = (res?.mediumsources || []).map((m: string) => ({
                    value: m,
                    label: m,
                }));

                // ✅ Append "Other" option
                // options.push({ value: "__OTHER__", label: "Other" });

                setMediumOptions(options);
            } catch (error) {
                console.error("Failed to load medium sources:", error);
                setMediumOptions([{ value: "__OTHER__", label: "Other" }]);
            }
        };

        loadMediumSources();
    }, [instituteId, selectedInstitute]);

    useEffect(() => {
        if (selectedApplication?.programId && programOptions.length) {
            setForm((prev) => ({
                ...prev,
                programId: selectedApplication.programId, // ✅ correct
            }));
        }
    }, [programOptions, selectedApplication]);

    useEffect(() => {
        if (instituteId) {
            // If instituteId is already provided, skip showing the dropdown entirely
            setShowInstituteDropdown(false);
            setSelectedInstitute(instituteId);
            setForm((prev) => ({ ...prev, instituteId }));
            setInitLoading(false);
            return;
        }
        const token = localStorage.getItem("token");
        if (!token) {
            toast.error("Not authorized: please log in.");
            setInitLoading(false);
            return;
        }

        try {
            const payload = token.split(".")[1];
            const decoded: any = JSON.parse(atob(payload));

            const effectiveInstituteId = decoded.instituteId;
            const role = decoded.role;

            setUserDepartments(decoded.departments || []);

            if (role === "superadmin") {

                setShowInstituteDropdown(true);
            } else {
                if (effectiveInstituteId) {
                    setSelectedInstitute(effectiveInstituteId);
                    setForm((prev) => ({
                        ...prev,
                        instituteId: effectiveInstituteId,
                    }));
                }
                setShowInstituteDropdown(false);
            }
        } catch (error) {
            console.error("Failed to decode token:", error);
            setShowInstituteDropdown(false);
        } finally {
            setInitLoading(false);
        }
    }, []);




    const isValidAge = (dob: string, minAge: number) => {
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

        return age >= minAge;
    };



    // --- Load Institutions & Countries ---
    useEffect(() => {
        const loadInstitutions = async () => {
            try {
                const activeInstitutions = await getActiveInstitutions();
                setInstitutions(
                    activeInstitutions.map((inst: any) => ({
                        value: inst.instituteId,
                        label: inst.name,
                    }))
                );
            } catch (err) {
                console.error(err);
                toast.error("Failed to load institutions.");
            }
        };

        const loadCountries = () => {
            const countries = Country.getAllCountries();
            setCountryOptions(
                countries.map((c) => ({ value: c.isoCode, label: c.name }))
            );
        };

        loadInstitutions();
        loadCountries();
    }, []);

    // --- Load Programs when institute changes ---
    useEffect(() => {
        if (!selectedInstitute) {
            setProgramOptions([]);
            setForm((prev) => ({ ...prev, programId: "" }));
            return;
        }

        const loadPrograms = async () => {
            try {
                const settings = await getSettingsByInstitute(selectedInstitute);

                if (settings.applicantAge) {
                    setApplicantAge(settings.applicantAge);
                }

                if (settings.courses && settings.courses.length) {

                    let filteredCourses = settings.courses;

                    // ✅ Apply department filter ONLY if departments exist
                    if (userDepartments && userDepartments.length > 0) {
                        filteredCourses = settings.courses.filter((course: any) =>
                            userDepartments.includes(course.courseId)
                        );
                    }

                    setProgramOptions(
                        filteredCourses.map((course: any) => ({
                            value: course.courseId,
                            label: course.name,
                        }))
                    );

                    // ✅ Reset program if it's not in allowed list
                    setForm((prev) => {
                        const isValid = filteredCourses.some(
                            (c: any) => c.courseId === prev.programId
                        );

                        return {
                            ...prev,
                            programId: isValid ? prev.programId : "",
                        };
                    });

                    // ⚠️ Optional: Show message if nothing allowed
                    if (userDepartments.length > 0 && filteredCourses.length === 0) {
                        toast.error("No programs assigned to your department");
                    }

                } else {
                    setProgramOptions([]);
                    setForm((prev) => ({ ...prev, programId: "" }));
                    toast.error("No courses found in institute settings.");
                }
            } catch (error: any) {
                console.error(error);
                setProgramOptions([]);
                setForm((prev) => ({ ...prev, programId: "" }));
                toast.error("No courses found in institute settings.");
            }
        };

        loadPrograms();
    }, [selectedInstitute]);

    const handleMediumChange = (selected: SingleValue<OptionType>) => {
        if (selected?.value === "__OTHER__") {
            setIsCustomMedium(true);
            setForm((prev) => ({ ...prev, medium: "" })); // will use customMedium on submit
        } else {
            setIsCustomMedium(false);
            setCustomMedium("");
            setForm((prev) => ({ ...prev, medium: selected?.value || "" }));
        }
        setErrors((prev) => ({ ...prev, medium: "" }));
    };

    // --- Input Change Handler ---
    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        const { name, value } = e.target;

        let newValue = value;

        // Allow only letters and space for name fields
        if (name === "candidateName" || name === "counsellorName") {
            newValue = value.replace(/[^a-zA-Z\s]/g, "");
        }

        // Allow only numbers for phone
        if (name === "phoneNumber") {
            newValue = value.replace(/[^0-9]/g, "").slice(0, 10);
        }

        setForm((prev) => ({ ...prev, [name]: newValue }));

        setErrors((prev) => ({
            ...prev,
            [name]: "",
        }));
    };

    // --- Dropdown Change Handler (Fixed for country/state names) ---
    const handleSelectChange = (name: keyof Lead, selected: SingleValue<OptionType>) => {
        let newValue = selected?.value || "";

        // Store full names for country & state
        if (name === "country" || name === "state") {
            newValue = selected?.label || "";
        }

        setForm((prev) => ({ ...prev, [name]: newValue }));
        setErrors((prev) => ({
            ...prev,
            [name]: "",
        }));
        if (name === "instituteId") {
            setSelectedInstitute(selected?.value || "");
        }

        // Cascade: Country → State → City
        if (name === "country" && selected?.value) {
            const states = State.getStatesOfCountry(selected.value);
            setStateOptions(states.map((s) => ({ value: s.isoCode, label: s.name })));
            setCityOptions([]);
            setForm((prev) => ({ ...prev, state: "", city: "" }));
        }

        if (name === "state" && selected?.value && form.country) {
            const countryIso = Country.getAllCountries().find(
                (c) => c.name === form.country
            )?.isoCode;
            if (countryIso) {
                const cities = City.getCitiesOfState(countryIso, selected.value);
                setCityOptions(cities.map((c) => ({ value: c.name, label: c.name })));
                setForm((prev) => ({ ...prev, city: "" }));
            }
        }
    };

    // --- Submit Handler ---
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const isValid = validateForm();
        if (!isValid) {
            toast.error("Please fill all required fields correctly.");
            return;
        }

        setLoading(true);

        try {
            // ✅ Resolve medium: custom text if "Other", else form.medium
            const finalMedium = isCustomMedium
                ? customMedium.trim()
                : (form.medium ?? "").trim();

            // ✅ Build payload — only include medium if it has a value
            const payload: Partial<Lead> & {
                applicationId?: string;
                leadSource?: string;
            } = {
                ...form,
                ...(applicationId ? { applicationId } : {}),
                leadSource: leadSource || form.leadSource || "offline",

            };

            // ✅ Delete medium from payload if empty
            if (!finalMedium) {
                delete payload.medium;
            } else {
                payload.medium = finalMedium;
            }

            if (!payload.email || !String(payload.email).trim()) {
                delete payload.email;
            }

            await createLead(payload);

            toast.success("Lead created successfully!");

            if (applicationId) {
                router.push(`/applications`);
                refetch?.();
                onSuccess?.();
            } else {
                router.push("/leads");
            }

        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to create lead.");
        } finally {
            setLoading(false);
        }
    };



    // --- Styling ---
    const inputClass =
        "border border-gray-300 dark:border-neutral-700 p-2 rounded bg-white dark:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-blue-500";

    const customSelectStyles = (fieldName: string) => ({
        control: (provided: any) => ({
            ...provided,
            borderColor: errors[fieldName] ? "red" : "#d1d5db",
            borderRadius: "0.375rem",
            minHeight: "38px",
            backgroundColor: "white",
            "&:hover": {
                borderColor: errors[fieldName] ? "red" : "#3b82f6",
            },
        }),
        menu: (provided: any) => ({ ...provided, zIndex: 9999 }),
    });

    if (initLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <p className="text-gray-500 text-lg">Loading...</p>
            </div>
        );
    }

    return (
        <div className="p-6">

            <div className="flex items-center gap-2 mb-6">
                <UserPlus2 className="w-6 h-6 text-blue-600" />
                <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
                    Add Lead
                </h1>
            </div>

            <form
                onSubmit={handleSubmit}
                className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
            >
                {/* Institute */}


                {showInstituteDropdown && (
                    <div className="flex flex-col">
                        <label className="text-sm font-semibold mb-1">Institute  <span className="text-red-500">* </span></label>
                        <Select
                            options={institutions}
                            value={institutions.find((opt) => opt.value === form.instituteId) || null}
                            onChange={(selected) => handleSelectChange("instituteId", selected)}
                            styles={customSelectStyles("instituteId")}
                            isClearable
                        />
                    </div>
                )}


                {/* Program */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Program <span className="text-red-500">* </span></label>
                    <Select
                        options={programOptions}
                        value={programOptions.find((opt) => opt.value === form.programId) || null}
                        onChange={(selected) => handleSelectChange("programId", selected)}
                        styles={customSelectStyles("program")}
                        isClearable
                        placeholder="Select Program"
                    />
                    {errors.program && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.program}
                        </span>
                    )}
                </div>

                {/* Candidate Name */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Candidate Name <span className="text-red-500">* </span></label>
                    <input
                        type="text"
                        name="candidateName"
                        value={form.candidateName}
                        onChange={handleChange}
                        className={`${inputClass} ${errors.candidateName ? "border-red-500 focus:ring-red-500" : ""}`}
                    />
                    {errors.candidateName && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.candidateName}
                        </span>
                    )}
                </div>
                {/* Counsellor Name */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Counsellor Name <span className="text-red-500">* </span></label>
                    <input
                        type="text"
                        name="counsellorName"
                        value={form.counsellorName || ""}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, counsellorName: e.target.value }))
                        }
                        className={`${inputClass} ${errors.counsellorName ? "border-red-500 focus:ring-red-500" : ""}`}
                        placeholder="Enter counsellor name"
                    />
                    {errors.counsellorName && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.counsellorName}
                        </span>
                    )}
                </div>


                {/* UG Degree */}

                {form.instituteId !== "INS-3-ZXYXKM" && (
                    <div className="flex flex-col">
                        <label className="text-sm font-semibold mb-1">UG Degree</label>
                        <input
                            type="text"
                            name="ugDegree"
                            value={form.ugDegree}
                            onChange={handleChange}
                            className={inputClass}
                        />
                    </div>)}



                {/* Phone Number */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Phone Number <span className="text-red-500">* </span></label>
                    <input
                        type="text"
                        name="phoneNumber"
                        value={form.phoneNumber}
                        onChange={handleChange}
                        className={`${inputClass} ${errors.phoneNumber ? "border-red-500 focus:ring-red-500" : ""}`}
                    />
                    {errors.phoneNumber && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.phoneNumber}
                        </span>
                    )}
                </div>

                {/* Email (optional) */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Email</label>
                    <input
                        type="email"
                        name="email"
                        value={form.email || ""}
                        onChange={handleChange}
                        placeholder="Enter email (optional)"
                        className={`${inputClass} ${errors.email ? "border-red-500 focus:ring-red-500" : ""}`}
                    />
                    {errors.email && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.email}
                        </span>
                    )}
                </div>

                {/* Date of Birth */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Date of Birth </label>
                    <input
                        type="date"
                        name="dateOfBirth"
                        value={form.dateOfBirth?.toString() || ""}
                        onChange={handleChange}
                        className={`${inputClass} ${errors.dateOfBirth ? "border-red-500 focus:ring-red-500" : ""}`}
                    />
                    {errors.dateOfBirth && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.dateOfBirth}
                        </span>
                    )}
                </div>

                {/* Country */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Country <span className="text-red-500">* </span></label>
                    <Select
                        options={countryOptions}
                        value={countryOptions.find((opt) => opt.label === form.country) || null}
                        onChange={(selected) => handleSelectChange("country", selected)}
                        styles={customSelectStyles("country")}
                        isClearable
                    />
                    {errors.country && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.country}
                        </span>
                    )}
                </div>

                {/* State */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">State <span className="text-red-500">* </span></label>
                    <Select
                        options={stateOptions}
                        value={stateOptions.find((opt) => opt.label === form.state) || null}
                        onChange={(selected) => handleSelectChange("state", selected)}
                        styles={customSelectStyles("state")}
                        isClearable
                    />
                    {errors.state && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.state}
                        </span>
                    )}
                </div>

                {/* City */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">City / Location <span className="text-red-500">* </span></label>
                    <Select
                        options={cityOptions}
                        value={cityOptions.find((opt) => opt.label === form.city) || null}
                        onChange={(selected) => handleSelectChange("city", selected)}
                        styles={customSelectStyles("city")}
                        isClearable

                    />
                    {errors.city && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.city}
                        </span>
                    )}
                </div>

                {/* Status */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Status </label>
                    <Select
                        options={statusOptions}
                        value={statusOptions.find((opt) => opt.value === form.status)}
                        onChange={(selected) => handleSelectChange("status", selected)}
                        styles={customSelectStyles("status")}
                    />
                </div>

                {/* Lead Source */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">
                        Lead Source <span className="text-red-500">* </span>
                    </label>
                    <Select
                        options={leadSourceOptions}
                        value={leadSourceOptions.find((opt) => opt.value === form.leadSource) || null}
                        onChange={(selected) => handleSelectChange("leadSource", selected)}
                        styles={customSelectStyles("leadSource")}
                        isDisabled={!!leadSource}
                        placeholder="Select Lead Source"
                    // ⚠️ do NOT make it clearable if it's required
                    />
                    {errors.leadSource && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.leadSource}
                        </span>
                    )}
                </div>

                {/* Medium Source */}
                {/* Medium Source */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">
                        Medium Source
                    </label>

                    <Select
                        options={mediumOptions}
                        value={
                            isCustomMedium
                                ? mediumOptions.find((opt) => opt.value === "__OTHER__")
                                : mediumOptions.find((opt) => opt.value === form.medium) || null
                        }
                        onChange={handleMediumChange}
                        styles={customSelectStyles("medium")}
                        isClearable
                        placeholder="Select Medium Source"
                    />

                    {/* ✅ Custom Medium Text Field */}
                    {isCustomMedium && (
                        <input
                            type="text"
                            name="customMedium"
                            value={customMedium}
                            onChange={(e) => setCustomMedium(e.target.value)}
                            className={`${inputClass} mt-2`}
                            placeholder="Enter medium source name"
                        />
                    )}
                </div>

                {/* Communication */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">Communication <span className="text-red-500">* </span></label>
                    <Select
                        options={communicationOptions}
                        value={communicationOptions.find(
                            (opt) => opt.value === form.communication
                        )}
                        onChange={(selected) => handleSelectChange("communication", selected)}
                        styles={customSelectStyles("communication")}


                    />
                    {errors.communication && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.communication}
                        </span>
                    )}
                </div>

                {/* Follow Up Date */}
                <div className="flex flex-col">
                    <label className="text-sm font-semibold mb-1">
                        Follow Up Date
                    </label>

                    <input
                        type="date"
                        name="followUpDate"
                        value={form.followUpDate || ""}
                        min={todayIST()} // today + future allowed
                        onChange={handleChange}
                        className={`${inputClass} ${errors.followUpDate ? "border-red-500 focus:ring-red-500" : ""}`}
                    />
                    {errors.followUpDate && (
                        <span className="text-red-500 text-xs mt-1">
                            {errors.followUpDate}
                        </span>
                    )}

                </div>


                {/* Description */}
                <div className="flex flex-col md:col-span-3">
                    <label className="text-sm font-semibold mb-1">Description</label>
                    <textarea
                        name="description"
                        value={form.description}
                        onChange={handleChange}
                        className={inputClass}
                        rows={4}
                    />
                </div>

                {/* Buttons */}
                <div className="md:col-span-3 flex flex-col sm:flex-row justify-end gap-2 mt-4">
                    <button
                        type="button"
                        onClick={() => router.push("/leads")}
                        className="w-full sm:w-auto px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                    >
                        {loading ? "Saving..." : "Save"}
                    </button>
                </div>
            </form>
        </div>
    );
}
