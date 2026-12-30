import { randomUUID } from "crypto";
import { v2 as cloudinary } from "cloudinary";
import { createClient } from "@supabase/supabase-js";
import { HttpError } from "../utils/httpError.js";

const testAssets = new Map();
const isTestEnv = () => process.env.NODE_ENV === "test";

/* ---------------- Cloudinary (Public Images & Impact Media) ---------------- */

export const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_URL ||
      (process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET)
  );

let cloudinaryConfigured = false;
const getCloudinary = () => {
  if (!cloudinaryConfigured) {
    if (process.env.CLOUDINARY_CLOUD_NAME) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
        secure: true,
      });
    } else {
      cloudinary.config({ secure: true });
    }
    cloudinaryConfigured = true;
  }
  return cloudinary;
};

export const cloudinaryResourceTypeForMime = (mimeType = "") => {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  return "raw";
};

export const uploadToCloudinary = async (
  buffer,
  { folder = "sevasphere", resourceType = "image", mimeType = "application/octet-stream" } = {}
) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new HttpError(400, "Uploaded file buffer is empty.");
  }

  if (!isCloudinaryConfigured()) {
    if (isTestEnv()) {
      const publicId = `test-cloud/${folder}/${randomUUID()}`;
      testAssets.set(publicId, { buffer: Buffer.from(buffer), mimeType });
      return {
        secureUrl: `https://res.cloudinary.com/demo/${resourceType}/upload/${publicId}`,
        publicId,
        resourceType,
      };
    }
    throw new HttpError(500, "Cloudinary storage is not configured on the server.");
  }

  const client = getCloudinary();

  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        use_filename: false,
        unique_filename: true,
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          return reject(
            new HttpError(502, error?.message || "Failed to upload media to Cloudinary.")
          );
        }
        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
          resourceType: result.resource_type || resourceType,
        });
      }
    );

    stream.end(buffer);
  });
};

export const deleteFromCloudinary = async (publicId, resourceType = "image") => {
  if (!publicId) return;
  if (testAssets.has(publicId)) {
    testAssets.delete(publicId);
    return;
  }
  if (!isCloudinaryConfigured()) return;

  try {
    const client = getCloudinary();
    await client.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true,
    });
  } catch {
    // Best-effort cleanup so DB deletes aren't blocked by stale media keys.
  }
};

/* ---------------- Supabase Storage (Private NGO KYC Documents) ---------------- */

// Supabase is retiring the legacy `service_role` key (early 2027). Prefer the new secret key
// (`sb_secret_...`) in SUPABASE_SECRET_KEY; the old variable still works until you switch.
const getSupabaseKey = () =>
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export const isSupabaseConfigured = () =>
  Boolean(process.env.SUPABASE_URL && getSupabaseKey());

const getKycBucket = () =>
  process.env.SUPABASE_KYC_BUCKET || "ngo-kyc-documents";

let supabaseClient = null;
const getSupabase = () => {
  if (!supabaseClient) {
    supabaseClient = createClient(
      process.env.SUPABASE_URL,
      getSupabaseKey(),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }
  return supabaseClient;
};

const normalizeStorageKey = (key) => {
  if (!key || typeof key !== "string" || key.includes("..")) {
    throw new HttpError(400, "Invalid document storage reference.");
  }
  return key.replace(/^\/+/, "");
};

export const uploadPrivateKycDocument = async (
  buffer,
  { ngoId, extension = "", mimeType = "application/octet-stream" }
) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new HttpError(400, "Uploaded document buffer is empty.");
  }

  const cleanExt = extension.startsWith(".") ? extension.toLowerCase() : "";
  const storageKey = `ngo/${ngoId}/${randomUUID()}${cleanExt}`;

  if (!isSupabaseConfigured()) {
    if (isTestEnv()) {
      testAssets.set(storageKey, { buffer: Buffer.from(buffer), mimeType });
      return storageKey;
    }
    throw new HttpError(
      500,
      "Supabase Storage is not configured on the server."
    );
  }

  const supabase = getSupabase();
  const { error } = await supabase.storage
    .from(getKycBucket())
    .upload(storageKey, buffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (error) {
    throw new HttpError(
      502,
      error.message || "Failed to store KYC document in Supabase Storage."
    );
  }

  return storageKey;
};

export const createKycSignedUrl = async (
  storageKey,
  expiresInSeconds = 60
) => {
  const cleanKey = normalizeStorageKey(storageKey);

  if (!isSupabaseConfigured()) {
    if (isTestEnv()) {
      return {
        signedUrl: `https://example.supabase.invalid/storage/v1/object/sign/${getKycBucket()}/${cleanKey}?expiresIn=${expiresInSeconds}`,
        expiresIn: expiresInSeconds,
      };
    }
    throw new HttpError(
      500,
      "Supabase Storage is not configured on the server."
    );
  }

  const supabase = getSupabase();
  const { data, error } = await supabase.storage
    .from(getKycBucket())
    .createSignedUrl(cleanKey, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new HttpError(
      502,
      error?.message || "Failed to generate signed URL for KYC document."
    );
  }

  return {
    signedUrl: data.signedUrl,
    expiresIn: expiresInSeconds,
  };
};

export const downloadPrivateKycDocument = async (storageKey) => {
  const cleanKey = normalizeStorageKey(storageKey);

  if (!isSupabaseConfigured()) {
    if (isTestEnv() && testAssets.has(cleanKey)) {
      return testAssets.get(cleanKey).buffer;
    }
    throw new HttpError(
      isTestEnv() ? 404 : 500,
      isTestEnv()
        ? "Stored document file not found."
        : "Supabase Storage is not configured on the server."
    );
  }

  const supabase = getSupabase();
  const { data, error } = await supabase.storage
    .from(getKycBucket())
    .download(cleanKey);

  if (error || !data) {
    throw new HttpError(404, "Stored document file not found.");
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
};

export const deletePrivateKycDocument = async (storageKey) => {
  if (!storageKey) return;
  const cleanKey = storageKey.replace(/^\/+/, "");
  if (testAssets.has(cleanKey)) {
    testAssets.delete(cleanKey);
    return;
  }
  if (!isSupabaseConfigured()) return;

  try {
    const supabase = getSupabase();
    await supabase.storage.from(getKycBucket()).remove([cleanKey]);
  } catch {
    // Best-effort cleanup.
  }
};

export const getTestAsset = (key) => (isTestEnv() ? testAssets.get(key) ?? null : null);