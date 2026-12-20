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
        const FILE_PATH = 'backend/bags.json'; // الفيشي الحقيقي ديال السيت

        // 1. جلب لاليست الحالية من backend/bags.json فـ GitHub
        const getRes = await fetch(
            `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=main`,
            {
                headers: {
                    Authorization: `Bearer ${GITHUB_TOKEN}`,
                    Accept: 'application/vnd.github.v3+json',
                },
            }
        );

        let sha = null;
        let productsList = [];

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

        // 2. تحديد الـ Brand أوتوماتيكياً باش الفلتر ديال Shoesgrid يبينو فـ بلاصتو
        let assignedBrand = "Moroccan Bags";
        const categoryLower = String(product.category || '').toLowerCase();
        const titleLower = String(product.title || '').toLowerCase();

        if (categoryLower.includes('slipper') || categoryLower.includes('shoe') || titleLower.includes('slipper')) {
            assignedBrand = "Moroccan Footwear";
        } else if (categoryLower.includes('decor') || categoryLower.includes('home') || titleLower.includes('decor')) {
            assignedBrand = "Moroccan Home";
        } else {
            assignedBrand = "Moroccan Bags"; // بالنسبة لـ Bag Strap واي صاك
        }

        // 3. تنسيق البرودوي بنفس الفورما لي كتقراها Shoesgrid.jsx بالتمام
        // استخراج الرابط وتنظيفه باش يكون مسار نسبي ويتفادى CORS نهائياً
        let rawImageUrl = product.image || (Array.isArray(product.images) ? product.images[0] : '');
        let mainImageUrl = rawImageUrl;

        // إيلا كان الرابط بادي بـ https:// كنحيدو الدومين ونخليو غير /images/uploads/...
        if (rawImageUrl.includes('/images/uploads/')) {
            mainImageUrl = '/images/uploads/' + rawImageUrl.split('/images/uploads/')[1];
        }

        const galleryImages = (Array.isArray(product.images) ? product.images : [mainImageUrl]).map((img) => {
            return img.includes('/images/uploads/') ? '/images/uploads/' + img.split('/images/uploads/')[1] : img;
        });
        const newShoeItem = {
            id: product.slug || `hbs-${Date.now()}`,
            sku: product.variants?.[0]?.sku || `HBS-${Date.now()}`,
            title: product.title,
            name: product.title,
            price: Number(product.price || 0),
            brand: assignedBrand, // Moroccan Bags | Moroccan Footwear | Moroccan Home
            category: product.category || "Bag Strap - Women's",
            image_url: mainImageUrl, // السيت كيقرا هادي فـ preload و R3F
            gallery: galleryImages,
            description: product.description || '',
            variants: product.variants || [],
            status: "active",
            updatedAt: new Date().toISOString()
        };

        // 4. إضافة البرودوي فـ أول القائمة (باش يخرج هو اللول فالسيت)
        const existingIndex = productsList.findIndex(
            (p) => (p.sku && p.sku === newShoeItem.sku) || (p.title && p.title === newShoeItem.title)
        );

        if (existingIndex > -1) {
            productsList[existingIndex] = { ...productsList[existingIndex], ...newShoeItem };
        } else {
            productsList.unshift(newShoeItem); // unshift باش يجي فـ أول الشبكة
        }

        // 5. عمل Commit وحفظ التعديل فـ backend/bags.json فـ GitHub
        const updateRes = await fetch(
            `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}`,
            {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${GITHUB_TOKEN}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: `Add ${newShoeItem.title} to bags.json [skip ci]`,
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
            message: `Product added to ${assignedBrand} successfully!`,
            item: newShoeItem,
        });

    } catch (error) {
        console.error('products-admin error:', error);
        return res.status(500).json({ success: false, error: error.message });
    }
}