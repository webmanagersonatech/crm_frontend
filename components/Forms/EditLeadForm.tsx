"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { Edit3 } from "lucide-react";
import { getLeadById, updateLead, Lead, getMediumSources } from "@/app/lib/request/leadRequest";
import { getActiveInstitutions } from "@/app/lib/request/institutionRequest";
import { getSettingsByInstitute } from "@/app/lib/request/settingRequest";
import { Country, State, City } from "country-state-city";
import { todayIST, toISTDateString } from "@/app/lib/istDate";

interface OptionType {
  value: string;
  label: string;
}

export default function EditLeadPage() {
  const router = useRouter();
  const { id } = useParams();

  const [loading, setLoading] = useState(false);
  const [institutions, setInstitutions] = useState<OptionType[]>([]);
  const [programOptions, setProgramOptions] = useState<OptionType[]>([]);
  const [countryOptions, setCountryOptions] = useState<OptionType[]>([]);
  const [stateOptions, setStateOptions] = useState<OptionType[]>([]);
  const [cityOptions, setCityOptions] = useState<OptionType[]>([]);
  const [selectedInstitute, setSelectedInstitute] = useState<string>("");
  const [applicantAge, setApplicantAge] = useState<number>(18);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mediumOptions, setMediumOptions] = useState<OptionType[]>([]);
  const [isCustomMedium, setIsCustomMedium] = useState(false);
  const [customMedium, setCustomMedium] = useState("");
  const [initialMediumSynced, setInitialMediumSynced] = useState(false);
  const [form, setForm] = useState<Partial<Lead>>({
    instituteId: "",
    programId: "",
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
    description: "",
    counsellorName: "",
    medium: "",
    leadSource: "offline",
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



  // --- Load Medium Sources ---
  useEffect(() => {
    const loadMediumSources = async () => {
      try {
        const targetInstitute = selectedInstitute || form.instituteId || undefined;
        const res = await getMediumSources(targetInstitute);

        const options = (res?.mediumsources || []).map((m: string) => ({
          value: m,
          label: m,
        }));

        // ✅ Append "Other"
        // options.push({ value: "__OTHER__", label: "Other" });

        setMediumOptions(options);
      } catch (error) {
        console.error("Failed to load medium sources:", error);
        setMediumOptions([{ value: "__OTHER__", label: "Other" }]);
      }
    };

    loadMediumSources();
  }, [selectedInstitute, form.instituteId]);


  // --- Seed custom medium UI from DB (only once) ---
  useEffect(() => {
    if (initialMediumSynced) return;
    if (!form.medium || mediumOptions.length === 0) return;

    const existsInOptions = mediumOptions.some(
      (opt) => opt.value === form.medium && opt.value !== "__OTHER__"
    );

    if (!existsInOptions && form.medium.trim() !== "") {
      // Existing lead has a custom medium value → use "Other" mode
      setIsCustomMedium(true);
      setCustomMedium(form.medium);
    } else {
      setIsCustomMedium(false);
      setCustomMedium("");
    }

    setInitialMediumSynced(true);
  }, [mediumOptions, form.medium, initialMediumSynced]);
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!form.programId) newErrors.program = "Program is required";
    if (!form.candidateName?.trim())
      newErrors.candidateName = "Candidate name is required";
    if (!form.counsellorName?.trim())
      newErrors.counsellorName = "Counsellor name is required";
    if (!form.phoneNumber) {
      newErrors.phoneNumber = "Phone number is required";
    } else if (!/^[0-9]{10}$/.test(form.phoneNumber)) {
      newErrors.phoneNumber = "Enter valid 10 digit phone number";
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      newErrors.email = "Enter a valid email address";
    }
    if (isCustomMedium && !customMedium.trim()) {
      newErrors.medium = "Please enter the medium source name";
    }
    if (form.dateOfBirth) {
      const today = new Date();
      const dobDate = new Date(form.dateOfBirth);

      if (dobDate > today) {
        newErrors.dateOfBirth = "Future date is not allowed";
      } else if (!isValidAge(form.dateOfBirth, applicantAge)) {
        newErrors.dateOfBirth = `Must be at least ${applicantAge} years old`;
      }
    }
    if (!form.country)
      newErrors.country = "Country is required";
    if (!form.state)
      newErrors.state = "State is required";
    if (!form.city)
      newErrors.city = "City is required";
    if (!form.communication)
      newErrors.communication = "Communication is required";

    // Followup date required only when status = Followup
    if (form.status === "Followup" && !form.followUpDate) {
      newErrors.followUpDate = "Follow up date is required";
    }

    if (form.dateOfBirth && !isValidAge(form.dateOfBirth, applicantAge)) {
      newErrors.dateOfBirth = `Must be at least ${applicantAge} years old`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };


  const handleMediumChange = (selected: SingleValue<OptionType>) => {
    setErrors((prev) => ({ ...prev, medium: "" }));

    // Case 1: Cleared (user pressed X or selected nothing)
    if (!selected) {
      setIsCustomMedium(false);
      setCustomMedium("");
      setForm((prev) => ({ ...prev, medium: "" }));
      return;
    }

    // Case 2: "Other" selected → show custom text field
    if (selected.value === "__OTHER__") {
      setIsCustomMedium(true);
      setCustomMedium("");
      setForm((prev) => ({ ...prev, medium: "" }));
      return;
    }

    // Case 3: Normal option selected
    setIsCustomMedium(false);
    setCustomMedium("");
    setForm((prev) => ({ ...prev, medium: selected.value }));
  };
  //  Load institutions & countries
  useEffect(() => {
    const loadData = async () => {
      try {
        const activeInstitutions = await getActiveInstitutions();
        setInstitutions(
          activeInstitutions.map((inst: any) => ({
            value: inst.instituteId,
            label: inst.name,
          }))
        );
        const countries = Country.getAllCountries();
        setCountryOptions(countries.map(c => ({ value: c.isoCode, label: c.name })));
      } catch {
        toast.error("Failed to load institutions or countries.");
      }
    };
    loadData();
  }, []);

  //  Load existing lead details
  useEffect(() => {
    if (!id) return;
    const loadLead = async () => {
      try {
        const data = await getLeadById(id as string);

        const normalizeDate = (date: any) =>
          date ? toISTDateString(date) : "";

        const { counsellorName, ...rest } = data;

        setForm({
          ...rest,
          dateOfBirth: normalizeDate(data.dateOfBirth),
          followUpDate: normalizeDate(data.followUpDate),
        });

        setSelectedInstitute(data.instituteId);

        // preload state and city
        if (data.country) {
          const country = Country.getAllCountries().find(c => c.name === data.country);
          if (country) {
            const states = State.getStatesOfCountry(country.isoCode);
            setStateOptions(states.map(s => ({ value: s.isoCode, label: s.name })));
            if (data.state) {
              const state = states.find(s => s.name === data.state);
              if (state) {
                const cities = City.getCitiesOfState(country.isoCode, state.isoCode);
                setCityOptions(cities.map(c => ({ value: c.name, label: c.name })));
              }
            }
          }
        }
      } catch (error: any) {
        console.error(error);
        toast.error("Failed to load lead.");
      }
    };
    loadLead();
  }, [id]);

  //  Sync institute selection after institutions load
  useEffect(() => {
    if (institutions.length && form.instituteId) {
      setSelectedInstitute(form.instituteId);
    }
  }, [institutions, form.instituteId]);

  //  Load programs when institute changes
  useEffect(() => {
    if (!selectedInstitute) {
      setProgramOptions([]);
      setForm(prev => ({ ...prev, program: "" }));
      return;
    }
    const loadPrograms = async () => {
      try {
        const settings = await getSettingsByInstitute(selectedInstitute);
        if (settings.applicantAge) {
          setApplicantAge(settings.applicantAge);
        }

        if (settings.courses?.length) {
          setProgramOptions(
            settings.courses.map((course: any) => ({
              value: course.courseId,
              label: course.name,
            }))
          );
        } else {
          setProgramOptions([]);
        }
      } catch {
        setProgramOptions([]);
        toast.error("Failed to load programs.");
      }
    };
    loadPrograms();
  }, [selectedInstitute]);

  //  Input handlers
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    let newValue = value;

    if (name === "candidateName" || name === "counsellorName") {
      newValue = value.replace(/[^a-zA-Z\s]/g, "");
    }

    if (name === "phoneNumber") {
      newValue = value.replace(/[^0-9]/g, "").slice(0, 10);
    }

    setForm(prev => ({ ...prev, [name]: newValue }));

    setErrors(prev => ({ ...prev, [name]: "" }));
  };

  const handleSelectChange = (name: keyof Lead, selected: SingleValue<OptionType>) => {
    let newValue = selected?.value || "";
    if (name === "country" || name === "state") newValue = selected?.label || "";

    setForm(prev => ({ ...prev, [name]: newValue }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    if (name === "instituteId") setSelectedInstitute(selected?.value || "");

    if (name === "country" && selected?.value) {
      const states = State.getStatesOfCountry(selected.value);
      setStateOptions(states.map(s => ({ value: s.isoCode, label: s.name })));
      setCityOptions([]);
      setForm(prev => ({ ...prev, state: "", city: "" }));
    }

    if (name === "state" && selected?.value && form.country) {
      const countryIso = Country.getAllCountries().find(c => c.name === form.country)?.isoCode;
      if (countryIso) {
        const cities = City.getCitiesOfState(countryIso, selected.value);
        setCityOptions(cities.map(c => ({ value: c.name, label: c.name })));
        setForm(prev => ({ ...prev, city: "" }));
      }
    }
  };

  //  Save updates
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fill all required fields correctly.");
      return;
    }

    setLoading(true);

    try {
      // ✅ Resolve medium (empty string means "clear it")
      const finalMedium = isCustomMedium
        ? customMedium.trim()
        : (form.medium ?? "").trim();

      const payload: Partial<Lead> = { ...form, medium: finalMedium };
      if (!payload.email || !String(payload.email).trim()) {
        delete payload.email;   // don't overwrite existing DB email with empty string
      }

      await updateLead(id as string, payload);

      toast.success("Lead updated successfully!");
      router.push("/leads");
    } catch (err: any) {
      toast.error(err.message || "Failed to update lead.");
    } finally {
      setLoading(false);
    }
  };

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

  if (loading)
    return <p className="p-6 text-gray-600">Loading lead details...</p>;

  return (
    <div className="p-6">

      <div className="flex items-center gap-2 mb-6">
        <Edit3 className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
          Edit Lead
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
        {/* Program */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold mb-1">Program <span className="text-red-500">* </span></label>
          <Select
            options={programOptions}
            value={programOptions.find(opt => opt.value === form.programId) || null}
            onChange={selected => handleSelectChange("programId", selected)}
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
            value={form.candidateName || ""}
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
            onChange={handleChange}
            placeholder="Enter counsellor name "
            className={`${inputClass} ${errors.counsellorName ? "border-red-500 focus:ring-red-500" : ""}`}

          />
          {errors.counsellorName && (
            <span className="text-red-500 text-xs mt-1">
              {errors.counsellorName}
            </span>
          )}
        </div>


        {/* UG Degree */}


        {selectedInstitute !== "INS-3-ZXYXKM" && (<div className="flex flex-col">
          <label className="text-sm font-semibold mb-1">UG Degree</label>
          <input
            type="text"
            name="ugDegree"
            value={form.ugDegree || ""}
            onChange={handleChange}
            className={inputClass}
          />
        </div>)}



        {/* Phone */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold mb-1">Phone Number <span className="text-red-500">* </span></label>
          <input
            type="text"
            name="phoneNumber"
            value={form.phoneNumber || ""}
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
        {/* DOB */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold mb-1">Date of Birth </label>
          <input
            type="date"
            name="dateOfBirth"
            value={form.dateOfBirth || ""}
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
            value={countryOptions.find(opt => opt.label === form.country) || null}
            onChange={selected => handleSelectChange("country", selected)}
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
            value={stateOptions.find(opt => opt.label === form.state) || null}
            onChange={selected => handleSelectChange("state", selected)}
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
          <label className="text-sm font-semibold mb-1">City <span className="text-red-500">* </span></label>
          <Select
            options={cityOptions}
            value={cityOptions.find(opt => opt.label === form.city) || null}
            onChange={selected => handleSelectChange("city", selected)}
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
          <label className="text-sm font-semibold mb-1">Status <span className="text-red-500">* </span></label>
          <Select
            options={statusOptions}
            value={statusOptions.find(opt => opt.value === form.status)}
            onChange={selected => handleSelectChange("status", selected)}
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
            isDisabled          // ✅ read-only in edit mode
            placeholder="Select Lead Source"
          />
          {errors.leadSource && (
            <span className="text-red-500 text-xs mt-1">
              {errors.leadSource}
            </span>
          )}
        </div>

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

          {errors.medium && (
            <span className="text-red-500 text-xs mt-1">
              {errors.medium}
            </span>
          )}
        </div>

        {/* Communication */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold mb-1">Communication <span className="text-red-500">* </span></label>
          <Select
            options={communicationOptions}
            value={communicationOptions.find(opt => opt.value === form.communication)}
            onChange={selected => handleSelectChange("communication", selected)}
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
          <label className="text-sm font-semibold mb-1">Follow Up Date </label>

          <input
            type="date"
            name="followUpDate"
            value={form.followUpDate || ""}
            min={todayIST()} // allow today & future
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
            value={form.description || ""}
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
            {loading ? "Saving..." : "Update Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
