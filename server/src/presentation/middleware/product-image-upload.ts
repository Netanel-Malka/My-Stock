import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import multer from "multer";

const uploadDirectory = path.resolve(process.cwd(), "uploads", "products");
const extensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export const productImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_request, _file, callback) => {
      void mkdir(uploadDirectory, { recursive: true }).then(
        () => callback(null, uploadDirectory),
        (error: Error) => callback(error, uploadDirectory),
      );
    },
    filename: (_request, file, callback) => {
      callback(null, `${randomUUID()}${extensions[file.mimetype] ?? ".bin"}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!extensions[file.mimetype]) {
      callback(new Error("אפשר להעלות תמונת JPG, PNG או WebP בלבד"));
      return;
    }
    callback(null, true);
  },
});
