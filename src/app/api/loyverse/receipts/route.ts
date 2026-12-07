import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const token = process.env.LOYVERSE_ACCESS_TOKEN;
  if (!token) {
    return NextResponse.json({ error: "Missing Loyverse token" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const minParam = searchParams.get('min');
    const maxParam = searchParams.get('max');

    let created_at_min = "";
    let created_at_max = "";

    if (minParam && maxParam) {
      created_at_min = minParam;
      const nowMs = Date.now();
      const parsedMax = new Date(maxParam).getTime();
      created_at_max =
        !isNaN(parsedMax) && parsedMax > nowMs
          ? new Date(nowMs).toISOString().split(".")[0] + "Z"
          : maxParam;
    } else if (minParam) {
      created_at_min = minParam;
      created_at_max = new Date().toISOString().split(".")[0] + "Z";
    } else {
      const now = new Date();
      const startOfDayTH = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));
      startOfDayTH.setHours(0, 0, 0, 0);

      const endOfDayTH = new Date(startOfDayTH);
      endOfDayTH.setHours(23, 59, 59, 999);

      created_at_min = new Date(startOfDayTH.getTime() - 7 * 60 * 60 * 1000).toISOString().split(".")[0] + "Z";
      created_at_max = new Date(endOfDayTH.getTime() - 7 * 60 * 60 * 1000).toISOString().split(".")[0] + "Z";
    }

    // Paginate via cursor so yearly / custom ranges fetch all receipts accurately
    const allReceipts: any[] = [];
    let cursor: string | null = null;
    const MAX_PAGES = 20;

    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL("https://api.loyverse.com/v1.0/receipts");
      if (created_at_min) url.searchParams.set("created_at_min", created_at_min);
      if (created_at_max) url.searchParams.set("created_at_max", created_at_max);
      url.searchParams.set("limit", "250");
      if (cursor) url.searchParams.set("cursor", cursor);

      const response = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
        next: { revalidate: 60 },
      });

      if (!response.ok) {
        throw new Error(`Loyverse API responded with ${response.status}`);
      }

      const data = await response.json();
      if (Array.isArray(data.receipts)) {
        allReceipts.push(...data.receipts);
      }

      if (data.cursor) {
        cursor = data.cursor;
      } else {
        break;
      }
    }

    let totalRevenue = 0;
    for (const receipt of allReceipts) {
      totalRevenue += receipt.total_money || 0;
    }

    return NextResponse.json({ totalRevenue, receipts: allReceipts });
  } catch (error: any) {
    console.error("Error fetching Loyverse receipts:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const token = process.env.LOYVERSE_ACCESS_TOKEN;
  if (!token) {
    return NextResponse.json({ error: "Missing Loyverse token" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { store_id, employee_id, line_items, payment_type_id, total_amount, note } = body;

    if (!store_id || !Array.isArray(line_items) || line_items.length === 0 || !payment_type_id) {
      return NextResponse.json(
        { error: "ข้อมูลบิลไม่ครบถ้วน (store_id, line_items, payment_type_id)" },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const payload: Record<string, any> = {
      store_id,
      receipt_type: "SALE",
      receipt_date: nowIso,
      source: "SmilePet POS",
      note: note || undefined,
      line_items: line_items.map((item: any) => ({
        variant_id: item.variant_id,
        quantity: Number(item.quantity) || 1,
        price: Number(item.price) || 0,
        line_note: item.line_note || undefined,
      })),
      payments: [
        {
          payment_type_id,
          amount: Number(total_amount) || 0,
          paid_at: nowIso,
        },
      ],
    };

    if (employee_id) {
      payload.employee_id = employee_id;
    }

    const response = await fetch("https://api.loyverse.com/v1.0/receipts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("Loyverse POST receipt error:", data);
      return NextResponse.json(
        { error: data?.errors?.[0]?.details || "ไม่สามารถสร้างบิลใน Loyverse ได้", details: data },
        { status: response.status }
      );
    }

    return NextResponse.json({ receipt: data });
  } catch (error: any) {
    console.error("Error creating Loyverse receipt:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
