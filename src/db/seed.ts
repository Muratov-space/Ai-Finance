import "dotenv/config";
import { db } from "./index";
import {
  settings,
  categories,
  transactions,
  recurringPayments,
  aiAnalyses,
  notifications,
} from "./schema";
import { count, eq } from "drizzle-orm";
import {
  getCurrentMonthKey,
  getDaysInMonth,
  shiftMonthKey,
  formatMonthLabel,
} from "../lib/format";

function safeDate(monthKey: string, day: number): string {
  const max = getDaysInMonth(monthKey);
  const clamped = Math.max(1, Math.min(max, day));
  return `${monthKey}-${String(clamped).padStart(2, "0")}`;
}

export async function runSeed() {
  console.log("[Seed] Checking database...");

  // 1. Ensure singleton settings
  const [{ value: settingsCount }] = await db.select({ value: count() }).from(settings);
  if (settingsCount === 0) {
    await db.insert(settings).values({
      userName: "Azizbek Karimov",
      currency: "UZS",
      monthlyBudgetTarget: 10500000,
      savingsGoalPercent: 20,
      pushEnabled: true,
      reminderDaysBefore: 3,
      monthlyDigestDay: 28,
      openrouterModel: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3-ultra-550b-a55b:free",
    });
  }

  // 2. Ensure categories
  const existingCats = await db.select().from(categories);
  const catMap = new Map<string, number>();
  if (existingCats.length === 0) {
    const defaultCategories = [
      // Income
      { name: "Asosiy maosh", type: "income", icon: "Briefcase", color: "#059669", isEssential: true, budgetLimit: null },
      { name: "Frilans loyihalar", type: "income", icon: "Laptop", color: "#0d9488", isEssential: true, budgetLimit: null },
      { name: "Qo'shimcha daromad", type: "income", icon: "TrendingUp", color: "#10b981", isEssential: false, budgetLimit: null },
      // Expense
      { name: "Uy ijarasi", type: "expense", icon: "Home", color: "#0f766e", isEssential: true, budgetLimit: 4000000 },
      { name: "Oziq-ovqat", type: "expense", icon: "ShoppingCart", color: "#059669", isEssential: true, budgetLimit: 2200000 },
      { name: "Kommunal va Internet", type: "expense", icon: "Zap", color: "#0284c7", isEssential: true, budgetLimit: 700000 },
      { name: "Transport", type: "expense", icon: "Car", color: "#4f46e5", isEssential: true, budgetLimit: 650000 },
      { name: "Kafe va restoran", type: "expense", icon: "Coffee", color: "#d97706", isEssential: false, budgetLimit: 500000 },
      { name: "Obunalar", type: "expense", icon: "Repeat", color: "#e11d48", isEssential: false, budgetLimit: 180000 },
      { name: "Ko'ngilochar", type: "expense", icon: "Gamepad2", color: "#f43f5e", isEssential: false, budgetLimit: 250000 },
      { name: "Kiyim-kechak", type: "expense", icon: "Shirt", color: "#ea580c", isEssential: false, budgetLimit: 600000 },
      { name: "Salomatlik va Sport", type: "expense", icon: "HeartPulse", color: "#0891b2", isEssential: true, budgetLimit: 800000 },
      { name: "Ta'lim", type: "expense", icon: "GraduationCap", color: "#6366f1", isEssential: true, budgetLimit: 500000 },
      { name: "Boshqa", type: "expense", icon: "MoreHorizontal", color: "#64748b", isEssential: false, budgetLimit: 300000 },
    ];
    const inserted = await db.insert(categories).values(defaultCategories).returning();
    for (const c of inserted) catMap.set(c.name, c.id);
  } else {
    for (const c of existingCats) catMap.set(c.name, c.id);
  }

  const getCatId = (name: string) => catMap.get(name) ?? null;

  const currentMonth = getCurrentMonthKey();
  const prevMonth1 = shiftMonthKey(currentMonth, -1);
  const prevMonth2 = shiftMonthKey(currentMonth, -2);
  const prevMonth3 = shiftMonthKey(currentMonth, -3);
  const todayDay = new Date().getDate();

  // 3. Seed transactions only if empty
  const [{ value: txCount }] = await db.select({ value: count() }).from(transactions);
  if (txCount === 0) {
    const seedTx = [
      // Current month incomes
      {
        type: "income",
        title: "Asosiy oylik maosh",
        amount: 11500000,
        categoryId: getCatId("Asosiy maosh"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, 2),
        note: "IT kompaniyadan oylik maosh",
        aiFlag: "none",
      },
      {
        type: "income",
        title: "Mobil ilova UI frilans",
        amount: 3200000,
        categoryId: getCatId("Frilans loyihalar"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, Math.min(todayDay, 9)),
        note: "Qo'shimcha buyurtma to'lovi",
        aiFlag: "none",
      },
      // Current month expenses
      {
        type: "expense",
        title: "Uy ijarasi (Yunusobod)",
        amount: 4000000,
        categoryId: getCatId("Uy ijarasi"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, 1),
        note: "Oylik ijara to'lovi",
        isRecurringGenerated: true,
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Korzinka haftalik xaridlar",
        amount: 1420000,
        categoryId: getCatId("Oziq-ovqat"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, 4),
        note: "Asosiy mahsulotlar",
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Bozor (meva-sabzavot)",
        amount: 680000,
        categoryId: getCatId("Oziq-ovqat"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, Math.min(todayDay, 11)),
        note: "Chorsu bozor xaridi",
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Yandex Eats fastfood buyurtmalari",
        amount: 890000,
        categoryId: getCatId("Kafe va restoran"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, Math.min(todayDay, 7)),
        note: "Kechki ovqat buyurtmalari (6 marta)",
        aiFlag: "reduce",
      },
      {
        type: "expense",
        title: "Kafe va qahvaxona (Bon!)",
        amount: 460000,
        categoryId: getCatId("Kafe va restoran"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, Math.min(todayDay, 10)),
        note: "Har kunlik latte va desert",
        aiFlag: "unnecessary",
      },
      {
        type: "expense",
        title: "Yandex Go taksi safarlari",
        amount: 540000,
        categoryId: getCatId("Transport"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, Math.min(todayDay, 8)),
        note: "Yaqin masofalarga taksi",
        aiFlag: "reduce",
      },
      {
        type: "expense",
        title: "Metro va benzin",
        amount: 310000,
        categoryId: getCatId("Transport"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, 3),
        note: "Oylik yo'l xarajati",
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Uztelecom + Elektr energiyasi",
        amount: 420000,
        categoryId: getCatId("Kommunal va Internet"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, 5),
        note: "Oylik kommunal",
        isRecurringGenerated: true,
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Mobil o'yin va Steam xaridi",
        amount: 340000,
        categoryId: getCatId("Ko'ngilochar"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, Math.min(todayDay, 6)),
        note: "O'yin ichidagi obuna va skinlar",
        aiFlag: "unnecessary",
      },
      {
        type: "expense",
        title: "Netflix + YouTube Premium",
        amount: 215000,
        categoryId: getCatId("Obunalar"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, 5),
        note: "Ikki marta takrorlangan video obuna",
        aiFlag: "unnecessary",
      },
      {
        type: "expense",
        title: "Kiyim-kechak (impuls xarid)",
        amount: 1120000,
        categoryId: getCatId("Kiyim-kechak"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, Math.min(todayDay, 12)),
        note: "Chegirmada olingan krossovka",
        aiFlag: "reduce",
      },
      {
        type: "expense",
        title: "Dorixona va vitaminlar",
        amount: 235000,
        categoryId: getCatId("Salomatlik va Sport"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, 6),
        note: "Oylik vitaminlar",
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Ingliz tili onlayn kurs",
        amount: 450000,
        categoryId: getCatId("Ta'lim"),
        monthKey: currentMonth,
        date: safeDate(currentMonth, 3),
        note: "Oylik ta'lim sarmoyasi",
        aiFlag: "none",
      },
      // Previous month -1
      {
        type: "income",
        title: "Asosiy oylik maosh",
        amount: 11200000,
        categoryId: getCatId("Asosiy maosh"),
        monthKey: prevMonth1,
        date: safeDate(prevMonth1, 2),
        aiFlag: "none",
      },
      {
        type: "income",
        title: "Kichik frilans topshiriq",
        amount: 1900000,
        categoryId: getCatId("Frilans loyihalar"),
        monthKey: prevMonth1,
        date: safeDate(prevMonth1, 18),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Uy ijarasi",
        amount: 4000000,
        categoryId: getCatId("Uy ijarasi"),
        monthKey: prevMonth1,
        date: safeDate(prevMonth1, 1),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Oziq-ovqat (oylik)",
        amount: 2350000,
        categoryId: getCatId("Oziq-ovqat"),
        monthKey: prevMonth1,
        date: safeDate(prevMonth1, 14),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Kommunal va Internet",
        amount: 490000,
        categoryId: getCatId("Kommunal va Internet"),
        monthKey: prevMonth1,
        date: safeDate(prevMonth1, 10),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Kafe va yetkazib berish",
        amount: 1180000,
        categoryId: getCatId("Kafe va restoran"),
        monthKey: prevMonth1,
        date: safeDate(prevMonth1, 21),
        aiFlag: "reduce",
      },
      {
        type: "expense",
        title: "Transport va taksi",
        amount: 760000,
        categoryId: getCatId("Transport"),
        monthKey: prevMonth1,
        date: safeDate(prevMonth1, 19),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Obunalar va ko'ngilochar",
        amount: 640000,
        categoryId: getCatId("Obunalar"),
        monthKey: prevMonth1,
        date: safeDate(prevMonth1, 15),
        aiFlag: "unnecessary",
      },
      // Previous month -2
      {
        type: "income",
        title: "Asosiy oylik maosh",
        amount: 10800000,
        categoryId: getCatId("Asosiy maosh"),
        monthKey: prevMonth2,
        date: safeDate(prevMonth2, 2),
        aiFlag: "none",
      },
      {
        type: "income",
        title: "Bonus to'lovi",
        amount: 1600000,
        categoryId: getCatId("Qo'shimcha daromad"),
        monthKey: prevMonth2,
        date: safeDate(prevMonth2, 20),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Uy ijarasi",
        amount: 4000000,
        categoryId: getCatId("Uy ijarasi"),
        monthKey: prevMonth2,
        date: safeDate(prevMonth2, 1),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Oziq-ovqat va bozor",
        amount: 2100000,
        categoryId: getCatId("Oziq-ovqat"),
        monthKey: prevMonth2,
        date: safeDate(prevMonth2, 15),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Kafe va restoranlar",
        amount: 950000,
        categoryId: getCatId("Kafe va restoran"),
        monthKey: prevMonth2,
        date: safeDate(prevMonth2, 19),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Kommunal va transport",
        amount: 1120000,
        categoryId: getCatId("Kommunal va Internet"),
        monthKey: prevMonth2,
        date: safeDate(prevMonth2, 12),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Sport va salomatlik",
        amount: 780000,
        categoryId: getCatId("Salomatlik va Sport"),
        monthKey: prevMonth2,
        date: safeDate(prevMonth2, 8),
        aiFlag: "none",
      },
      // Previous month -3
      {
        type: "income",
        title: "Asosiy oylik maosh",
        amount: 10500000,
        categoryId: getCatId("Asosiy maosh"),
        monthKey: prevMonth3,
        date: safeDate(prevMonth3, 2),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Uy ijarasi",
        amount: 3800000,
        categoryId: getCatId("Uy ijarasi"),
        monthKey: prevMonth3,
        date: safeDate(prevMonth3, 1),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Oziq-ovqat",
        amount: 2050000,
        categoryId: getCatId("Oziq-ovqat"),
        monthKey: prevMonth3,
        date: safeDate(prevMonth3, 16),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Kiyim va boshqa xarajatlar",
        amount: 1650000,
        categoryId: getCatId("Kiyim-kechak"),
        monthKey: prevMonth3,
        date: safeDate(prevMonth3, 22),
        aiFlag: "none",
      },
      {
        type: "expense",
        title: "Kommunal va Internet",
        amount: 510000,
        categoryId: getCatId("Kommunal va Internet"),
        monthKey: prevMonth3,
        date: safeDate(prevMonth3, 10),
        aiFlag: "none",
      },
    ];
    await db.insert(transactions).values(seedTx);
  }

  // 4. Seed recurring payments
  const [{ value: recCount }] = await db.select({ value: count() }).from(recurringPayments);
  if (recCount === 0) {
    const overdueDay = todayDay > 1 ? todayDay - 1 : 1;
    const dueSoonDay1 = Math.min(28, todayDay + 2);
    const dueSoonDay2 = Math.min(28, todayDay + 3);
    const laterDay = Math.min(28, Math.max(25, todayDay + 7));

    await db.insert(recurringPayments).values([
      {
        title: "Uy ijarasi (Yunusobod)",
        amount: 4000000,
        categoryId: getCatId("Uy ijarasi"),
        dueDay: 1,
        frequency: "monthly",
        reminderDaysBefore: 3,
        lastPaidMonth: currentMonth,
        isActive: true,
        autoLogExpense: true,
        note: "Karta orqali uy egasiga",
      },
      {
        title: "Uztelecom Internet (100 Mbit)",
        amount: 180000,
        categoryId: getCatId("Kommunal va Internet"),
        dueDay: 5,
        frequency: "monthly",
        reminderDaysBefore: 3,
        lastPaidMonth: currentMonth,
        isActive: true,
        autoLogExpense: true,
        note: "Uy interneti",
      },
      {
        title: "Yandex Plus obunasi",
        amount: 49000,
        categoryId: getCatId("Obunalar"),
        dueDay: overdueDay,
        frequency: "monthly",
        reminderDaysBefore: 2,
        lastPaidMonth: prevMonth1,
        isActive: true,
        autoLogExpense: true,
        note: "Kam ishlatiladigan obuna — bekor qilish mumkin",
      },
      {
        title: "Netflix Standard",
        amount: 135000,
        categoryId: getCatId("Obunalar"),
        dueDay: dueSoonDay1,
        frequency: "monthly",
        reminderDaysBefore: 3,
        lastPaidMonth: prevMonth1,
        isActive: true,
        autoLogExpense: true,
        note: "Avtomatik kartadan yechiladi",
      },
      {
        title: "Sport zali abonementi",
        amount: 650000,
        categoryId: getCatId("Salomatlik va Sport"),
        dueDay: dueSoonDay2,
        frequency: "monthly",
        reminderDaysBefore: 3,
        lastPaidMonth: prevMonth1,
        isActive: true,
        autoLogExpense: true,
        note: "Oylik fitnes a'zolik",
      },
      {
        title: "Elektr energiyasi (HET)",
        amount: 240000,
        categoryId: getCatId("Kommunal va Internet"),
        dueDay: laterDay,
        frequency: "monthly",
        reminderDaysBefore: 4,
        lastPaidMonth: prevMonth1,
        isActive: true,
        autoLogExpense: true,
        note: "Hisoblagich bo'yicha oylik to'lov",
      },
    ]);
  }

  // 5. Seed one initial AI analysis so the dashboard shows meaningful insights immediately
  const existingAnalysis = await db
    .select({ id: aiAnalyses.id })
    .from(aiAnalyses)
    .where(eq(aiAnalyses.monthKey, currentMonth));

  if (existingAnalysis.length === 0) {
    await db.insert(aiAnalyses).values({
      monthKey: currentMonth,
      modelUsed: "nvidia/nemotron-3-ultra-550b-a55b:free",
      healthScore: 68,
      totalIncome: 14700000,
      totalExpense: 11080000,
      potentialSavings: 2135000,
      summary: `${formatMonthLabel(currentMonth)} oyida daromadingiz 14 700 000 so'm, jami xarajat 11 080 000 so'm. Byudjetdan 580 000 so'm oshish kuzatilmoqda: kafe/yetkazib berish va takroriy obunalar hisobiga oyiga 2,1 mln so'mgacha tejashingiz mumkin. Yangi tahlil uchun «AI bilan tahlil qilish» tugmasini bosing.`,
      unnecessaryExpenses: [
        {
          title: "Mobil o'yin va Steam xaridi",
          amount: 340000,
          category: "Ko'ngilochar",
          reason: "Majburiy bo'lmagan bir martalik o'yin xarajati jamg'arma maqsadini pasaytirmoqda.",
          severity: "high",
          savingTip: "O'yin xaridlariga oylik 100 000 so'm qat'iy limit qo'ying.",
        },
        {
          title: "Kafe va qahvaxona (Bon!)",
          amount: 460000,
          category: "Kafe va restoran",
          reason: "Har kunlik tashqaridan qahva va desert olish oylik byudjetga sezilarli yuk beradi.",
          severity: "medium",
          savingTip: "Uyda yoki ofisda qahva tayyorlash orqali 70% gacha tejang.",
        },
        {
          title: "Netflix + YouTube Premium",
          amount: 215000,
          category: "Obunalar",
          reason: "Bir vaqtda bir nechta video obuna ishlatilishi ortiqcha takroriy to'lovdir.",
          severity: "medium",
          savingTip: "Bitta asosiy obunani qoldirib, qolganini vaqtincha to'xtating.",
        },
      ],
      reducibleExpenses: [
        {
          title: "Yandex Eats fastfood buyurtmalari",
          currentAmount: 890000,
          recommendedAmount: 350000,
          category: "Kafe va restoran",
          reason: "Fastfood va yetkazib berish xizmati oziq-ovqat byudjetidan 2,5 barobar qimmat tushmoqda.",
          savingTip: "Haftada maksimal 1 marta buyurtma qiling, qolgan kunlarda uyda tayyorlang.",
        },
        {
          title: "Kiyim-kechak (impuls xarid)",
          currentAmount: 1120000,
          recommendedAmount: 600000,
          category: "Kiyim-kechak",
          reason: "Belgilangan 600 000 so'm oylik limitdan 520 000 so'm oshib ketgan.",
          savingTip: "Katta xaridlardan oldin «48 soat kutish» qoidasiga amal qiling.",
        },
        {
          title: "Yandex Go taksi safarlari",
          currentAmount: 540000,
          recommendedAmount: 280000,
          category: "Transport",
          reason: "Yaqin masofalarga taksi o'rniga metro yoki avtobusdan foydalanish mumkin.",
          savingTip: "Taksini faqat shoshilinch yoki kechki paytlarda ishlating.",
        },
      ],
      actionPlan: [
        {
          step: "Takroriy obunalardan (Yandex Plus, Netflix) kamida bittasini bekor qiling",
          impact: "Oyiga 184 000 so'm kafolatlangan tejamkorlik",
          priority: "yuqori",
        },
        {
          step: "Yandex Eats va kafe xarajatlarini oyiga 500 000 so'mgacha cheklang",
          impact: "Oyiga ~850 000 so'm qo'shimcha jamg'arma",
          priority: "yuqori",
        },
        {
          step: "Oylik maosh tushgan kuniyoq 20% (2 300 000 so'm) alohida kartaga o'tkazing",
          impact: "Yiliga 27,6 mln so'm moliyaviy yostiqcha",
          priority: "o'rta",
        },
      ],
      source: "openrouter",
    });
  }

  // 6. Seed notifications idempotently via dedupeKey
  const seedNotifications = [
    {
      type: "recurring_overdue",
      title: "Muddati o'tgan to'lov: Yandex Plus obunasi",
      body: "49 000 so'm miqdoridagi doimiy to'lov hali belgilanmagan. Agar ishlatmasangiz, obunani bekor qiling.",
      severity: "danger",
      isRead: false,
      dedupeKey: `seed-overdue-${currentMonth}-yandex-plus`,
      actionUrl: "/recurring",
    },
    {
      type: "recurring_due",
      title: "Yaqinlashayotgan to'lov: Netflix Standard",
      body: "135 000 so'm miqdoridagi to'lov muddati yaqinlashmoqda. Kartangizda mablag' tayyorlang.",
      severity: "warning",
      isRead: false,
      dedupeKey: `seed-due-${currentMonth}-netflix`,
      actionUrl: "/recurring",
    },
    {
      type: "ai_warning",
      title: "AI ogohlantirish: 3 ta keraksiz xarajat aniqlandi",
      body: "Kafe, mobil o'yin va takroriy obunalar hisobiga oyiga 2 135 000 so'mgacha tejash mumkin.",
      severity: "warning",
      isRead: false,
      dedupeKey: `seed-ai-warn-${currentMonth}`,
      actionUrl: "/insights",
    },
    {
      type: "monthly_digest",
      title: `${formatMonthLabel(currentMonth)} oylik tahlil tayyor`,
      body: "Moliyaviy sog'liq ko'rsatkichingiz: 68/100. Batafsil maslahatlar uchun AI Tahlil bo'limini oching.",
      severity: "info",
      isRead: true,
      dedupeKey: `seed-digest-${currentMonth}`,
      actionUrl: "/insights",
    },
  ];

  for (const n of seedNotifications) {
    await db
      .insert(notifications)
      .values(n)
      .onConflictDoNothing({ target: notifications.dedupeKey });
  }

  console.log("[Seed] Done successfully.");
}

// Allow running directly via `npx tsx src/db/seed.ts`
if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Seed] Error:", err);
      process.exit(1);
    });
}
