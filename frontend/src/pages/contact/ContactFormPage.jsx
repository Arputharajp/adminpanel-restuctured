import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Mail, ArrowLeft, Save, AlertCircle } from "lucide-react";

import contactFormService from "../../services/contactFormService";
import geoService from "../../services/geoService";
import companyService from "../../services/companyService";
import { GetWebsites } from "../../services/websiteService";

export default function ContactFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [selectedCountryId, setSelectedCountryId] = useState("");
  const [selectedStateId, setSelectedStateId] = useState("");
  const [cities, setCities] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [websites, setWebsites] = useState([]);
  const [sameAsPhone, setSameAsPhone] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    description: "",
    city_id: "",
    country_code: "",
    phone: "",
    whatsapp: "",
    company_id: "",
    website_id: "",
    status: "active",
  });

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      setLoading(true);
      setError("");
      try {
        const [countryRes, compRes, webRes] = await Promise.all([
          geoService.getCountries({ all: true }),
          companyService.getCompanies({ all: true }),
          GetWebsites({ all: true }),
        ]);

        if (!active) return;
        setCountries(countryRes?.data || countryRes?.countries || []);
        setCompanies(compRes?.data || compRes?.companies || []);
        setWebsites(webRes?.data || webRes?.websites || []);

        if (isEdit) {
          const cfRes = await contactFormService.getContactFormById(id);
          if (!active) return;
          if (cfRes?.success && cfRes.data) {
            const c = cfRes.data;
            const phoneVal = c.mobile || c.phone || "";
            const waVal = c.whatsapp || "";
            setSameAsPhone(Boolean(phoneVal && waVal && phoneVal === waVal));
            setFormData({
              name: c.name || "",
              email: c.email || "",
              description: c.description || "",
              city_id: c.city_id ? String(c.city_id) : "",
              country_code: c.country_code || "",
              phone: phoneVal,
              whatsapp: waVal,
              company_id: c.company_id ? String(c.company_id) : "",
              website_id: c.website_id ? String(c.website_id) : "",
              status: c.status === "inactive" ? "inactive" : "active",
            });
          } else {
            setError(cfRes?.message || "Contact form record not found.");
          }
        }
      } catch (err) {
        if (active) {
          setError(err?.response?.data?.message || err?.message || "Failed to load form data.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  useEffect(() => {
    let active = true;
    const params = { all: true };
    if (selectedCountryId) params.country_id = selectedCountryId;
    geoService.getStates(params).then((res) => {
      if (active) setStates(res?.data || res?.states || []);
    });
    return () => {
      active = false;
    };
  }, [selectedCountryId]);

  useEffect(() => {
    let active = true;
    const params = { all: true };
    if (selectedStateId) params.state_id = selectedStateId;
    else if (selectedCountryId) params.country_id = selectedCountryId;
    geoService.getCities(params).then((res) => {
      if (!active) return;
      const list = res?.data || res?.cities || [];
      setCities(list);
      if (!selectedStateId && formData.city_id) {
        const matched = list.find((ci) => String(ci.id) === String(formData.city_id));
        if (matched?.state_id) setSelectedStateId(String(matched.state_id));
        if (matched?.country_id && !selectedCountryId) setSelectedCountryId(String(matched.country_id));
      }
    });
    return () => {
      active = false;
    };
  }, [selectedCountryId, selectedStateId, formData.city_id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!formData.name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!formData.email.trim()) {
      setError("Email is required.");
      return;
    }
    const cleanPhone = formData.phone.replace(/[^\d+\-\s()]/g, "").trim();
    const cleanWa = (sameAsPhone ? cleanPhone : formData.whatsapp).replace(/[^\d+\-\s()]/g, "").trim();
    if (cleanPhone && cleanPhone.replace(/\D/g, "").length < 7) {
      setError("Please enter a valid mobile number (at least 7 digits).");
      return;
    }
    if (cleanWa && cleanWa.replace(/\D/g, "").length < 7) {
      setError("Please enter a valid WhatsApp number (at least 7 digits).");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        mobile: cleanPhone || null,
        whatsapp: cleanWa || null,
        name: formData.name.trim(),
        email: formData.email.trim(),
        city_id: formData.city_id ? Number(formData.city_id) : null,
        company_id: formData.company_id ? Number(formData.company_id) : null,
        website_id: formData.website_id ? Number(formData.website_id) : null,
      };
      const res = isEdit
        ? await contactFormService.updateContactForm(id, payload)
        : await contactFormService.createContactForm(payload);

      if (res?.success) {
        navigate("/contact-forms");
      } else {
        setError(res?.message || "Failed to save contact form.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to save contact form.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/contact-forms")}
          className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isEdit ? `Edit Contact Inquiry #${id}` : "Add Contact Inquiry"}
            </h1>
            <p className="text-xs text-slate-500">
              {isEdit ? "Update contact inquiry details" : "Create a new contact form record"}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5"
      >
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">Loading form...</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Enter full name"
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                  placeholder="name@example.com"
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Country Code
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={formData.country_code}
                  onChange={(e) => setFormData((p) => ({ ...p, country_code: e.target.value.slice(0, 10) }))}
                  placeholder="+91"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mobile Number</label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={formData.phone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^\d+\-\s()]/g, "").slice(0, 20);
                    setFormData((p) => ({
                      ...p,
                      phone: val,
                      ...(sameAsPhone ? { whatsapp: val } : {}),
                    }));
                  }}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
                <label className="inline-flex items-center gap-2 mt-2 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sameAsPhone}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSameAsPhone(checked);
                      if (checked) setFormData((p) => ({ ...p, whatsapp: p.phone }));
                    }}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Same number for WhatsApp
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={formData.whatsapp}
                  disabled={sameAsPhone}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      whatsapp: e.target.value.replace(/[^\d+\-\s()]/g, "").slice(0, 20),
                    }))
                  }
                  placeholder="9876543210"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Country</label>
                <select
                  value={selectedCountryId}
                  onChange={(e) => {
                    setSelectedCountryId(e.target.value);
                    setSelectedStateId("");
                    setFormData((p) => ({ ...p, city_id: "" }));
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">All Countries</option>
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">State</label>
                <select
                  value={selectedStateId}
                  onChange={(e) => {
                    const nextStateId = e.target.value;
                    setSelectedStateId(nextStateId);
                    const matched = states.find((s) => String(s.id) === String(nextStateId));
                    if (matched?.country_id) setSelectedCountryId(String(matched.country_id));
                    setFormData((p) => ({ ...p, city_id: "" }));
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">All States</option>
                  {states.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">City</label>
                <select
                  value={formData.city_id}
                  onChange={(e) => setFormData((p) => ({ ...p, city_id: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">Select City</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Company</label>
                <select
                  value={formData.company_id}
                  onChange={(e) => setFormData((p) => ({ ...p, company_id: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">Select Company</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Website</label>
                <select
                  value={formData.website_id}
                  onChange={(e) => setFormData((p) => ({ ...p, website_id: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">Select Website</option>
                  {websites.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.website_name || w.name || w.domain}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Description / Message
              </label>
              <textarea
                rows={4}
                value={formData.description}
                onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                placeholder="Contact inquiry message..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate("/contact-forms")}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-60 shadow-sm"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? "Saving..." : isEdit ? "Update Contact" : "Save Contact"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
