// src/lib/productsStore.js
import fs from "fs";
import path from "path";

const PRODUCTS_FILE = path.resolve(process.cwd(), "backend/bags.json");
const REPO_OWNER = process.env.GITHUB_REPO_OWNER || "HandHapiness";
const REPO_NAME = process.env.GITHUB_REPO_NAME || "HBS";
const FILE_PATH = "backend/bags.json";
const BRANCH = "main";

const useGitHubStorage = () => Boolean(process.env.VERCEL && process.env.GITHUB_TOKEN);

export async function getProductsLive() {
  if (!useGitHubStorage()) {
    if (!fs.existsSync(PRODUCTS_FILE)) return { products: [], sha: null };
    const raw = fs.readFileSync(PRODUCTS_FILE, "utf8");
    return { products: JSON.parse(raw), sha: null };
  }

  const token = process.env.GITHUB_TOKEN;
  const res = await fetch(
    `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=${BRANCH}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github.v3+json",
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    // Fallback to local snapshot if GitHub request fails
    if (fs.existsSync(PRODUCTS_FILE)) {
      return { products: JSON.parse(fs.readFileSync(PRODUCTS_FILE, "utf8")), sha: null };
    }
    throw new Error(`Failed to fetch products from GitHub (${res.status})`);
  }

  const data = await res.json();
  let contentStr = "";

  if (data.content) {
    contentStr = Buffer.from(data.content, "base64").toString("utf8");
  } else if (data.sha) {
    // Support files > 1MB via Git Blob API
    const blobRes = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/git/blobs/${data.sha}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.v3+json",
        },
        cache: "no-store",
      }
    );
    if (!blobRes.ok) throw new Error("Failed to fetch blob from GitHub");
    const blobData = await blobRes.json();
    contentStr = Buffer.from(blobData.content, "base64").toString("utf8");
  }

  return {
    products: JSON.parse(contentStr || "[]"),
    sha: data.sha || null,
  };
}

export async function saveProductsLive(
  products,
  commitMessage = "Update products catalog [skip ci]",
  knownSha = null
) {
  const jsonString = JSON.stringify(products, null, 2);

  if (!useGitHubStorage()) {
    fs.writeFileSync(PRODUCTS_FILE, jsonString, "utf8");
    return;
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is missing");

  let sha = knownSha;
  if (!sha) {
    const getRes = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=${BRANCH}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.v3+json",
        },
        cache: "no-store",
      }
    );
    if (getRes.ok) {
      const data = await getRes.json();
      sha = data.sha;
    }
  }

  const putRes = await fetch(
    `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: commitMessage,
        content: Buffer.from(jsonString).toString("base64"),
        sha: sha || undefined,
        branch: BRANCH,
      }),
    }
  );

  if (!putRes.ok) {
    const putErr = await putRes.json().catch(() => ({}));
    throw new Error(putErr.message || "GitHub commit failed");
  }
}