// src/pages/api/products-admin.js

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const product = req.body;
    if (!product || !product.title) {
      return res.status(400).json({ message: 'Missing product data' });
    }

    const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
    const REPO_OWNER = 'HandHapiness';
    const REPO_NAME = 'HBS';
    const FILE_PATH = 'src/components/grid/products.json';

    // 1. جلب لاليست ديال المنتجات من GitHub
    let sha = null;
    let productsList = [];

    const getRes = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=main`,
      {
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          Accept: 'application/vnd.github.v3+json',
        },
      }
    );

    if (getRes.ok) {
      const data = await getRes.json();
      sha = data.sha;
      const content = Buffer.from(data.content, 'base64').toString('utf-8');
      try {
        productsList = JSON.parse(content);
      } catch (e) {
        productsList = [];
      }
    }

    // 2. تنسيق البرودوي لي جاي من n8n ليناسب الـ 3D Grid
    const newProduct = {
      id: product.slug || `prod-${Date.now()}`,
      title: product.title,
      name: product.title,
      price: product.price,
      description: product.description || '',
      category: product.category || "Bag Strap - Women's",
      image: product.image || (product.images && product.images[0]) || '',
      images: product.images || [],
      variants: product.variants || [],
      createdAt: new Date().toISOString()
    };

    // إضافة أو تحديث البرودوي
    const index = productsList.findIndex(p => p.id === newProduct.id);
    if (index > -1) {
      productsList[index] = newProduct;
    } else {
      productsList.push(newProduct);
    }

    // 3. كتابة الملف فـ GitHub
    const updateRes = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `Add product: ${newProduct.title} to 3D grid [deploy]`,
          content: Buffer.from(JSON.stringify(productsList, null, 2)).toString('base64'),
          sha: sha || undefined,
          branch: 'main',
        }),
      }
    );

    if (!updateRes.ok) {
      const err = await updateRes.json();
      throw new Error(err.message || 'GitHub commit failed');
    }

    return res.status(200).json({
      success: true,
      message: 'Product successfully added to 3D Grid data!',
      product: newProduct
    });

  } catch (error) {
    console.error('products-admin error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}