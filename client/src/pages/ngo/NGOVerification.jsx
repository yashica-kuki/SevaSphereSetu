import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { CheckCircle2, Circle, ShieldCheck, FileWarning, FolderOpen, FileText, Upload, Download, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { get, send } from "../../lib/q";
import { dateTime, title } from "../../lib/format";
import { PageHeader, Section, Notice, Btn, QueryState } from "../../components/portal/ui";
import { StatusBadge } from "../../components/grid/cells";

const STEPS = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "VERIFIED"];
const COPY = {
  DRAFT: "Complete your profile and upload the required documents, then submit for review.",
  SUBMITTED: "Your application is in the review queue. We will update this page when a reviewer picks it up.",
  UNDER_REVIEW: "A reviewer is checking your documents.",
  VERIFIED: "Your organization is verified and can receive donations from the SevaSphere agent.",
  REJECTED: "Your application was rejected. Read the reviewer's note, correct the issues and submit again.",
  ACTION_REQUIRED: "The reviewer needs corrections before they can continue. Update the flagged items and resubmit.",
  SUSPENDED: "Your organization is suspended and cannot receive donations. Contact support.",
};

const fetchDocuments = async () => {
  const response = await fetch("/api/ngo/documents", {
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Unable to load documents.");
  }

  return result.data;
};

// "india" types apply only to Indian NGOs; the server enforces the same rule.
const documentTypes = [
  { value: "REGISTRATION_CERTIFICATE", label: "Registration Certificate" },
  { value: "PAN_CARD", label: "PAN Card", india: true },
  { value: "BANK_PROOF", label: "Bank Proof" },
  { value: "TAX_CERTIFICATE", label: "Tax Certificate" },
  { value: "TAX_EXEMPTION_PROOF", label: "Tax-exemption proof (e.g. 501(c)(3), Gift Aid)" },
  { value: "CERT_12A", label: "12A Certificate", india: true },
  { value: "CERT_80G", label: "80G Certificate", india: true },
  { value: "CSR1_CERTIFICATE", label: "CSR-1 Registration", india: true },
  { value: "DARPAN_CERTIFICATE", label: "NGO DARPAN Registration", india: true },
  { value: "OTHER", label: "Other Document" },
];

const documentStatusStyles = {
  PENDING: "bg-yellow-100 text-yellow-800",
  UNDER_REVIEW: "bg-blue-100 text-blue-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  ACTION_REQUIRED: "bg-orange-100 text-orange-800",
};

function DocumentsSection() {
  const queryClient = useQueryClient();
  const ver = useQuery({ queryKey: ["ngo-verification"], queryFn: () => get("/ngo/verification") });
  const isIndia = (ver.data?.countryCode || "IN") === "IN";
  const typeOptions = documentTypes.filter((t) => isIndia || !t.india);

  const [documentType, setDocumentType] = useState(
    "REGISTRATION_CERTIFICATE"
  );
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const {
    data: documents = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["ngo-documents"],
    queryFn: fetchDocuments,
  });

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      toast.error("Only PDF, JPG and PNG files are allowed.");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must not exceed 5 MB.");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      toast.error("Please select a document.");
      return;
    }

    const payload = new FormData();

    // Append type before document so Multer receives the field first.
    payload.append("type", documentType);
    payload.append("document", selectedFile);

    setUploading(true);

    try {
      const response = await fetch("/api/ngo/documents", {
        method: "POST",
        credentials: "include",
        body: payload,
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Document upload failed.");
      }

      toast.success("Document uploaded successfully.");

      setSelectedFile(null);
      event.target.reset();

      await queryClient.invalidateQueries({
        queryKey: ["ngo-documents"],
      });
      queryClient.invalidateQueries({ queryKey: ["ngo-verification"] });
    } catch (err) {
      toast.error(err.message || "Unable to upload document.");
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (document) => {
    setDownloadingId(document.id);

    try {
      const response = await fetch(
        `/api/ngo/documents/${document.id}/download`,
        {
          credentials: "include",
        }
      );

      if (!response.ok) {
        let message = "Unable to download document.";

        try {
          const result = await response.json();
          message = result.message || message;
        } catch {
          // Keep the default error message.
        }

        throw new Error(message);
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);

      const link = window.document.createElement("a");
      link.href = objectUrl;
      link.download = document.fileName || "ngo-document";
      window.document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(objectUrl);
    } catch (err) {
      toast.error(err.message || "Unable to download document.");
    } finally {
      setDownloadingId(null);
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return "Unknown size";
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E4EFE9] text-[#094C3B]">
            <Upload size={23} />
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#094C3B]">
              Upload verification document
            </h2>
            <p className="mt-1 text-sm text-[#5E6460]">
              Submit your organization's documents for verification.
            </p>
          </div>
        </div>

        <form onSubmit={handleUpload} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="documentType"
              className="mb-2 block text-sm font-medium text-[#2A2D2B]"
            >
              Document type
            </label>

            <select
              id="documentType"
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value)}
              className="w-full rounded-xl border border-[#D9E5DF] bg-white px-4 py-3 text-sm outline-none focus:border-[#094C3B] md:max-w-lg"
            >
              {typeOptions.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ngoDocument"
              className="mb-2 block text-sm font-medium text-[#2A2D2B]"
            >
              Select document
            </label>

            <input
              id="ngoDocument"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={handleFileChange}
              className="block w-full rounded-xl border border-[#D9E5DF] bg-white p-3 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-[#E4EFE9] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-[#094C3B]"
            />

            <p className="mt-2 text-xs text-[#5E6460]">
              Accepted formats: PDF, JPG, PNG. Maximum size: 5 MB.
            </p>

            {selectedFile && (
              <p className="mt-3 text-sm text-[#2A2D2B]">
                Selected: <strong>{selectedFile.name}</strong>
                {" · "}
                {formatFileSize(selectedFile.size)}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center gap-2 rounded-full bg-[#094C3B] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#07372B] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload size={17} />
            {uploading ? "Uploading..." : "Upload document"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#094C3B]">
              Uploaded documents
            </h2>
            <p className="mt-1 text-sm text-[#5E6460]">
              Track the review status of each submitted document.
            </p>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 rounded-full border border-[#D9E5DF] px-4 py-2 text-sm font-medium text-[#094C3B]"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {isLoading ? (
          <p className="mt-6 text-sm text-[#5E6460]">
            Loading documents...
          </p>
        ) : isError ? (
          <div className="mt-6 rounded-xl bg-red-50 p-4">
            <p className="text-sm text-red-700">
              {error.message || "Unable to load documents."}
            </p>
            <button
              onClick={() => refetch()}
              className="mt-3 text-sm font-semibold text-red-700 underline"
            >
              Try again
            </button>
          </div>
        ) : documents.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-[#D9E5DF] p-10 text-center">
            <FolderOpen
              size={35}
              className="mx-auto text-[#8A9990]"
            />
            <p className="mt-3 font-semibold text-[#094C3B]">
              No documents uploaded yet
            </p>
            <p className="mt-1 text-sm text-[#5E6460]">
              Upload your organization's verification documents above.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {documents.map((document) => {
              const typeLabel =
                documentTypes.find(
                  (type) => type.value === document.type
                )?.label || document.type;

              return (
                <div
                  key={document.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#E4E6E3] p-4 md:flex-row md:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E4EFE9] text-[#094C3B]">
                      <FileText size={21} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-semibold text-[#094C3B]">
                        {typeLabel}
                      </h3>

                      <p className="mt-1 break-all text-xs text-[#5E6460]">
                        {document.fileName}
                      </p>

                      <p className="mt-1 text-xs text-[#5E6460]">
                        {formatFileSize(document.fileSize)}
                        {" · "}
                        Uploaded {formatDate(document.createdAt)}
                      </p>

                      {document.reviewReason && (
                        <p className="mt-2 rounded-lg bg-orange-50 p-2 text-xs text-orange-800">
                          Review note: {document.reviewReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${documentStatusStyles[document.reviewStatus] ||
                        "bg-gray-100 text-gray-700"
                        }`}
                    >
                      {(document.reviewStatus || "PENDING").replaceAll(
                        "_",
                        " "
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDownload(document)}
                      disabled={downloadingId === document.id}
                      className="inline-flex items-center gap-2 rounded-full border border-[#D9E5DF] px-3 py-2 text-xs font-semibold text-[#094C3B] hover:bg-[#F4F6F4] disabled:opacity-50"
                    >
                      <Download size={15} />
                      {downloadingId === document.id
                        ? "Downloading..."
                        : "Download"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function NGOVerification() {
  const { hash, key } = useLocation();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["ngo-verification"], queryFn: () => get("/ngo/verification") });
  // Jump to the upload area for /ngo/verification#documents, once the content above it has rendered.
  useEffect(() => {
    if (hash === "#documents" && q.isSuccess) document.getElementById("documents")?.scrollIntoView({ behavior: "smooth" });
  }, [hash, key, q.isSuccess]);
  const submit = useMutation({
    mutationFn: () => send("post", "/ngo/verification/submit"),
    onSuccess: (r) => { toast.success(r.message); qc.invalidateQueries({ queryKey: ["ngo-verification"] }); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <PageHeader title="Verification & Docs" subtitle="Only verified organizations appear to donors and can receive donations." />
      <QueryState query={q}>{(v) => {
        const idx = STEPS.indexOf(v.status);
        return (
          <div className="space-y-6">
            <Section title="Status" actions={<StatusBadge value={v.status} />}>
              <ol className="mb-4 grid gap-3 sm:grid-cols-4">{STEPS.map((s, i) => (
                <li key={s} className={`rounded-xl border p-3 text-sm ${i <= idx ? "border-forest bg-sage/50 font-semibold text-forest" : "border-border text-[#7C827F]"}`}>{i + 1}. {title(s)}</li>))}</ol>
              <p className="text-sm text-[#444A47]">{COPY[v.status]}</p>
              {v.submittedAt && <p className="mt-1 text-xs text-[#7C827F]">Submitted {dateTime(v.submittedAt)}{v.reviewedAt ? ` · Reviewed ${dateTime(v.reviewedAt)}` : ""}</p>}
              {v.reviewNote && <Notice tone={v.status === "VERIFIED" ? "success" : "warn"} className="mt-4"><b>Reviewer note:</b> {v.reviewNote}</Notice>}
            </Section>
            <div className="grid gap-6 lg:grid-cols-2">
              <Section title="Profile checklist" actions={<Link to="/ngo/profile" className="text-sm font-semibold text-forest underline">Edit profile</Link>}>
                <ul className="grid gap-2 sm:grid-cols-2">{v.checklist.profile.map((p) => (
                  <li key={p.field} className="flex items-center gap-2 text-sm">{p.complete ? <CheckCircle2 size={16} className="text-emerald-600" /> : <Circle size={16} className="text-[#B3B7B5]" />}{title(p.field.replace(/([A-Z])/g, " $1"))}</li>))}</ul>
              </Section>
              <Section title="Required documents" actions={<Link to="#documents" className="text-sm font-semibold text-forest underline">Upload documents</Link>}>
                <ul className="space-y-3">{v.checklist.documents.map((d) => (
                  <li key={d.type} className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2">{d.complete ? <CheckCircle2 size={16} className="text-emerald-600" /> : d.uploaded ? <FileWarning size={16} className="text-orange-600" /> : <Circle size={16} className="text-[#B3B7B5]" />}{title(d.type)}</span>
                    {d.uploaded ? <StatusBadge value={d.reviewStatus} /> : <span className="text-xs text-[#979C99]">Not uploaded</span>}</li>))}</ul>
              </Section>
            </div>
            <div id="documents" className="scroll-mt-24"><DocumentsSection /></div>
            <div className="flex items-center gap-3">
              <Btn disabled={!v.canSubmit} loading={submit.isPending} onClick={() => submit.mutate()}><ShieldCheck size={16} /> Submit for verification</Btn>
              {!v.canSubmit && !["SUBMITTED", "UNDER_REVIEW", "VERIFIED"].includes(v.status) && <span className="text-sm text-[#5E6460]">Complete every checklist item to enable submission.</span>}
            </div>
          </div>);
      }}</QueryState>
    </>
  );
}
