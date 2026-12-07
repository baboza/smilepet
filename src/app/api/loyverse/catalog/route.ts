import { NextResponse } from "next/server";

export async function GET() {
  const token = process.env.LOYVERSE_ACCESS_TOKEN;
  if (!token) {
    return NextResponse.json({ error: "Missing Loyverse token" }, { status: 401 });
  }

  const headers = { Authorization: `Bearer ${token}` };

  try {
    const [itemsRes, categoriesRes, storesRes, paymentsRes] = await Promise.all([
      fetch("https://api.loyverse.com/v1.0/items?limit=250", { headers, next: { revalidate: 120 } }),
      fetch("https://api.loyverse.com/v1.0/categories?limit=250", { headers, next: { revalidate: 300 } }),
      fetch("https://api.loyverse.com/v1.0/stores", { headers, next: { revalidate: 300 } }),
      fetch("https://api.loyverse.com/v1.0/payment_types", { headers, next: { revalidate: 300 } }),
    ]);

    if (!itemsRes.ok) {
      throw new Error(`Loyverse items API responded with ${itemsRes.status}`);
    }

    const [itemsData, categoriesData, storesData, paymentsData] = await Promise.all([
      itemsRes.json(),
      categoriesRes.ok ? categoriesRes.json() : { categories: [] },
      storesRes.ok ? storesRes.json() : { stores: [] },
      paymentsRes.ok ? paymentsRes.json() : { payment_types: [] },
    ]);

    const categoryMap = new Map<string, string>();
    for (const cat of categoriesData.categories || []) {
      categoryMap.set(cat.id, cat.name);
    }

    // Flatten items with their default/first variant so POS can add directly to cart
    const items = (itemsData.items || [])
      .filter((it: any) => !it.deleted_at)
      .flatMap((it: any) => {
        const variants = it.variants || [];
        if (variants.length === 0) return [];
        const categoryName = it.category_id ? categoryMap.get(it.category_id) || "อื่นๆ" : "อื่นๆ";

        return variants
          .filter((v: any) => !v.deleted_at)
          .map((v: any) => {
            const storePrice = v.stores?.[0]?.price;
            const price =
              typeof storePrice === "number"
                ? storePrice
                : typeof v.default_price === "number"
                  ? v.default_price
                  : 0;
            const variantLabel = [v.option1_value, v.option2_value, v.option3_value]
              .filter(Boolean)
              .join(" / ");

            return {
              item_id: it.id,
              variant_id: v.variant_id,
              name: variantLabel ? `${it.item_name} (${variantLabel})` : it.item_name,
              sku: v.sku || "",
              category: categoryName,
              price,
              color: it.color || "GREY",
            };
          });
      });

    const categories = (categoriesData.categories || [])
      .filter((c: any) => !c.deleted_at)
      .map((c: any) => ({ id: c.id, name: c.name }));

    const stores = (storesData.stores || []).filter((s: any) => !s.deleted_at);
    const paymentTypes = (paymentsData.payment_types || []).filter((p: any) => !p.deleted_at);

    return NextResponse.json({
      items,
      categories,
      stores,
      paymentTypes,
    });
  } catch (error: any) {
    console.error("Error fetching Loyverse catalog:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
