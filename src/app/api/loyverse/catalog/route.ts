import { NextResponse } from "next/server";

async function fetchAllLoyversePages<T>(
  endpoint: string,
  listKey: string,
  token: string,
  maxPages = 20
): Promise<T[]> {
  const results: T[] = [];
  let cursor: string | null = null;

  for (let page = 0; page < maxPages; page++) {
    const url = new URL(`https://api.loyverse.com/v1.0/${endpoint}`);
    url.searchParams.set("limit", "250");
    if (cursor) url.searchParams.set("cursor", cursor);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 120 },
    });

    if (!res.ok) {
      throw new Error(`Loyverse ${endpoint} API responded with ${res.status}`);
    }

    const data = await res.json();
    if (Array.isArray(data[listKey])) {
      results.push(...data[listKey]);
    }

    if (data.cursor) {
      cursor = data.cursor;
    } else {
      break;
    }
  }

  return results;
}

export async function GET() {
  const token = process.env.LOYVERSE_ACCESS_TOKEN;
  if (!token) {
    return NextResponse.json({ error: "Missing Loyverse token" }, { status: 401 });
  }

  const headers = { Authorization: `Bearer ${token}` };

  try {
    const [rawItems, rawCategories, storesRes, paymentsRes] = await Promise.all([
      fetchAllLoyversePages<any>("items", "items", token, 20),
      fetchAllLoyversePages<any>("categories", "categories", token, 10).catch(() => []),
      fetch("https://api.loyverse.com/v1.0/stores", { headers, next: { revalidate: 300 } }),
      fetch("https://api.loyverse.com/v1.0/payment_types", { headers, next: { revalidate: 300 } }),
    ]);

    const [storesData, paymentsData] = await Promise.all([
      storesRes.ok ? storesRes.json() : { stores: [] },
      paymentsRes.ok ? paymentsRes.json() : { payment_types: [] },
    ]);

    const categoryMap = new Map<string, string>();
    for (const cat of rawCategories) {
      categoryMap.set(cat.id, cat.name);
    }

    // Flatten all items and their variants so POS can add directly to cart
    const items = rawItems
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

    const categories = rawCategories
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
