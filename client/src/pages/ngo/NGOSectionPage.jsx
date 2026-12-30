import { useEffect, useState } from "react";
import DonorPreview from "../../components/ngos/DonorPreview";
import { useCountries, useCurrencies } from "../../lib/useCatalog";
import { currencySymbol } from "../../lib/format";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Save,
  Eye,
  RefreshCw,
  Upload,
} from "lucide-react";

const fetchProfile = async () => {
  const response = await fetch("/api/ngo/profile", {
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Unable to load NGO profile.");
  }

  return result.data;
};

const initialForm = {
  organizationName: "",
  legalName: "",
  registrationNumber: "",
  description: "",
  mission: "",
  vision: "",
  website: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  country: "India",
  minimumDonation: "",
  logoUrl: "",
  galleryUrls: [],
};

const Field = ({ label, name, value, onChange, type = "text", placeholder }) => (
  <div>
    <label className="mb-2 block text-sm font-medium text-[#2A2D2B]" htmlFor={name}>
      {label}
    </label>
    <input
      id={name}
      name={name}
      type={type}
      value={value ?? ""}
      onChange={onChange}
      placeholder={placeholder || `Enter ${label.toLowerCase()}`}
      className="w-full rounded-xl border border-[#D9E5DF] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#094C3B] focus:ring-2 focus:ring-[#094C3B]/10"
    />
  </div>
);

const TextAreaField = ({ label, name, value, onChange, placeholder }) => (
  <div>
    <label className="mb-2 block text-sm font-medium text-[#2A2D2B]" htmlFor={name}>
      {label}
    </label>
    <textarea
      id={name}
      name={name}
      rows={4}
      value={value ?? ""}
      onChange={onChange}
      placeholder={placeholder || `Enter ${label.toLowerCase()}`}
      className="w-full resize-y rounded-xl border border-[#D9E5DF] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#094C3B] focus:ring-2 focus:ring-[#094C3B]/10"
    />
  </div>
);

const statusStyles = {
  VERIFIED: "bg-green-100 text-green-800",
  PENDING: "bg-yellow-100 text-yellow-800",
  SUBMITTED: "bg-blue-100 text-blue-800",
  UNDER_REVIEW: "bg-blue-100 text-blue-800",
  REJECTED: "bg-red-100 text-red-800",
  ACTION_REQUIRED: "bg-orange-100 text-orange-800",
  SUSPENDED: "bg-gray-100 text-gray-700",
  DRAFT: "bg-gray-100 text-gray-700",
};


export function ProfileSection() {
  const queryClient = useQueryClient();

  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [galleryInput, setGalleryInput] = useState("");
  const [previewing, setPreviewing] = useState(false);

  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["ngo-profile"],
    queryFn: fetchProfile,
  });

  useEffect(() => {
    if (!profile) return;

    setForm({
      organizationName: profile.organizationName || "",
      legalName: profile.legalName || "",
      registrationNumber: profile.registrationNumber || "",
      description: profile.description || "",
      mission: profile.mission || "",
      vision: profile.vision || "",
      website: profile.website || "",
      phone: profile.phone || "",
      address: profile.address || "",
      city: profile.city || "",
      state: profile.state || "",
      country: profile.country || "India",
      countryCode: profile.countryCode || "IN",
      payoutCurrency: profile.payoutCurrency || "INR",
      registrationAuthority: profile.registrationAuthority || "",
      darpanId: profile.darpanId || "",
      has12A: Boolean(profile.has12A),
      has80G: Boolean(profile.has80G),
      csr1Number: profile.csr1Number || "",
      establishedYear: profile.establishedYear ?? "",
      minimumDonation: profile.minimumDonation ?? "",
      logoUrl: profile.logoUrl || "",
      galleryUrls: profile.galleryUrls || [],
    });
  }, [profile]);

  const countries = useCountries();
  const currencies = useCurrencies();
  const isIndia = form.countryCode === "IN";

  const handleCountry = (event) => {
    const c = countries.data?.find((x) => x.code === event.target.value);
    if (!c) return;
    setForm((previous) => ({ ...previous, countryCode: c.code, country: c.name, payoutCurrency: c.currency || previous.payoutCurrency }));
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const addGalleryImage = () => {
    const url = galleryInput.trim();

    if (!url) return;

    try {
      new URL(url);
    } catch {
      toast.error("Please enter a valid image URL.");
      return;
    }

    if (form.galleryUrls.includes(url)) {
      toast.error("This image URL is already added.");
      return;
    }

    if (form.galleryUrls.length >= 10) {
      toast.error("You can add up to 10 gallery images.");
      return;
    }

    setForm((previous) => ({
      ...previous,
      galleryUrls: [...previous.galleryUrls, url],
    }));

    setGalleryInput("");
  };

  const removeGalleryImage = (url) => {
    setForm((previous) => ({
      ...previous,
      galleryUrls: previous.galleryUrls.filter((item) => item !== url),
    }));
  };

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast.error("Please select a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    const body = new FormData();
    body.append("logo", file);
    setUploadingLogo(true);

    try {
      const response = await fetch("/api/ngo/profile/logo", {
        method: "POST",
        credentials: "include",
        body,
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to upload logo.");
      }
      setForm((previous) => ({
        ...previous,
        logoUrl: result.data?.logoUrl || previous.logoUrl,
      }));
      await queryClient.invalidateQueries({ queryKey: ["ngo-profile"] });
      toast.success("Logo uploaded to cloud storage.");
    } catch (err) {
      toast.error(err.message || "Unable to upload logo.");
    } finally {
      setUploadingLogo(false);
      event.target.value = "";
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();

    if (!form.organizationName.trim() || !form.country.trim()) {
      toast.error("Organization name and country are required.");
      return;
    }

    const minimumDonation =
      form.minimumDonation === "" ? null : Number(form.minimumDonation);

    if (
      minimumDonation !== null &&
      (!Number.isFinite(minimumDonation) || minimumDonation <= 0)
    ) {
      toast.error("Minimum donation must be a positive amount.");
      return;
    }

    const year = form.establishedYear === "" ? null : Number(form.establishedYear);
    const payload = {
      ...form,
      establishedYear: year,
      registrationAuthority: form.registrationAuthority.trim() || null,
      // India-only credentials are sent only for Indian NGOs (the server rejects them otherwise).
      ...(isIndia
        ? { darpanId: form.darpanId.trim() || null, csr1Number: form.csr1Number.trim() || null }
        : { darpanId: undefined, csr1Number: undefined, has12A: undefined, has80G: undefined }),
      organizationName: form.organizationName.trim(),
      country: form.country.trim(),
      minimumDonation,
    };

    setSaving(true);

    try {
      const response = await fetch("/api/ngo/profile", {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update profile.");
      }

      await queryClient.invalidateQueries({
        queryKey: ["ngo-profile"],
      });

      queryClient.invalidateQueries({ queryKey: ["ngo-verification"] });

      toast.success("Organization profile updated successfully.");
    } catch (err) {
      toast.error(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {isLoading ? (
        <div className="rounded-2xl border border-[#E4E6E3] bg-white p-8 text-sm text-[#5E6460]">
          Loading organization profile...
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-red-200 bg-white p-8">
          <p className="text-sm text-red-700">
            {error.message || "Unable to load profile."}
          </p>
          <button
            onClick={() => refetch()}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#094C3B] px-4 py-2 text-sm font-medium text-white"
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E6E3] bg-white p-5">
            <div>
              <p className="text-sm text-[#5E6460]">Verification status</p>
              <p className="mt-1 text-sm text-[#2A2D2B]">
                This status is managed by the SevaSphere verification team.
              </p>
            </div>
            <span
              className={`rounded-full px-4 py-2 text-xs font-semibold ${statusStyles[profile.status] || statusStyles.PENDING
                }`}
            >
              {(profile.status || "PENDING").replaceAll("_", " ")}
            </span>
          </div>

          <div className="mb-6 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setPreviewing(true)} className="inline-flex items-center gap-2 rounded-full border border-forest px-5 py-2.5 text-sm font-semibold text-forest hover:bg-sage">
              <Eye size={16} /> Preview as Donor
            </button>
            <p className="text-sm text-[#5E6460]">See your card and profile, and why a clear description matters.</p>
          </div>
          {previewing && <DonorPreview form={form} status={profile.status} ngoId={profile.id} onClose={() => setPreviewing(false)} />}

          <form onSubmit={handleSave} className="space-y-6">
            <section className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
              <h2 className="mb-5 text-lg font-bold text-[#094C3B]">
                Organization details
              </h2>

              <div className="grid gap-5 md:grid-cols-2">
                <Field
                  label="Organization name *"
                  name="organizationName"
                  value={form.organizationName}
                  onChange={handleChange}
                />
                <Field
                  label="Legal name"
                  name="legalName"
                  value={form.legalName}
                  onChange={handleChange}
                />
                <Field
                  label="Registration number"
                  name="registrationNumber"
                  value={form.registrationNumber}
                  onChange={handleChange}
                />
                <Field
                  label="Website"
                  name="website"
                  type="url"
                  value={form.website}
                  onChange={handleChange}
                />
              </div>

              <div className="mt-5">
                <TextAreaField
                  label="Organization description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                />
              </div>
            </section>

            <section className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
              <h2 className="mb-5 text-lg font-bold text-[#094C3B]">
                Mission and vision
              </h2>
              <div className="space-y-5">
                <TextAreaField
                  label="Mission"
                  name="mission"
                  value={form.mission}
                  onChange={handleChange}
                />
                <TextAreaField
                  label="Vision"
                  name="vision"
                  value={form.vision}
                  onChange={handleChange}
                />
              </div>
            </section>

            <section className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
              <h2 className="mb-5 text-lg font-bold text-[#094C3B]">
                Contact and location
              </h2>

              <div className="grid gap-5 md:grid-cols-2">
                <Field
                  label="Phone"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                />
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#2A2D2B]" htmlFor="countryCode">Country *</label>
                  <select id="countryCode" name="countryCode" value={form.countryCode} onChange={handleCountry}
                    className="w-full rounded-xl border border-[#D9E5DF] bg-white px-4 py-3 text-sm outline-none focus:border-[#094C3B] focus:ring-2 focus:ring-[#094C3B]/10">
                    {(countries.data ?? [{ code: form.countryCode, name: form.country }]).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </select>
                </div>
                <Field
                  label="City"
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                />
                <Field
                  label="State"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                />
              </div>

              <div className="mt-5">
                <TextAreaField
                  label="Address"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                />
              </div>
            </section>

            <section className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
              <h2 className="mb-1 text-lg font-bold text-[#094C3B]">Credentials</h2>
              <p className="mb-5 text-xs text-[#5E6460]">Shown to donors as self-declared details. Our team checks them against your uploaded documents during verification.</p>
              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Year established" name="establishedYear" type="number" value={form.establishedYear} onChange={handleChange} placeholder="e.g. 2008" />
                {!isIndia && <Field label="Registration authority" name="registrationAuthority" value={form.registrationAuthority} onChange={handleChange} placeholder="e.g. Charity Commission, IRS 501(c)(3)" />}
                {isIndia && <Field label="NGO DARPAN ID" name="darpanId" value={form.darpanId} onChange={handleChange} placeholder="e.g. MH/2019/0123456" />}
                {isIndia && <Field label="CSR-1 registration number" name="csr1Number" value={form.csr1Number} onChange={handleChange} placeholder="e.g. CSR00012345" />}
              </div>
              {isIndia && (
                <div className="mt-5 flex flex-wrap gap-6 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={form.has12A} onChange={(e) => setForm((p) => ({ ...p, has12A: e.target.checked }))} /> We hold a 12A registration</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={form.has80G} onChange={(e) => setForm((p) => ({ ...p, has80G: e.target.checked }))} /> We hold an 80G certificate</label>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
              <h2 className="mb-5 text-lg font-bold text-[#094C3B]">
                Donation preferences
              </h2>
              <div className="max-w-md">
                <div className="mb-5">
                  <label className="mb-2 block text-sm font-medium text-[#2A2D2B]" htmlFor="payoutCurrency">Currency you receive donations in</label>
                  <select id="payoutCurrency" name="payoutCurrency" value={form.payoutCurrency} onChange={handleChange}
                    className="w-full rounded-xl border border-[#D9E5DF] bg-white px-4 py-3 text-sm outline-none focus:border-[#094C3B] focus:ring-2 focus:ring-[#094C3B]/10">
                    {(currencies.data ?? [{ code: form.payoutCurrency, name: form.payoutCurrency }]).map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
                  </select>
                  <p className="mt-1 text-xs text-[#5E6460]">Donors can give in any currency; we convert for you. This can't be changed once you have received a donation.</p>
                </div>
                <Field
                  label={`Minimum donation (${currencySymbol(form.payoutCurrency)} ${form.payoutCurrency})`}
                  name="minimumDonation"
                  type="number"
                  value={form.minimumDonation}
                  onChange={handleChange}
                  placeholder="e.g. 100"
                />
              </div>
              <p className="mt-2 text-xs text-[#5E6460]">
                Leave empty if your organization has no minimum donation.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
              <h2 className="mb-5 text-lg font-bold text-[#094C3B]">
                Organization images
              </h2>

              <div className="mb-5 rounded-xl border border-dashed border-[#BFD9CC] bg-ivory/60 p-4">
                <p className="text-sm font-medium text-[#2A2D2B]">
                  Upload organization logo (JPG, PNG, WebP — max 5 MB)
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#094C3B] bg-white px-4 py-2 text-xs font-semibold text-[#094C3B] transition hover:bg-sage">
                    <Upload size={14} />
                    {uploadingLogo ? "Uploading..." : "Choose logo file"}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      disabled={uploadingLogo}
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-xs text-[#5E6460]">
                    Uploaded to Cloudinary and saved automatically.
                  </span>
                </div>
              </div>

              <Field
                label="Logo image URL"
                name="logoUrl"
                type="url"
                value={form.logoUrl}
                onChange={handleChange}
                placeholder="https://res.cloudinary.com/... or https://example.com/logo.png"
              />

              {form.logoUrl && (
                <div className="mt-4">
                  <img
                    src={form.logoUrl}
                    alt="Organization logo preview"
                    className="h-24 w-24 rounded-xl border border-[#E4E6E3] object-cover"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                </div>
              )}

              <div className="mt-6">
                <label className="mb-2 block text-sm font-medium text-[#2A2D2B]">
                  Gallery image URLs (maximum 10)
                </label>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    type="url"
                    value={galleryInput}
                    onChange={(event) => setGalleryInput(event.target.value)}
                    placeholder="https://example.com/image.png"
                    className="min-w-0 flex-1 rounded-xl border border-[#D9E5DF] px-4 py-3 text-sm outline-none focus:border-[#094C3B]"
                  />
                  <button
                    type="button"
                    onClick={addGalleryImage}
                    className="rounded-full border border-[#094C3B] px-5 py-3 text-sm font-semibold text-[#094C3B]"
                  >
                    Add image
                  </button>
                </div>

                {form.galleryUrls.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                    {form.galleryUrls.map((url) => (
                      <div key={url} className="relative">
                        <img
                          src={url}
                          alt="Organization gallery"
                          className="h-28 w-full rounded-xl border border-[#E4E6E3] object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeGalleryImage(url)}
                          className="mt-2 text-xs font-medium text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-[#094C3B] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#07372B] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save size={17} />
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
