"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import { toast } from "react-toastify";
import { Country, State, City } from "country-state-city";

import {
  NewAndAdmittedStudent,
  StudentRegistrationPayload,
  updateStudentRegistrationRequest,
} from "@/app/lib/request/studentRequest";

interface Props {
  student: NewAndAdmittedStudent | null;
  onClose: () => void;
  onSaved: () => void;
}

const inputCls =
  "w-full px-3 py-2 text-sm border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]";

const toForm = (s: NewAndAdmittedStudent | null): StudentRegistrationPayload => ({
  firstname: s?.firstname || "",
  lastname: s?.lastname || "",
  email: s?.email || "",
  mobileNo: s?.mobileNo || "",
  country: s?.country || "",
  state: s?.state || "",
  city: s?.city || "",
});

// keeps a saved value selectable even if it is not in the library list
const withCurrent = (list: string[], current: string) =>
  Array.from(new Set(current ? [current, ...list] : list));

export default function EditRegistrationDialog({ student, onClose, onSaved }: Props) {
  const [form, setForm] = useState<StudentRegistrationPayload>(toForm(student));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(toForm(student));
    setError(null);
  }, [student]);

  const countryIso = useMemo(
    () => Country.getAllCountries().find((c) => c.name === form.country)?.isoCode,
    [form.country]
  );
  const stateList = useMemo(
    () => (countryIso ? State.getStatesOfCountry(countryIso) : []),
    [countryIso]
  );
  const stateIso = stateList.find((s) => s.name === form.state)?.isoCode;

  const countries = withCurrent(Country.getAllCountries().map((c) => c.name), form.country);
  const states = withCurrent(stateList.map((s) => s.name), form.state);
  const cities = withCurrent(
    countryIso && stateIso ? City.getCitiesOfState(countryIso, stateIso).map((c) => c.name) : [],
    form.city
  );

  if (!student) return null;

  const set = (patch: Partial<StudentRegistrationPayload>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await updateStudentRegistrationRequest(student._id, form);
      toast.success(res.message || "Student details updated");
      onSaved();
    } catch (err: any) {
      setError(err?.message || "Failed to update student details");
    } finally {
      setSaving(false);
    }
  };

  const textField = (
    key: keyof StudentRegistrationPayload,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {}
  ) => (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      <input
        {...props}
        value={form[key]}
        onChange={(e) => set({ [key]: e.target.value })}
        className={`${inputCls} mt-1 font-normal`}
      />
    </label>
  );

  const selectField = (
    label: string,
    value: string,
    options: string[],
    onChange: (v: string) => void
  ) => (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} mt-1 font-normal`}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={submit}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4 relative"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Close"
          className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 disabled:opacity-50"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <h2 className="text-lg font-semibold text-gray-900">Edit Student Details</h2>
          <p className="text-sm text-gray-500 mt-1">Username: {student.username}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {textField("firstname", "First Name", { required: true })}
          {textField("lastname", "Last Name")}
          {textField("email", "Email", { required: true, type: "email" })}
          {textField("mobileNo", "Mobile", {
            required: true,
            inputMode: "numeric",
            pattern: "[0-9]{10}",
            maxLength: 10,
            title: "10 digit mobile number",
          })}
          {selectField("Country", form.country, countries, (v) =>
            set({ country: v, state: "", city: "" })
          )}
          {selectField("State", form.state, states, (v) => set({ state: v, city: "" }))}
          {selectField("City", form.city, cities, (v) => set({ city: v }))}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-sm rounded-md border border-gray-300 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm rounded-md bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
