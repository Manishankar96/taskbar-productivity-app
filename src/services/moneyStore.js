// Shared money data: categories, payment methods, credit cards,
// category budgets, savings goals and lend/borrow records.
// Everything is stored under users/{uid}/<collection> in Firestore.

import { useEffect, useState } from "react";
import {
  subscribeToFirestoreCollection,
  saveItemToFirestore,
  deleteItemFromFirestore,
} from "../firebase/firestore";
import { getLocalDateKey } from "../utils/calculations";

export const MONEY_COLLECTIONS = {
  expenses: "expenses",
  income: "income",
  cards: "creditCards",
  cardPayments: "cardPayments",
  categories: "expenseCategories",
  categoryBudgets: "categoryBudgets",
  savingsGoals: "savingsGoals",
  lendBorrow: "lendBorrow",
};

export const FINANCE_EVENT = "taskbar-finance-updated";

/* ---------- CATEGORIES ---------- */

export const DEFAULT_CATEGORIES = [
  { name: "Food", emoji: "🍔", color: "#f97316" },
  { name: "Travel", emoji: "🚌", color: "#3b82f6" },
  { name: "Shopping", emoji: "🛍️", color: "#ec4899" },
  { name: "Education", emoji: "📚", color: "#8b5cf6" },
  { name: "Bills", emoji: "🧾", color: "#eab308" },
  { name: "Health", emoji: "💊", color: "#22c55e" },
  { name: "Entertainment", emoji: "🎬", color: "#06b6d4" },
  { name: "Investment", emoji: "📈", color: "#14b8a6" },
  { name: "Other", emoji: "📦", color: "#94a3b8" },
];

export const CATEGORY_COLORS = [
  "#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6",
  "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#94a3b8",
];

// Default + your own categories, as one list.
export function mergeCategories(custom = []) {
  const seen = new Set(DEFAULT_CATEGORIES.map((c) => c.name.toLowerCase()));
  const extra = custom
    .filter((c) => c?.name && !seen.has(c.name.toLowerCase()))
    .map((c) => ({ name: c.name, emoji: c.emoji || "🏷️", color: c.color || "#94a3b8", id: c.id, custom: true }));
  return [...DEFAULT_CATEGORIES, ...extra];
}

export function categoryMeta(name, categories = DEFAULT_CATEGORIES) {
  return (
    categories.find((c) => c.name === name) || {
      name: name || "Other",
      emoji: "📦",
      color: "#94a3b8",
    }
  );
}

/* ---------- PAYMENT METHODS ---------- */

export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank"];

export const QUICK_ADD = [
  { name: "Tea", emoji: "☕", amount: 20, category: "Food" },
  { name: "Food", emoji: "🍔", amount: 150, category: "Food" },
  { name: "Bus", emoji: "🚌", amount: 30, category: "Travel" },
  { name: "Auto", emoji: "🛺", amount: 80, category: "Travel" },
  { name: "Snacks", emoji: "🍿", amount: 50, category: "Food" },
];

/* ---------- LIVE DATA HOOK ---------- */

// Live list from a Firestore collection (updates when it changes).
export function useMoneyCollection(collectionName) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe = () => {};
    try {
      unsubscribe = subscribeToFirestoreCollection(
        collectionName,
        (list) => {
          setItems(Array.isArray(list) ? list : []);
          setLoading(false);
        },
        () => setLoading(false)
      );
    } catch (error) {
      console.error(`Could not load ${collectionName}:`, error);
      setLoading(false);
    }
    return () => unsubscribe();
  }, [collectionName]);

  return [items, loading];
}

export function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveMoneyItem(collectionName, item) {
  const id = item.id || newId();
  const record = { ...item, id, updatedAt: new Date().toISOString() };
  await saveItemToFirestore(collectionName, id, record);
  window.dispatchEvent(new Event(FINANCE_EVENT));
  return record;
}

export async function deleteMoneyItem(collectionName, id) {
  await deleteItemFromFirestore(collectionName, id);
  window.dispatchEvent(new Event(FINANCE_EVENT));
}

/* ---------- MONTH HELPERS ---------- */

export const monthKeyOf = (date = new Date()) => getLocalDateKey(date).slice(0, 7);

export function inMonth(item, monthKey) {
  return Boolean(item?.date) && String(item.date).startsWith(monthKey);
}

export const sumAmounts = (list) =>
  list.reduce((total, item) => total + (Number(item.amount) || 0), 0);

// Where the money went: categories sorted biggest first, with share %.
export function spendingByCategory(expenses, categories) {
  const totals = new Map();
  for (const item of expenses) {
    const key = item.category || "Other";
    totals.set(key, (totals.get(key) || 0) + (Number(item.amount) || 0));
  }
  const total = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([name, amount]) => ({
      ...categoryMeta(name, categories),
      name,
      amount,
      percent: total ? (amount / total) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

/* ---------- CREDIT CARDS ---------- */

export const CARD_NETWORKS = ["Visa", "Mastercard", "RuPay", "Amex"];

export const CARD_COLORS = [
  { id: "red", label: "Spider red", value: "linear-gradient(135deg, #b91c1c 0%, #450a0a 100%)" },
  { id: "blue", label: "Deep blue", value: "linear-gradient(135deg, #1d4ed8 0%, #0b1f4b 100%)" },
  { id: "black", label: "Black metal", value: "linear-gradient(135deg, #3f3f46 0%, #09090b 100%)" },
  { id: "gold", label: "Gold", value: "linear-gradient(135deg, #ca8a04 0%, #422006 100%)" },
  { id: "purple", label: "Purple", value: "linear-gradient(135deg, #7c3aed 0%, #2e1065 100%)" },
  { id: "green", label: "Emerald", value: "linear-gradient(135deg, #059669 0%, #022c22 100%)" },
  { id: "pink", label: "Rose", value: "linear-gradient(135deg, #db2777 0%, #500724 100%)" },
  { id: "silver", label: "Silver", value: "linear-gradient(135deg, #94a3b8 0%, #1e293b 100%)" },
];

export const cardColor = (id) => (CARD_COLORS.find((c) => c.id === id) || CARD_COLORS[0]).value;

// Only the last 4 digits are kept — never a full number, CVV or expiry.
export const cleanLast4 = (value) => String(value || "").replace(/\D/g, "").slice(-4);

export const cardLabel = (card) => `${card.name || card.bank || "Card"} •${card.last4 || "----"}`;

// Next date (today or later) that falls on the given day of the month.
export function nextDayOfMonth(day, from = new Date()) {
  const d = Math.min(Math.max(Number(day) || 1, 1), 31);
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let i = 0; i < 2; i += 1) {
    const year = start.getFullYear();
    const month = start.getMonth() + i;
    const last = new Date(year, month + 1, 0).getDate();
    const candidate = new Date(year, month, Math.min(d, last));
    if (candidate >= start) return candidate;
  }
  return start;
}

export function daysUntil(date, from = new Date()) {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((b - a) / 86400000);
}

function clampDate(year, month, day) {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(Math.max(Number(day) || 1, 1), last));
}

// Most recent bill date that is today or earlier.
export function lastBillDate(card, from = new Date()) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const thisMonth = clampDate(today.getFullYear(), today.getMonth(), card.billDay);
  return thisMonth <= today ? thisMonth : clampDate(today.getFullYear(), today.getMonth() - 1, card.billDay);
}

// Due date for a given bill date (due day may fall in the next month).
export function dueDateForBill(card, billDate) {
  const sameMonth = (Number(card.dueDay) || 1) > (Number(card.billDay) || 1);
  return clampDate(billDate.getFullYear(), billDate.getMonth() + (sameMonth ? 0 : 1), card.dueDay);
}

// The bill you need to pay next: the current one if not yet past due, else the next one.
export function nextDueDate(card, from = new Date()) {
  const current = dueDateForBill(card, lastBillDate(card, from));
  if (daysUntil(current, from) >= 0) return current;
  const tomorrow = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1);
  return dueDateForBill(card, nextDayOfMonth(card.billDay, tomorrow));
}

// Used / left on a card, from expenses paid with it minus bills you paid.
export function cardUsage(card, expenses = [], payments = []) {
  const spent = sumAmounts(expenses.filter((e) => e.cardId === card.id));
  const paid = sumAmounts(payments.filter((p) => p.cardId === card.id));
  const used = Math.max(0, spent - paid);
  const limit = Number(card.limit) || 0;
  const left = Math.max(0, limit - used);
  const percent = limit ? Math.min(100, (used / limit) * 100) : 0;
  return { spent, paid, used, limit, left, percent };
}

export const usageLevel = (percent) => (percent >= 100 ? "over" : percent >= 80 ? "warn" : "ok");

/* ---------- CSV REPORT ---------- */

export function downloadCsv(filename, rows) {
  const escape = (value) => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = rows.map((row) => row.map(escape).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// 1 → "1st", 22 → "22nd"
export function ordinal(value) {
  const n = Number(value);
  if (!n) return "--";
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
}

export const shortDate = (date) =>
  date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
