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

    const GITHUB_TOKEN = process.env.GITHUB_TOKEN; // التوكن ديالك
    const REPO_OWNER = 'HandHapiness';
    const REPO_NAME = 'HBS';
    // بدّل هاد المسار للمسار فين كاين فيشي د البرودويات فمشروعك (مثلاً src/data/products.json)
    const FILE_PATH = 'src/data/products.json'; 

    // 1. جلب لاليست الحالية ديال البرودويات من GitHub
    const getFile = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=main`,
      {
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          Accept: 'application/vnd.github.v3+json',
        },
      }
    );

    let sha = '';
    let productsList = [];

    if (getFile.ok) {
      const fileData = await getFile.json();
      sha = fileData.sha;
      const content = Buffer.from(fileData.content, 'base64').toString('utf-8');
      productsList = JSON.parse(content || '[]');
    }

    // 2. فحص واش البرودوي كاين، إيلا كاين نديرو ليه Update، إيلا ما كاينش نزيدوه
    const existingIndex = productsList.findIndex(p => p.slug === product.slug || p.id === product.id);
    if (existingIndex > -1) {
      productsList[existingIndex] = { ...productsList[existingIndex], ...product };
    } else {
      productsList.push(product);
    }

    // 3. حفظ الفيشي المحدث فـ GitHub مباشرة
    const updatedContent = Buffer.from(JSON.stringify(productsList, null, 2)).toString('base64');
    const updateFile = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `Add/Update product: ${product.title}`,
          content: updatedContent,
          sha: sha || undefined,
          branch: 'main',
        }),
      }
    );

    if (!updateFile.ok) {
      const err = await updateFile.json();
      throw new Error(err.message || 'Failed to update products file on GitHub');
    }

    return res.status(200).json({ success: true, message: 'Product saved to GitHub products list!' });

  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}