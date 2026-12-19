// src/pages/api/products-admin.js

export default async function handler(req, res) {
  // نقبلوا فقط POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed. Only POST supported.' });
  }

  try {
    const product = req.body;

    // التأكد من وجود البيانات الأساسية
    if (!product || !product.title || !product.slug) {
      return res.status(400).json({ success: false, message: 'Missing product required fields (title, slug).' });
    }

    console.log('Received product from automation:', product.title);

    /* 
      👉 هنا كتحط طريقة التخزين لي متبع فالسيت ديالك:
      1. إيلا كنتي كتخدم بـ Database (بحال Supabase, MongoDB, PostgreSQL, Prisma):
         await db.products.upsert({ where: { slug: product.slug }, update: product, create: product });

      2. إيلا كنتي كتخزن البيانات فـ File فالسيت أو State:
         تقدر تخزنها هنا أو تدير trigger لتحديث البيانات.
    */

    return res.status(200).json({
      success: true,
      message: 'Product received and processed successfully',
      productId: product.id || product.slug,
    });
  } catch (error) {
    console.error('Error in /api/products-admin:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}