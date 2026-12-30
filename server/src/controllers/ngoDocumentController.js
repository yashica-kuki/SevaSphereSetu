
import { allowedDocumentTypesFor } from "../utils/kyc.js";
import path from "path";
import { prisma } from "../config/prisma.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  downloadPrivateKycDocument,
  uploadPrivateKycDocument,
} from "../services/storageService.js";

const mimeToExt = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

const getNGO = async (userId) => {
  return prisma.nGOProfile.findUnique({
    where: { userId },
  });
};

const serializeDocument = (document) => ({
  id: document.id,
  type: document.type,
  fileName: document.fileName,
  reviewStatus: document.reviewStatus,
  reviewReason: document.reviewReason,
  fileSize: document.fileSize,
  mimeType: document.mimeType,
  createdAt: document.createdAt,
  reviewedAt: document.reviewedAt,
});

export const getNGODocuments = asyncHandler(async (req, res) => {
  const ngo = await getNGO(req.user.id);

  if (!ngo) {
    res.status(404);
    throw new Error("NGO profile not found.");
  }

  const documents = await prisma.nGODocument.findMany({
    where: { ngoId: ngo.id },
    orderBy: { createdAt: "desc" },
  });

  res.json({
    success: true,
    data: documents.map(serializeDocument),
  });
});

export const uploadNGODocumentFile = asyncHandler(async (req, res) => {
  const ngo = await getNGO(req.user.id);

  if (!ngo) {
    res.status(404);
    throw new Error("NGO profile not found.");
  }

  if (!req.file) {
    res.status(400);
    throw new Error("Please select a document to upload.");
  }

  const { type } = req.body;

  const allowedTypes = allowedDocumentTypesFor(ngo.countryCode);

  if (!allowedTypes.includes(type)) {
    res.status(400);
    throw new Error("Invalid document type.");
  }

  const extension =
    mimeToExt[req.file.mimetype] ||
    path.extname(req.file.originalname).toLowerCase();

  const storageKey = await uploadPrivateKycDocument(req.file.buffer, {
    ngoId: ngo.id,
    extension,
    mimeType: req.file.mimetype,
  });

  const document = await prisma.nGODocument.create({
    data: {
      ngoId: ngo.id,
      type,
      fileName: path.basename(req.file.originalname),
      fileUrl: storageKey,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      reviewStatus: "PENDING",
      verified: false,
    },
  });

  res.status(201).json({
    success: true,
    message: "Document uploaded successfully.",
    data: serializeDocument(document),
  });
});

export const downloadNGODocument = asyncHandler(async (req, res) => {
  const ngo = await getNGO(req.user.id);

  if (!ngo) {
    res.status(404);
    throw new Error("NGO profile not found.");
  }

  const document = await prisma.nGODocument.findFirst({
    where: {
      id: req.params.documentId,
      ngoId: ngo.id,
    },
  });

  if (!document) {
    res.status(404);
    throw new Error("Document not found.");
  }

  const buffer = await downloadPrivateKycDocument(document.fileUrl);
  const safeName = (document.fileName || "ngo-document").replace(
    /[^\w.\- ]/g,
    "_"
  );

  res.setHeader(
    "Content-Type",
    document.mimeType || "application/octet-stream"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${safeName}"`
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.send(buffer);
});
