import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export interface UnnecessaryExpenseItem {
  title: string;
  amount: number;
  category: string;
  reason: string;
  severity: "high" | "medium";
  savingTip: string;
}

export interface ReducibleExpenseItem {
  title: string;
  currentAmount: number;
  recommendedAmount: number;
  category: string;
  reason: string;
  savingTip: string;
}

export interface ActionPlanItem {
  step: string;
  impact: string;
  priority: "yuqori" | "o'rta" | "past";
}

export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  userName: text("user_name").notNull().default("Azizbek"),
  currency: text("currency").notNull().default("UZS"),
  monthlyBudgetTarget: doublePrecision("monthly_budget_target").notNull().default(10000000),
  savingsGoalPercent: doublePrecision("savings_goal_percent").notNull().default(20),
  pushEnabled: boolean("push_enabled").notNull().default(true),
  reminderDaysBefore: integer("reminder_days_before").notNull().default(3),
  monthlyDigestDay: integer("monthly_digest_day").notNull().default(28),
  openrouterModel: text("openrouter_model")
    .notNull()
    .default("nvidia/nemotron-3-ultra-550b-a55b:free"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // 'income' | 'expense'
  icon: text("icon").notNull().default("CircleDollarSign"),
  color: text("color").notNull().default("#059669"),
  isEssential: boolean("is_essential").notNull().default(true),
  budgetLimit: doublePrecision("budget_limit"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(), // 'income' | 'expense'
    title: text("title").notNull(),
    amount: doublePrecision("amount").notNull(),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    monthKey: text("month_key").notNull(), // 'YYYY-MM'
    date: text("date").notNull(), // 'YYYY-MM-DD'
    note: text("note"),
    isRecurringGenerated: boolean("is_recurring_generated").notNull().default(false),
    recurringId: integer("recurring_id"),
    aiFlag: text("ai_flag").notNull().default("none"), // 'none' | 'unnecessary' | 'reduce'
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("transactions_month_key_idx").on(table.monthKey),
    index("transactions_date_idx").on(table.date),
    index("transactions_type_idx").on(table.type),
  ]
);

export const recurringPayments = pgTable("recurring_payments", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  amount: doublePrecision("amount").notNull(),
  categoryId: integer("category_id").references(() => categories.id, {
    onDelete: "set null",
  }),
  dueDay: integer("due_day").notNull(), // 1..31
  frequency: text("frequency").notNull().default("monthly"), // 'monthly' | 'quarterly' | 'yearly'
  reminderDaysBefore: integer("reminder_days_before").notNull().default(3),
  lastPaidMonth: text("last_paid_month"), // 'YYYY-MM'
  isActive: boolean("is_active").notNull().default(true),
  autoLogExpense: boolean("auto_log_expense").notNull().default(true),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const aiAnalyses = pgTable(
  "ai_analyses",
  {
    id: serial("id").primaryKey(),
    monthKey: text("month_key").notNull(),
    modelUsed: text("model_used").notNull(),
    healthScore: integer("health_score").notNull(),
    totalIncome: doublePrecision("total_income").notNull(),
    totalExpense: doublePrecision("total_expense").notNull(),
    potentialSavings: doublePrecision("potential_savings").notNull(),
    summary: text("summary").notNull(),
    unnecessaryExpenses: jsonb("unnecessary_expenses")
      .$type<UnnecessaryExpenseItem[]>()
      .notNull()
      .default([]),
    reducibleExpenses: jsonb("reducible_expenses")
      .$type<ReducibleExpenseItem[]>()
      .notNull()
      .default([]),
    actionPlan: jsonb("action_plan")
      .$type<ActionPlanItem[]>()
      .notNull()
      .default([]),
    source: text("source").notNull().default("openrouter"), // 'openrouter' | 'local-fallback'
    fallbackReason: text("fallback_reason"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("ai_analyses_month_key_idx").on(table.monthKey)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(), // 'recurring_due' | 'recurring_overdue' | 'ai_warning' | 'monthly_digest' | 'budget_alert' | 'system'
    title: text("title").notNull(),
    body: text("body").notNull(),
    severity: text("severity").notNull().default("info"), // 'info' | 'warning' | 'danger' | 'success'
    isRead: boolean("is_read").notNull().default(false),
    pushedAt: timestamp("pushed_at"),
    dedupeKey: text("dedupe_key"),
    actionUrl: text("action_url"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("notifications_dedupe_key_uidx").on(table.dedupeKey)]
);

export type SettingsRow = typeof settings.$inferSelect;
export type CategoryRow = typeof categories.$inferSelect;
export type TransactionRow = typeof transactions.$inferSelect;
export type RecurringPaymentRow = typeof recurringPayments.$inferSelect;
export type AiAnalysisRow = typeof aiAnalyses.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
