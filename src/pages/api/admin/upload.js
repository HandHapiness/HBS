// src/pages/api/admin/upload.js
import formidable from "formidable";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import os from "os";
import path from "path";
import { authenticateRequest } from "@/lib/adminAuth";

const execFileAsync = promisify(execFile);

export const config = {
  api: {
    bodyParser: false,
  },
};

const BG_ALLOWED_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".eps"]);
const BAG_ALLOWED_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]);

const EXT_TO_MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".eps": "application/postscript",
};

const SAFE_BASENAME_RE = /^[a-zA-Z0-9._-]+$/;

function sanitizeFileName(rawName, fallback = "upload.png") {
  const base = path.basename(String(rawName || fallback));
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.{2,}/g, ".");
  return cleaned.slice(0, 120) || fallback;
}

function isInsideDir(targetPath, baseDir) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedBase + path.sep);
}

function isValidPng(buf) {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function isValidJpeg(buf) {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isValidWebp(buf) {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

function isValidSvg(buf) {
  const head = buf.subarray(0, Math.min(buf.length, 65536)).toString("utf8");
  const full = buf.length <= 2 * 1024 * 1024 ? buf.toString("utf8") : head;
  if (!/<svg[\s>]/i.test(head)) return { ok: false, reason: "File is not a valid SVG" };
  // Block active scripts, event handlers, foreignObject, and javascript: URIs
  if (
    /<script[\s>]/i.test(full) ||
    /<foreignObject[\s>]/i.test(full) ||
    /\bon[a-z]+\s*=/i.test(full) ||
    /javascript\s*:/i.test(full)
  ) {
    return { ok: false, reason: "SVG contains disallowed executable content" };
  }
  return { ok: true };
}

function isValidEps(buf) {
  if (buf.length < 16) return false;
  // Standard ASCII PostScript EPS header
  const asciiHead = buf.subarray(0, Math.min(buf.length, 64)).toString("latin1");
  if (asciiHead.startsWith("%!PS-Adobe") || asciiHead.startsWith("%!")) {
    return true;
  }
  // DOS EPS Binary File Header (0xC5 0xD0 0xD3 0xC6)
  if (buf[0] === 0xc5 && buf[1] === 0xd0 && buf[2] === 0xd3 && buf[3] === 0xc6) {
    return true;
  }
  return false;
}

function validateFileBuffer(ext, buf) {
  if (!buf || buf.length === 0) {
    return { ok: false, reason: "Empty file" };
  }
  if (ext === ".png") {
    return isValidPng(buf) ? { ok: true } : { ok: false, reason: "Invalid PNG file signature" };
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    return isValidJpeg(buf) ? { ok: true } : { ok: false, reason: "Invalid JPG/JPEG file signature" };
  }
  if (ext === ".webp") {
    return isValidWebp(buf) ? { ok: true } : { ok: false, reason: "Invalid WebP file signature" };
  }
  if (ext === ".svg") {
    return isValidSvg(buf);
  }
  if (ext === ".eps") {
    return isValidEps(buf) ? { ok: true } : { ok: false, reason: "Invalid EPS/PostScript file signature" };
  }
  return { ok: false, reason: `Unsupported file type: ${ext}` };
}

async function convertEpsToPng(inputPath, outputPath) {
  const tmpRoot = os.tmpdir();
  if (!isInsideDir(inputPath, tmpRoot) || !isInsideDir(outputPath, tmpRoot)) {
    throw new Error("Invalid temporary conversion path");
  }

  // Primary converter: Ghostscript with -dSAFER (no PostScript filesystem/shell access)
  const gsArgs = [
    "-dSAFER",
    "-dBATCH",
    "-dNOPAUSE",
    "-dEPSCrop",
    "-dNOPLATFONTS",
    "-sDEVICE=pngalpha",
    "-dTextAlphaBits=4",
    "-dGraphicsAlphaBits=4",
    "-r150",
    `-sOutputFile=${outputPath}`,
    inputPath,
  ];

  try {
    await execFileAsync("gs", gsArgs, {
      timeout: 20000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
      return true;
    }
  } catch (err) {
    // Fallback to opaque png16m device in case a specific EPS fails pngalpha
    try {
      const fallbackArgs = gsArgs.map((arg) =>
        arg === "-sDEVICE=pngalpha" ? "-sDEVICE=png16m" : arg
      );
      await execFileAsync("gs", fallbackArgs, {
        timeout: 20000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      });
      if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
        return true;
      }
    } catch {
      // Fall through to report unavailable/failed conversion
      console.warn("EPS Ghostscript conversion failed:", err?.message || err);
    }
  }

  return false;
}

async function persistFile(targetFolder, fileName, fileBuffer, labelKind) {
  if (!SAFE_BASENAME_RE.test(fileName)) {
    throw new Error("Invalid output filename");
  }

  // Local development: save directly to public/<targetFolder>/
  if (!process.env.VERCEL) {
    const localDir = path.resolve(process.cwd(), "public", targetFolder);
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    const destPath = path.resolve(localDir, fileName);
    if (!isInsideDir(destPath, localDir)) {
      throw new Error("Invalid upload destination");
    }
    fs.writeFileSync(destPath, fileBuffer);
    return `/${targetFolder}/${fileName}`;
  }

  // Production (Vercel): commit file to GitHub public/<targetFolder>/ & serve via /api/media/
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("GITHUB_TOKEN is not configured");
  }

  const repoOwner = process.env.GITHUB_REPO_OWNER || "HandHapiness";
  const repoName = process.env.GITHUB_REPO_NAME || "HBS";
  const githubPath = `public/${targetFolder}/${fileName}`;

  const putRes = await fetch(
    `https://api.github.com/repos/${repoOwner}/${repoName}/contents/${githubPath}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: `Upload ${labelKind} ${fileName} [skip ci]`,
        content: fileBuffer.toString("base64"),
        branch: "main",
      }),
    }
  );

  if (!putRes.ok) {
    const errData = await putRes.json().catch(() => ({}));
    throw new Error(errData.message || "GitHub file upload failed");
  }

  return `/api/media/${targetFolder}/${fileName}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const decoded = authenticateRequest(req);
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const rawFolder = Array.isArray(req.query.folder) ? req.query.folder[0] : req.query.folder;
  const targetFolder =
    rawFolder === "backgrounds"
      ? "backgrounds"
      : rawFolder === "branding"
        ? "branding"
        : "bags";
  const allowedExts = targetFolder === "backgrounds" ? BG_ALLOWED_EXTS : BAG_ALLOWED_EXTS;

  // ALWAYS use os.tmpdir() (/tmp) because public/ is read-only on Vercel
  const form = formidable({
    uploadDir: os.tmpdir(),
    keepExtensions: true,
    multiples: true,
    maxFiles: 20,
    maxFileSize: 15 * 1024 * 1024, // 15MB per file
    maxTotalFileSize: 60 * 1024 * 1024, // 60MB batch
    filename: (name, ext, part) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const cleanName = sanitizeFileName(part.originalFilename || "upload.png");
      return `custom_${uniqueSuffix}_${cleanName}`;
    },
  });

  const tempPathsToClean = [];

  try {
    const { files } = await new Promise((resolve, reject) => {
      form.parse(req, (err, fields, parsedFiles) => {
        if (err) reject(err);
        else resolve({ fields, files: parsedFiles });
      });
    });

    const collected = [];
    for (const key of Object.keys(files || {})) {
      const val = files[key];
      if (Array.isArray(val)) {
        collected.push(...val);
      } else if (val) {
        collected.push(val);
      }
    }

    if (collected.length === 0) {
      return res.status(400).json({ error: "No file was uploaded" });
    }

    const uploadedItems = [];
    const errors = [];
    const labelKind = targetFolder === "backgrounds" ? "background asset" : "product image";

    for (const uploadedFile of collected) {
      const tempFilePath = uploadedFile.filepath;
      if (tempFilePath) tempPathsToClean.push(tempFilePath);

      const originalName = String(uploadedFile.originalFilename || path.basename(tempFilePath || "upload"));
      const ext = path.extname(originalName).toLowerCase();

      if (!allowedExts.has(ext)) {
        const list = Array.from(allowedExts)
          .map((e) => e.replace(".", "").toUpperCase())
          .join(", ");
        errors.push({ name: originalName, error: `Unsupported format (${ext || "none"}). Allowed: ${list}` });
        continue;
      }

      if (!tempFilePath || !isInsideDir(tempFilePath, os.tmpdir())) {
        errors.push({ name: originalName, error: "Invalid temporary upload path" });
        continue;
      }

      const fileBuffer = fs.readFileSync(tempFilePath);
      const validation = validateFileBuffer(ext, fileBuffer);
      if (!validation.ok) {
        errors.push({ name: originalName, error: validation.reason });
        continue;
      }

      const safeFileName = sanitizeFileName(path.basename(tempFilePath));
      const baseWithoutExt = safeFileName.slice(0, safeFileName.length - path.extname(safeFileName).length);
      const finalFileName = `${baseWithoutExt}${ext}`;

      try {
        if (ext === ".eps" && targetFolder === "backgrounds") {
          const previewFileName = `${baseWithoutExt}_preview.png`;
          const previewTempPath = path.join(os.tmpdir(), previewFileName);
          tempPathsToClean.push(previewTempPath);

          const converted = await convertEpsToPng(tempFilePath, previewTempPath);
          const sourceUrl = await persistFile(targetFolder, finalFileName, fileBuffer, labelKind);

          if (converted) {
            const pngBuffer = fs.readFileSync(previewTempPath);
            const previewUrl = await persistFile(targetFolder, previewFileName, pngBuffer, labelKind);
            uploadedItems.push({
              id: `bg_${Date.now()}_${Math.round(Math.random() * 1e6)}`,
              url: previewUrl,
              sourceUrl,
              name: originalName.slice(0, 120),
              ext: "eps",
              mime: "image/png",
              converted: true,
              isMotion: true,
            });
          } else {
            uploadedItems.push({
              id: `bg_${Date.now()}_${Math.round(Math.random() * 1e6)}`,
              url: sourceUrl,
              sourceUrl,
              name: originalName.slice(0, 120),
              ext: "eps",
              mime: EXT_TO_MIME[ext],
              converted: false,
              isMotion: true,
              warning: "EPS saved, but automatic preview conversion is unavailable on this server. Upload a PNG/JPG preview to render it.",
            });
          }
        } else {
          const url = await persistFile(targetFolder, finalFileName, fileBuffer, labelKind);
          uploadedItems.push({
            id: `bg_${Date.now()}_${Math.round(Math.random() * 1e6)}`,
            url,
            sourceUrl: url,
            name: originalName.slice(0, 120),
            ext: ext.replace(".", ""),
            mime: EXT_TO_MIME[ext] || "application/octet-stream",
            converted: false,
            isMotion: false,
          });
        }
      } catch (persistErr) {
        errors.push({ name: originalName, error: persistErr.message || "Failed to save file" });
      }
    }

    if (uploadedItems.length === 0) {
      return res.status(400).json({
        error: errors[0]?.error || "No valid files were uploaded",
        errors,
      });
    }

    return res.status(200).json({
      success: true,
      url: uploadedItems[0].url,
      files: uploadedItems,
      errors,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return res.status(500).json({ error: "Upload failed: " + err.message });
  } finally {
    for (const p of tempPathsToClean) {
      if (p && fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch {}
      }
    }
  }
}