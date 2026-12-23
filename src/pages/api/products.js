import fs from "fs";
import path from "path";
import { sortProductsNewestFirst } from "@/lib/productVariations";

const PRODUCTS_FILE = path.resolve(process.cwd(), "backend/bags.json");

export default function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  try {
    if (!fs.existsSync(PRODUCTS_FILE)) {
      return res.status(200).json([]);
    }
    const raw = fs.readFileSync(PRODUCTS_FILE, "utf8");
    const products = JSON.parse(raw);
    const sorted = sortProductsNewestFirst(Array.isArray(products) ? products : []);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(sorted);
  } catch (err) {
    console.error("Failed to read products:", err);
    return res.status(500).json({ error: "Failed to load products" });
  }
}
