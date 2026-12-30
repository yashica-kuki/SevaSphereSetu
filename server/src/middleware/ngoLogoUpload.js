import multer from "multer";

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export default multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) =>
    allowedMimeTypes.has(file.mimetype)
      ? cb(null, true)
      : cb(
          Object.assign(
            new Error("Only JPG, PNG or WebP images are allowed for logos."),
            { statusCode: 400 }
          )
        ),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
