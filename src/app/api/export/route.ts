import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { categories, recurringPayments, transactions } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const format = req.nextUrl.searchParams.get("format") || "json";
    const [allTx, allCats, allRec] = await Promise.all([
      db.select().from(transactions).orderBy(desc(transactions.date)),
      db.select().from(categories),
      db.select().from(recurringPayments),
    ]);

    const catById = new Map(allCats.map((c) => [c.id, c.name]));

    if (format === "csv") {
      const header = ["Sana", "Tur", "Sarlavha", "Toifa", "Summa", "AI Holat", "Izoh"].join(",");
      const rows = allTx.map((t) => {
        const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;
        return [
          t.date,
          t.type === "income" ? "Daromad" : "Xarajat",
          escape(t.title),
          escape(t.categoryId ? catById.get(t.categoryId) ?? "Boshqa" : "Boshqa"),
          t.amount,
          t.aiFlag,
          escape(t.note ?? ""),
        ].join(",");
      });
      const csv = "\uFEFF" + [header, ...rows].join("\n");
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="hamyon-ai-tranzaksiyalar.csv"',
        },
      });
    }

    return new NextResponse(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          app: "Hamyon AI (Tauri 2.0 Android)",
          transactions: allTx.map((t) => ({
            ...t,
            categoryName: t.categoryId ? catById.get(t.categoryId) ?? "Boshqa" : "Boshqa",
          })),
          recurringPayments: allRec,
          categories: allCats,
        },
        null,
        2
      ),
      {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="hamyon-ai-backup.json"',
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/export]", err);
    return NextResponse.json({ error: "Eksportda xatolik" }, { status: 500 });
  }
}
