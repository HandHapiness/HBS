// src/pages/api/admin/upload.js
import formidable from "formidable";
import fs from "fs";
import os from "os";
import path from "path";
import { authenticateRequest } from "@/lib/adminAuth";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const decoded = authenticateRequest(req);
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // ALWAYS use os.tmpdir() (/tmp) because public/ is read-only on Vercel
  const form = formidable({
    uploadDir: os.tmpdir(),
    keepExtensions: true,
    maxFileSize: 10 * 1024 * 1024, // 10MB
    filename: (name, ext, part) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const originalName = part.originalFilename || "upload.jpg";
      const cleanName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
      return `custom_${uniqueSuffix}_${cleanName}`;
    },
  });

  let tempFilePath = null;

  try {
    const { files } = await new Promise((resolve, reject) => {
      form.parse(req, (err, fields, parsedFiles) => {
        if (err) reject(err);
        else resolve({ fields, files: parsedFiles });
      });
    });

    const fileKey = Object.keys(files)[0];
    const file = files[fileKey];
    if (!file) {
      return res.status(400).json({ error: "No file was uploaded" });
    }

    const uploadedFile = Array.isArray(file) ? file[0] : file;
    tempFilePath = uploadedFile.filepath;
    const fileName = path.basename(tempFilePath);
    const fileBuffer = fs.readFileSync(tempFilePath);

    const rawFolder = Array.isArray(req.query.folder) ? req.query.folder[0] : req.query.folder;
    const targetFolder = rawFolder === "backgrounds" ? "backgrounds" : "bags";

    // Local development: save directly to public/<targetFolder>/
    if (!process.env.VERCEL) {
      const localDir = path.join(process.cwd(), "public", targetFolder);
      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }
      fs.writeFileSync(path.join(localDir, fileName), fileBuffer);
      return res.status(200).json({
        success: true,
        url: `/${targetFolder}/${fileName}`,
      });
    }

    // Production (Vercel): commit image to GitHub public/<targetFolder>/ & serve via /api/media/<targetFolder>/
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
      return res.status(500).json({ error: "GITHUB_TOKEN is not configured" });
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
          message: `Upload ${targetFolder === "backgrounds" ? "background" : "product"} image ${fileName} [skip ci]`,
          content: fileBuffer.toString("base64"),
          branch: "main",
        }),
      }
    );

    if (!putRes.ok) {
      const errData = await putRes.json().catch(() => ({}));
      throw new Error(errData.message || "GitHub image upload failed");
    }

    return res.status(200).json({
      success: true,
      url: `/api/media/${targetFolder}/${fileName}`,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return res.status(500).json({ error: "Upload failed: " + err.message });
  } finally {
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath);
      } catch {}
    }
  }
}