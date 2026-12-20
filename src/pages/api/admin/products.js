import fs from "fs";
import path from "path";
import { authenticateRequest } from "@/lib/adminAuth";

const PRODUCTS_FILE = path.resolve(process.cwd(), "backend/bags.json");

function getProducts() {
  if (!fs.existsSync(PRODUCTS_FILE)) return [];
  return JSON.parse(fs.readFileSync(PRODUCTS_FILE, "utf8"));
}

async function saveProducts(products, commitMessage = "Update products catalog [skip ci]") {
  try {
    fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2), "utf8");
    return;
  } catch (err) {
    // Fallback to GitHub API when running on a read-only filesystem (e.g. Vercel)
    const token = process.env.GITHUB_TOKEN;
    if (!token) throw err;

    const repoOwner = process.env.GITHUB_REPO_OWNER || "HandHapiness";
    const repoName = process.env.GITHUB_REPO_NAME || "HBS";
    const filePath = "backend/bags.json";

    const getRes = await fetch(
      `https://api.github.com/repos/${repoOwner}/${repoName}/contents/${filePath}?ref=main`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.v3+json",
        },
      }
    );
    let sha;
    if (getRes.ok) {
      const data = await getRes.json();
      sha = data.sha;
    }

    const putRes = await fetch(
      `https://api.github.com/repos/${repoOwner}/${repoName}/contents/${filePath}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: commitMessage,
          content: Buffer.from(JSON.stringify(products, null, 2)).toString("base64"),
          sha,
          branch: "main",
        }),
      }
    );
    if (!putRes.ok) {
      const putErr = await putRes.json().catch(() => ({}));
      throw new Error(putErr.message || err.message);
    }
  }
}

function normalizePrice(value) {
  const str = String(value ?? "").trim();
  if (!str) return "";
  return str.startsWith("$") || str.startsWith("€") || str.startsWith("£")
    ? str
    : `$${str}`;
}

export default async function handler(req, res) {
  const decoded = authenticateRequest(req);
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { method } = req;
  const products = getProducts();

  switch (method) {
    case "GET":
      return res.status(200).json(products);

    case "POST":
      try {
        const product = req.body?.product || req.body || {};
        if (!product.title || !product.price || !product.image_url) {
          return res.status(400).json({ error: "Title, price, and image_url are required" });
        }

        const now = new Date().toISOString();
        // Clean values
        const newProduct = {
          title: String(product.title).trim(),
          sku: product.sku ? String(product.sku).trim() : "",
          price: normalizePrice(product.price),
          image_url: String(product.image_url).trim(),
          product_url: product.product_url ? String(product.product_url).trim() : "",
          brand: product.brand || "Moroccan Footwear",
          primary_color: product.primary_color || "other",
          primary_color_hex: product.primary_color_hex || "#888888",
          description: product.description ? String(product.description).trim() : "",
          gallery: Array.isArray(product.gallery)
            ? product.gallery.map((u) => String(u).trim()).filter(Boolean)
            : [],
          createdAt: now,
          updatedAt: now,
          ...(product.details && typeof product.details === "object"
            ? { details: product.details }
            : {}),
        };

        // Add to products array
        products.push(newProduct);
        await saveProducts(products, `Add ${newProduct.title} [skip ci]`);

        return res.status(201).json({ success: true, product: newProduct });
      } catch (err) {
        console.error("Error creating product:", err);
        return res.status(500).json({ error: "Failed to create product" });
      }

    case "PUT":
      try {
        const { index, product } = req.body;
        if (index === undefined || index < 0 || index >= products.length) {
          return res.status(400).json({ error: "Invalid product index" });
        }
        if (!product.title || !product.price || !product.image_url) {
          return res.status(400).json({ error: "Title, price, and image_url are required" });
        }

        const now = new Date().toISOString();
        const updatedProduct = {
          ...products[index],
          title: String(product.title).trim(),
          sku: product.sku !== undefined ? String(product.sku).trim() : (products[index].sku || ""),
          price: normalizePrice(product.price),
          image_url: String(product.image_url).trim(),
          product_url: product.product_url !== undefined ? String(product.product_url).trim() : (products[index].product_url || ""),
          brand: product.brand || products[index].brand,
          primary_color: product.primary_color || products[index].primary_color,
          primary_color_hex: product.primary_color_hex || products[index].primary_color_hex,
          description: product.description !== undefined ? String(product.description).trim() : (products[index].description || ""),
          gallery: Array.isArray(product.gallery)
            ? product.gallery.map((u) => String(u).trim()).filter(Boolean)
            : [],
          createdAt: products[index].createdAt || now,
          updatedAt: now,
          ...(product.details && typeof product.details === "object"
            ? { details: product.details }
            : {}),
        };

        products[index] = updatedProduct;
        await saveProducts(products, `Update ${updatedProduct.title} [skip ci]`);

        return res.status(200).json({ success: true, product: updatedProduct });
      } catch (err) {
        console.error("Error updating product:", err);
        return res.status(500).json({ error: "Failed to update product" });
      }

    case "DELETE":
      try {
        const { index, sku, title } = req.query;
        let idx = parseInt(index, 10);

        if (isNaN(idx) || idx < 0 || idx >= products.length) {
          idx = -1;
          if (sku) {
            idx = products.findIndex((p) => p.sku && String(p.sku) === String(sku));
          }
          if (idx === -1 && title) {
            idx = products.findIndex((p) => p.title && String(p.title) === String(title));
          }
        }

        if (idx < 0 || idx >= products.length) {
          return res.status(400).json({ error: "Product not found or invalid index" });
        }

        const deleted = products.splice(idx, 1);
        await saveProducts(products, `Delete ${deleted[0]?.title || "product"} [skip ci]`);

        return res.status(200).json({ success: true, deleted: deleted[0] });
      } catch (err) {
        console.error("Error deleting product:", err);
        return res.status(500).json({ error: "Failed to delete product: " + err.message });
      }

    default:
      res.setHeader("Allow", ["GET", "POST", "PUT", "DELETE"]);
      return res.status(405).json({ error: `Method ${method} Not Allowed` });
  }
}
