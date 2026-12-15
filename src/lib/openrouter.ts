import { z } from "zod";
import type {
  ActionPlanItem,
  ReducibleExpenseItem,
  UnnecessaryExpenseItem,
} from "@/db/schema";

export const DEFAULT_OPENROUTER_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

export interface FinancialSnapshotInput {
  monthKey: string;
  monthLabel: string;
  currency: string;
  userName: string;
  monthlyBudgetTarget: number;
  savingsGoalPercent: number;
  totalIncome: number;
  totalExpense: number;
  categoryBreakdown: Array<{
    category: string;
    type: "income" | "expense";
    total: number;
    count: number;
    isEssential: boolean;
    budgetLimit: number | null;
  }>;
  expenses: Array<{
    id: number;
    title: string;
    amount: number;
    category: string;
    isEssential: boolean;
    date: string;
    note: string | null;
  }>;
  recurringPayments: Array<{
    title: string;
    amount: number;
    dueDay: number;
    status: string;
    category: string;
  }>;
}

const analysisResponseSchema = z.object({
  healthScore: z.coerce.number().min(0).max(100),
  summary: z.string().min(5),
  potentialSavings: z.coerce.number().min(0),
  unnecessaryExpenses: z
    .array(
      z.object({
        title: z.string().min(1),
        amount: z.coerce.number().min(0),
        category: z.string().default("Boshqa"),
        reason: z.string().min(2),
        severity: z.enum(["high", "medium"]).catch("medium"),
        savingTip: z.string().default("Ushbu xarajatni bekor qiling yoki bepul muqobilini ko'ring."),
      })
    )
    .default([]),
  reducibleExpenses: z
    .array(
      z.object({
        title: z.string().min(1),
        currentAmount: z.coerce.number().min(0),
        recommendedAmount: z.coerce.number().min(0),
        category: z.string().default("Boshqa"),
        reason: z.string().min(2),
        savingTip: z.string().default("Oylik limit belgilang va narxlarni solishtiring."),
      })
    )
    .default([]),
  actionPlan: z
    .array(
      z.object({
        step: z.string().min(2),
        impact: z.string().default("Tejamkorlikni oshiradi"),
        priority: z.enum(["yuqori", "o'rta", "past"]).catch("o'rta"),
      })
    )
    .default([]),
});

export interface AiAnalysisResult {
  healthScore: number;
  summary: string;
  potentialSavings: number;
  unnecessaryExpenses: UnnecessaryExpenseItem[];
  reducibleExpenses: ReducibleExpenseItem[];
  actionPlan: ActionPlanItem[];
  modelUsed: string;
  source: "openrouter" | "local-fallback";
  fallbackReason?: string;
}

function extractJsonObject(raw: string): unknown {
  let cleaned = raw.trim();
  // Strip <think>...</think> blocks if emitted by reasoning models
  cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  // Strip markdown code fences
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      const slice = cleaned.slice(start, end + 1);
      return JSON.parse(slice);
    }
    throw new Error("AI javobidan JSON ajratib olinmadi");
  }
}

function buildLocalFallbackAnalysis(
  input: FinancialSnapshotInput,
  modelUsed: string,
  reason: string
): AiAnalysisResult {
  const { totalIncome, totalExpense, expenses, categoryBreakdown, savingsGoalPercent, recurringPayments } = input;

  const unnecessaryExpenses: UnnecessaryExpenseItem[] = [];
  const reducibleExpenses: ReducibleExpenseItem[] = [];

  // Identify discretionary / non-essential single or subscription items
  const nonEssential = expenses
    .filter((e) => !e.isEssential)
    .sort((a, b) => b.amount - a.amount);

  for (const item of nonEssential) {
    if (
      /obuna|subscription|netflix|spotify|game|o'yin|kafe|coffee|qahva|taksi|taxi|yandex|restoran|delivery|yetkazib|kino|sigaret|energetik|fastfood/i.test(
        `${item.title} ${item.category} ${item.note ?? ""}`
      )
    ) {
      if (unnecessaryExpenses.length < 4 && (item.amount >= totalIncome * 0.01 || item.amount >= 50000)) {
        unnecessaryExpenses.push({
          title: item.title,
          amount: item.amount,
          category: item.category,
          reason: `${item.category} toifasidagi majburiy bo'lmagan xarajat. Bu oyda qo'shimcha yuklama yaratmoqda.`,
          severity: item.amount >= totalIncome * 0.04 ? "high" : "medium",
          savingTip: "Kamida 30 kunga to'xtatib ko'ring yoki arzonroq muqobiliga o'ting.",
        });
      }
    }
  }

  // Group categories exceeding budget limit or high share of income
  for (const cat of categoryBreakdown) {
    if (cat.type !== "expense") continue;
    if (cat.budgetLimit && cat.total > cat.budgetLimit) {
      reducibleExpenses.push({
        title: `${cat.category} (limit oshgan)`,
        currentAmount: cat.total,
        recommendedAmount: cat.budgetLimit,
        category: cat.category,
        reason: `Oylik belgilangan limitdan ${(cat.total - cat.budgetLimit).toLocaleString("uz-UZ")} ga oshib ketgan.`,
        savingTip: `Keyingi oyda ${cat.category} uchun haftalik cheklov qo'ying.`,
      });
    } else if (!cat.isEssential && totalIncome > 0 && cat.total > totalIncome * 0.1) {
      const target = Math.round(cat.total * 0.65);
      reducibleExpenses.push({
        title: cat.category,
        currentAmount: cat.total,
        recommendedAmount: target,
        category: cat.category,
        reason: `Bu toifa jami daromadning ${Math.round((cat.total / totalIncome) * 100)}% ini egallagan.`,
        savingTip: "Uydan tayyorlanish yoki oldindan rejalashtirish orqali 35% gacha tejash mumkin.",
      });
    }
  }

  const overdueBills = recurringPayments.filter((p) => p.status === "overdue" || p.status === "due_soon");

  const potentialUnnecessary = unnecessaryExpenses.reduce((s, e) => s + e.amount * 0.7, 0);
  const potentialReducible = reducibleExpenses.reduce((s, e) => s + Math.max(0, e.currentAmount - e.recommendedAmount), 0);
  const potentialSavings = Math.round(potentialUnnecessary + potentialReducible);

  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : -20;
  let healthScore = 72;
  if (totalIncome === 0 && totalExpense > 0) healthScore = 30;
  else if (savingsRate >= savingsGoalPercent) healthScore = 88;
  else if (savingsRate >= 10) healthScore = 76;
  else if (savingsRate >= 0) healthScore = 58;
  else healthScore = 35;

  if (unnecessaryExpenses.length >= 3) healthScore -= 8;
  if (overdueBills.length > 0) healthScore -= 5;
  healthScore = Math.max(15, Math.min(98, Math.round(healthScore)));

  const balance = totalIncome - totalExpense;
  const summary =
    totalIncome === 0
      ? `Ushbu oyda hali daromad kiritilmagan, jami xarajatlar ${Math.round(totalExpense).toLocaleString("uz-UZ")} ${input.currency}. Aniqroq tahlil uchun oylik daromadingizni kiriting.`
      : balance >= 0
      ? `${input.monthLabel} oyida siz daromadingizning ${Math.round(savingsRate)}% qismini (${Math.round(balance).toLocaleString("uz-UZ")} ${input.currency}) saqlab qolgansiz. Tahlil natijasida ${unnecessaryExpenses.length} ta keraksiz va ${reducibleExpenses.length} ta kamaytirilishi kerak bo'lgan xarajat aniqlandi.`
      : `Diqqat! ${input.monthLabel} oyida xarajatlaringiz daromadingizdan ${Math.round(Math.abs(balance)).toLocaleString("uz-UZ")} ${input.currency} ga oshib ketgan. Keraksiz va majburiy bo'lmagan xarajatlarni zudlik bilan kamaytirish tavsiya etiladi.`;

  const actionPlan: ActionPlanItem[] = [];
  if (unnecessaryExpenses.length > 0) {
    actionPlan.push({
      step: `${unnecessaryExpenses[0].title} kabi takroriy yoki keraksiz xarajatlarni to'xtating`,
      impact: `Oyiga taxminan ${Math.round(unnecessaryExpenses[0].amount).toLocaleString("uz-UZ")} ${input.currency} tejaladi`,
      priority: "yuqori",
    });
  }
  if (reducibleExpenses.length > 0) {
    const r = reducibleExpenses[0];
    actionPlan.push({
      step: `${r.category} xarajatlarini ${Math.round(r.recommendedAmount).toLocaleString("uz-UZ")} ${input.currency} gacha tushiring`,
      impact: `Oyiga ${Math.round(Math.max(0, r.currentAmount - r.recommendedAmount)).toLocaleString("uz-UZ")} ${input.currency} qo'shimcha jamg'arma`,
      priority: "yuqori",
    });
  }
  if (overdueBills.length > 0) {
    actionPlan.push({
      step: `Yaqinlashayotgan/muddati o'tgan ${overdueBills.length} ta doimiy to'lovni o'z vaqtida yoping`,
      impact: "Jarima va kechikish xavfini bartaraf etadi",
      priority: "yuqori",
    });
  }
  actionPlan.push({
    step: `Oylik daromadning kamida ${savingsGoalPercent}% qismini daromad tushgan kuniyoq jamg'armaga ajrating`,
    impact: totalIncome > 0 ? `${Math.round((totalIncome * savingsGoalPercent) / 100).toLocaleString("uz-UZ")} ${input.currency}/oy maqsad` : "Moliyaviy barqarorlikni oshiradi",
    priority: "o'rta",
  });

  return {
    healthScore,
    summary,
    potentialSavings,
    unnecessaryExpenses,
    reducibleExpenses,
    actionPlan,
    modelUsed,
    source: "local-fallback",
    fallbackReason: reason,
  };
}

export async function runOpenRouterAnalysis(
  input: FinancialSnapshotInput,
  preferredModel?: string
): Promise<AiAnalysisResult> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  const model =
    preferredModel?.trim() ||
    process.env.OPENROUTER_MODEL?.trim() ||
    DEFAULT_OPENROUTER_MODEL;

  if (!apiKey) {
    return buildLocalFallbackAnalysis(
      input,
      model,
      "Serverda OPENROUTER_API_KEY sozlanmagan. Mahalliy algoritmik tahlil ko'rsatildi."
    );
  }

  const compactData = {
    oy: input.monthLabel,
    valyuta: input.currency,
    byudjet_limiti: input.monthlyBudgetTarget,
    jamgarma_maqsadi_foiz: input.savingsGoalPercent,
    daromad: input.totalIncome,
    xarajat: input.totalExpense,
    balans: input.totalIncome - input.totalExpense,
    toifalar: input.categoryBreakdown
      .filter((c) => c.type === "expense")
      .map((c) => ({
        nom: c.category,
        summa: c.total,
        limit: c.budgetLimit,
        muhim: c.isEssential,
      })),
    xarajatlar: input.expenses.slice(0, 20).map((e) => ({
      nom: e.title,
      summa: e.amount,
      toifa: e.category,
      muhim: e.isEssential,
    })),
    doimiy: input.recurringPayments.map((r) => ({
      nom: r.title,
      summa: r.amount,
      holat: r.status,
    })),
  };

  const systemPrompt = `Siz o'zbek moliyaviy maslahatchisisiz ("Hamyon AI").
Foydalanuvchining oylik daromad va xarajatlarini tahlil qilib, keraksiz (maksimal 4 ta) va kamaytirish kerak bo'lgan (maksimal 4 ta) xarajatlarni toping.

QOIDALAR:
- Barcha matnlar tabiiy, qisqa O'zbek tilida (lotin) bo'lsin.
- FAQAT sof JSON qaytaring (markdown va izohsiz).
- Faqat berilgan xarajat nomlaridan foydalaning.
- Format:
{"healthScore":0-100,"summary":"2 jumlalik xulosa","potentialSavings":raqam,"unnecessaryExpenses":[{"title":"","amount":raqam,"category":"","reason":"","severity":"high"|"medium","savingTip":""}],"reducibleExpenses":[{"title":"","currentAmount":raqam,"recommendedAmount":raqam,"category":"","reason":"","savingTip":""}],"actionPlan":[{"step":"","impact":"","priority":"yuqori"|"o'rta"|"past"}]}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 85000);

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://hamyon-ai.local",
        "X-Title": "Hamyon AI - Tauri 2.0 Android Finance",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 2400,
        reasoning: { enabled: false },
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `Tahlil qiling va faqat JSON qaytaring:\n${JSON.stringify(compactData)}`,
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("[OpenRouter] Non-OK status:", response.status, errText.slice(0, 300));
      return buildLocalFallbackAnalysis(
        input,
        model,
        `OpenRouter javobi (${response.status}). Vaqtincha mahalliy aqlli tahlil ishlatildi.`
      );
    }

    const payload = (await response.json()) as {
      model?: string;
      choices?: Array<{
        message?: {
          content?: string | null;
          reasoning?: string | null;
        };
      }>;
    };

    const content = payload.choices?.[0]?.message?.content?.trim();
    const reasoningFallback = payload.choices?.[0]?.message?.reasoning?.trim();
    const rawText = content || reasoningFallback || "";

    if (!rawText) {
      return buildLocalFallbackAnalysis(
        input,
        payload.model || model,
        "Model bo'sh javob qaytardi. Vaqtincha mahalliy aqlli tahlil ishlatildi."
      );
    }

    const parsedJson = extractJsonObject(rawText);
    const validated = analysisResponseSchema.safeParse(parsedJson);

    if (!validated.success) {
      console.error("[OpenRouter] Validation failed:", validated.error.flatten());
      return buildLocalFallbackAnalysis(
        input,
        payload.model || model,
        "Model javobi kutilgan JSON formatiga mos kelmadi. Vaqtincha mahalliy aqlli tahlil ishlatildi."
      );
    }

    return {
      ...validated.data,
      healthScore: Math.round(validated.data.healthScore),
      potentialSavings: Math.round(validated.data.potentialSavings),
      modelUsed: payload.model || model,
      source: "openrouter",
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tarmoq xatoligi";
    console.error("[OpenRouter] Error:", message);
    return buildLocalFallbackAnalysis(
      input,
      model,
      err instanceof Error && err.name === "AbortError"
        ? "OpenRouter javob kutish vaqti tugadi. Vaqtincha mahalliy aqlli tahlil ishlatildi."
        : `OpenRouter ulanish xatoligi (${message.slice(0, 80)}). Mahalliy aqlli tahlil ishlatildi.`
    );
  } finally {
    clearTimeout(timeout);
  }
}
