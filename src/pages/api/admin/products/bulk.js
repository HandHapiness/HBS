// src/pages/api/admin/products/bulk.js
import formidable from "formidable";
import fs from "fs";
import os from "os";
import { authenticateRequest } from "@/lib/adminAuth";
import { parseProductsBuffer } from "@/lib/productImport";
import { getProductsLive, saveProductsLive } from "@/lib/productsStore";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  const decoded = authenticateRequest(req);
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const form = formidable({
    uploadDir: os.tmpdir(),
    maxFileSize: 50 * 1024 * 1024, // 50MB for CSV/XLSX bulk files
    keepExtensions: true,
  });

  return new Promise((resolve) => {
    form.parse(req, async (err, fields, files) => {
      if (err) {
        console.error("Bulk upload parse error:", err);
        res.status(500).json({ error: "Failed to read uploaded file: " + err.message });
        return resolve();
      }

      const fileKey = Object.keys(files)[0];
      const fileEntry = files[fileKey];
      const uploaded = Array.isArray(fileEntry) ? fileEntry[0] : fileEntry;

      if (!uploaded) {
        res.status(400).json({ error: "Please select a CSV or XLSX file to upload." });
        return resolve();
      }

      const rawMode = Array.isArray(fields.mode) ? fields.mode[0] : fields.mode;
      const mode = ["append", "upsert", "replace"].includes(rawMode) ? rawMode : "upsert";
      const rawDryRun = Array.isArray(fields.dryRun) ? fields.dryRun[0] : fields.dryRun;
      const dryRun = rawDryRun === "true" || rawDryRun === "1";

      try {
        const buffer = fs.readFileSync(uploaded.filepath);
        const filename = uploaded.originalFilename || uploaded.newFilename || "upload.csv";

        const parsed = parseProductsBuffer(buffer, filename);

        if (parsed.products.length === 0) {
          res.status(400).json({
            error: "No valid products were found in the file. Make sure it has a title/name column.",
            columns: parsed.columns,
          });
          return resolve();
        }

        if (dryRun) {
          res.status(200).json({
            success: true,
            dryRun: true,
            totalParsed: parsed.products.length,
            columns: parsed.columns,
            mappedFields: parsed.mappedFields,
            sheetName: parsed.sheetName,
            skipped: parsed.skipped,
            preview: parsed.products.slice(0, 8),
          });
          return resolve();
        }

        const { products: existing, sha } = await getProductsLive();
        const now = new Date().toISOString();
        let added = 0;
        let updated = 0;
        let finalProducts = [];

        if (mode === "replace") {
          finalProducts = parsed.products.map((p, i) => ({
            ...p,
            id: p.id || `hbs-${Date.now()}-${i}`,
            status: p.status === "draft" ? "draft" : "active",
            gmcEnabled: p.gmcEnabled === true,
            createdAt: now,
            updatedAt: now,
          }));
          added = parsed.products.length;
        } else if (mode === "append") {
          const incomingEntries = parsed.products.map((p, i) => ({
            ...p,
            id: p.id || `hbs-${Date.now()}-${i}`,
            status: p.status === "draft" ? "draft" : "active",
            gmcEnabled: p.gmcEnabled === true,
            createdAt: now,
            updatedAt: now,
          }));
          finalProducts = [...incomingEntries, ...existing];
          added = parsed.products.length;
        } else {
          // upsert by SKU (preferred) or exact lowercase title; prepend brand new products
          finalProducts = [...existing];
          const newlyAdded = [];
          const skuIndex = new Map();
          const titleIndex = new Map();
          finalProducts.forEach((p, idx) => {
            if (p.sku) skuIndex.set(String(p.sku).trim().toLowerCase(), idx);
            if (p.title) titleIndex.set(String(p.title).trim().toLowerCase(), idx);
          });

          for (const incoming of parsed.products) {
            const skuKey = incoming.sku ? incoming.sku.toLowerCase() : "";
            const titleKey = incoming.title.toLowerCase();
            const matchIdx =
              (skuKey && skuIndex.has(skuKey) ? skuIndex.get(skuKey) : undefined) ??
              (titleIndex.has(titleKey) ? titleIndex.get(titleKey) : undefined);

            if (matchIdx !== undefined) {
              const prev = finalProducts[matchIdx];
              finalProducts[matchIdx] = {
                ...prev,
                ...incoming,
                id: prev.id || incoming.id || `hbs-${Date.now()}-${matchIdx}`,
                status: incoming.status ? incoming.status : (prev.status || "active"),
                gmcEnabled: incoming.gmcEnabled !== undefined ? Boolean(incoming.gmcEnabled) : prev.gmcEnabled === true,
                image_url: incoming.image_url || prev.image_url,
                gallery:
                  incoming.gallery && incoming.gallery.length > 0
                    ? incoming.gallery
                    : prev.gallery || [],
                description: incoming.description || prev.description || "",
                price: incoming.price || prev.price || "",
                sku: incoming.sku || prev.sku || "",
                product_url: incoming.product_url || prev.product_url || "",
                variations: incoming.variations || prev.variations || undefined,
                createdAt: prev.createdAt || now,
                updatedAt: now,
                details: { ...(prev.details || {}), ...(incoming.details || {}) },
              };
              updated++;
            } else {
              newlyAdded.push({
                ...incoming,
                id: incoming.id || `hbs-${Date.now()}-${newlyAdded.length}`,
                status: incoming.status === "draft" ? "draft" : "active",
                gmcEnabled: incoming.gmcEnabled === true,
                createdAt: now,
                updatedAt: now,
              });
              added++;
            }
          }
          if (newlyAdded.length > 0) {
            finalProducts = [...newlyAdded, ...finalProducts];
          }
        }

        await saveProductsLive(
          finalProducts,
          `Bulk ${mode}: ${parsed.products.length} products [skip ci]`,
          sha
        );

        res.status(200).json({
          success: true,
          mode,
          totalParsed: parsed.products.length,
          added,
          updated,
          totalProducts: finalProducts.length,
          columns: parsed.columns,
          mappedFields: parsed.mappedFields,
          skipped: parsed.skipped,
        });
      } catch (parseErr) {
        console.error("Bulk import error:", parseErr);
        res.status(500).json({ error: "Import failed: " + parseErr.message });
      } finally {
        try {
          if (uploaded.filepath && fs.existsSync(uploaded.filepath)) {
            fs.unlinkSync(uploaded.filepath);
          }
        } catch { }
        resolve();
      }
    });
  });
}