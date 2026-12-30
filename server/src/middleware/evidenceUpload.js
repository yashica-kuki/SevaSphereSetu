import multer from "multer";

const allowedMimeTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "video/mp4",
]);

export default multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) =>
    allowedMimeTypes.has(file.mimetype)
      ? cb(null, true)
      : cb(
          Object.assign(
            new Error("Only PDF, JPG, PNG or MP4 evidence is allowed."),
            { statusCode: 400 }
          )
        ),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});
