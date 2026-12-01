import {
  buildDemoDataset,
  createDefaultSettings,
  DEFAULT_CATEGORIES,
} from '../data/demoData';
import {clampNonNegative} from '../lib/format';
import type {
  AppSettings,
  Category,
  Debt,
  DebtPayment,
  Expense,
} from '../types/finance';

const DB_NAME = 'khataflow-db';
export const CURRENT_SCHEMA_VERSION = 1;

const STORES = {
  debts: 'debts',
  payments: 'debtPayments',
  expenses: 'expenses',
  categories: 'categories',
  settings: 'settings',
} as const;

type MigrationFn = (db: IDBDatabase, tx: IDBTransaction) => void;

const MIGRATIONS: Record<number, MigrationFn> = {
  1: (db) => {
    if (!db.objectStoreNames.contains(STORES.debts)) {
      db.createObjectStore(STORES.debts, {keyPath: 'id'});
    }
    if (!db.objectStoreNames.contains(STORES.payments)) {
      const store = db.createObjectStore(STORES.payments, {keyPath: 'id'});
      store.createIndex('byDebtId', 'debtId', {unique: false});
    }
    if (!db.objectStoreNames.contains(STORES.expenses)) {
      const store = db.createObjectStore(STORES.expenses, {keyPath: 'id'});
      store.createIndex('byDate', 'date', {unique: false});
    }
    if (!db.objectStoreNames.contains(STORES.categories)) {
      db.createObjectStore(STORES.categories, {keyPath: 'id'});
    }
    if (!db.objectStoreNames.contains(STORES.settings)) {
      db.createObjectStore(STORES.settings, {keyPath: 'id'});
    }
  },
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, CURRENT_SCHEMA_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction;
      if (!tx) return;
      const oldVersion = event.oldVersion || 0;
      for (let v = oldVersion + 1; v <= CURRENT_SCHEMA_VERSION; v++) {
        const migrate = MIGRATIONS[v];
        if (migrate) migrate(db, tx);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Unable to open IndexedDB'));
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () =>
      reject(req.error ?? new Error(`Failed reading ${storeName}`));
  });
}

function getByKey<T>(
  db: IDBDatabase,
  storeName: string,
  key: string,
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () =>
      reject(req.error ?? new Error(`Failed reading key from ${storeName}`));
  });
}

function putItem<T>(
  db: IDBDatabase,
  storeName: string,
  item: T,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error(`Failed writing to ${storeName}`));
  });
}

function deleteByKey(
  db: IDBDatabase,
  storeName: string,
  key: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error(`Failed deleting from ${storeName}`));
  });
}

export interface SnapshotState {
  debts: Debt[];
  payments: DebtPayment[];
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
}

export async function loadAllData(): Promise<SnapshotState> {
  const db = await openDatabase();
  try {
    const [debts, payments, expenses, rawCategories, rawSettings] =
      await Promise.all([
        getAllFromStore<Debt>(db, STORES.debts),
        getAllFromStore<DebtPayment>(db, STORES.payments),
        getAllFromStore<Expense>(db, STORES.expenses),
        getAllFromStore<Category>(db, STORES.categories),
        getByKey<AppSettings>(db, STORES.settings, 'primary'),
      ]);

    let categories = rawCategories;
    if (categories.length === 0) {
      categories = DEFAULT_CATEGORIES.map((c) => ({...c}));
      const tx = db.transaction(STORES.categories, 'readwrite');
      const store = tx.objectStore(STORES.categories);
      for (const c of categories) store.put(c);
      await new Promise<void>((res, rej) => {
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    }

    const settings = rawSettings
      ? {...createDefaultSettings(), ...rawSettings, schemaVersion: CURRENT_SCHEMA_VERSION}
      : createDefaultSettings();

    if (!rawSettings) {
      await putItem(db, STORES.settings, settings);
    }

    payments.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    expenses.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    debts.sort((a, b) => a.customOrder - b.customOrder);

    return {debts, payments, expenses, categories, settings};
  } finally {
    db.close();
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDatabase();
  try {
    await putItem(db, STORES.settings, {
      ...settings,
      id: 'primary',
      schemaVersion: CURRENT_SCHEMA_VERSION,
    });
  } finally {
    db.close();
  }
}

export async function saveDebt(debt: Debt): Promise<void> {
  const db = await openDatabase();
  try {
    await putItem(db, STORES.debts, debt);
  } finally {
    db.close();
  }
}

export async function saveDebtOrders(debts: Debt[]): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORES.debts, 'readwrite');
    const store = tx.objectStore(STORES.debts);
    for (const d of debts) store.put(d);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteDebt(debtId: string): Promise<void> {
  const db = await openDatabase();
  try {
    await deleteByKey(db, STORES.debts, debtId);
  } finally {
    db.close();
  }
}

export async function recordDebtPaymentAndSync(params: {
  debtId: string;
  amount: number;
  date: string;
  note: string;
  isLumpSum: boolean;
}): Promise<{updatedDebt: Debt; payment: DebtPayment} | null> {
  const db = await openDatabase();
  try {
    const existing = await getByKey<Debt>(db, STORES.debts, params.debtId);
    if (!existing) return null;

    const paymentAmt = clampNonNegative(params.amount);
    if (paymentAmt <= 0) return null;

    const nowISO = new Date().toISOString();
    const newBalance = Math.max(
      0,
      Math.round((existing.balance - paymentAmt) * 100) / 100,
    );
    const newOverdue = Math.max(
      0,
      Math.round((existing.overdueAmount - paymentAmt) * 100) / 100,
    );

    const updatedDebt: Debt = {
      ...existing,
      balance: newBalance,
      overdueAmount: newOverdue,
      updatedAt: nowISO,
    };

    const payment: DebtPayment = {
      id: `pay-${crypto.randomUUID()}`,
      debtId: existing.id,
      debtNickname: existing.nickname,
      amount: paymentAmt,
      date: params.date,
      note: params.note.trim(),
      isLumpSum: params.isLumpSum,
      balanceAfter: newBalance,
      createdAt: nowISO,
    };

    const tx = db.transaction([STORES.debts, STORES.payments], 'readwrite');
    tx.objectStore(STORES.debts).put(updatedDebt);
    tx.objectStore(STORES.payments).put(payment);

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return {updatedDebt, payment};
  } finally {
    db.close();
  }
}

export async function saveExpenseWithCardSync(
  nextExpense: Expense,
  previousExpense?: Expense,
): Promise<void> {
  const db = await openDatabase();
  try {
    const debts = await getAllFromStore<Debt>(db, STORES.debts);
    const debtMap = new Map(debts.map((d) => [d.id, {...d}]));
    const nowISO = new Date().toISOString();

    // Reverse previous credit card charge if editing an existing expense
    if (
      previousExpense &&
      previousExpense.paymentMode === 'credit_card' &&
      previousExpense.linkedDebtId
    ) {
      const prevDebt = debtMap.get(previousExpense.linkedDebtId);
      if (prevDebt) {
        prevDebt.balance = Math.max(
          0,
          Math.round((prevDebt.balance - previousExpense.amount) * 100) / 100,
        );
        prevDebt.updatedAt = nowISO;
      }
    }

    // Apply new credit card charge if payment mode is credit_card
    if (nextExpense.paymentMode === 'credit_card' && nextExpense.linkedDebtId) {
      const targetDebt = debtMap.get(nextExpense.linkedDebtId);
      if (targetDebt) {
        targetDebt.balance =
          Math.round((targetDebt.balance + nextExpense.amount) * 100) / 100;
        targetDebt.initialBalance = Math.max(
          targetDebt.initialBalance,
          targetDebt.balance,
        );
        targetDebt.updatedAt = nowISO;
      }
    }

    const tx = db.transaction([STORES.expenses, STORES.debts], 'readwrite');
    tx.objectStore(STORES.expenses).put(nextExpense);
    const debtStore = tx.objectStore(STORES.debts);
    for (const d of debtMap.values()) {
      debtStore.put(d);
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteExpenseWithCardSync(
  expense: Expense,
): Promise<void> {
  const db = await openDatabase();
  try {
    let updatedDebt: Debt | null = null;
    if (expense.paymentMode === 'credit_card' && expense.linkedDebtId) {
      const card = await getByKey<Debt>(db, STORES.debts, expense.linkedDebtId);
      if (card) {
        updatedDebt = {
          ...card,
          balance: Math.max(
            0,
            Math.round((card.balance - expense.amount) * 100) / 100,
          ),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    const tx = db.transaction([STORES.expenses, STORES.debts], 'readwrite');
    tx.objectStore(STORES.expenses).delete(expense.id);
    if (updatedDebt) {
      tx.objectStore(STORES.debts).put(updatedDebt);
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function saveCategory(category: Category): Promise<void> {
  const db = await openDatabase();
  try {
    await putItem(db, STORES.categories, category);
  } finally {
    db.close();
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const db = await openDatabase();
  try {
    await deleteByKey(db, STORES.categories, categoryId);
  } finally {
    db.close();
  }
}

export async function loadDemoDatasetIntoDB(): Promise<SnapshotState> {
  const demo = buildDemoDataset();
  const db = await openDatabase();
  try {
    const tx = db.transaction(
      [
        STORES.debts,
        STORES.payments,
        STORES.expenses,
        STORES.categories,
        STORES.settings,
      ],
      'readwrite',
    );
    for (const storeName of Object.values(STORES)) {
      tx.objectStore(storeName).clear();
    }
    for (const d of demo.debts) tx.objectStore(STORES.debts).put(d);
    for (const p of demo.payments) tx.objectStore(STORES.payments).put(p);
    for (const e of demo.expenses) tx.objectStore(STORES.expenses).put(e);
    for (const c of demo.categories) tx.objectStore(STORES.categories).put(c);
    tx.objectStore(STORES.settings).put(demo.settings);

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return demo;
  } finally {
    db.close();
  }
}

export async function startFreshLedgerInDB(): Promise<SnapshotState> {
  const freshSettings = createDefaultSettings({
    onboarded: true,
    isDemoMode: false,
  });
  const categories = DEFAULT_CATEGORIES.map((c) => ({...c}));
  const db = await openDatabase();
  try {
    const tx = db.transaction(
      [
        STORES.debts,
        STORES.payments,
        STORES.expenses,
        STORES.categories,
        STORES.settings,
      ],
      'readwrite',
    );
    for (const storeName of Object.values(STORES)) {
      tx.objectStore(storeName).clear();
    }
    for (const c of categories) tx.objectStore(STORES.categories).put(c);
    tx.objectStore(STORES.settings).put(freshSettings);

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return {
      debts: [],
      payments: [],
      expenses: [],
      categories,
      settings: freshSettings,
    };
  } finally {
    db.close();
  }
}

export async function wipeAllDataFromDB(): Promise<SnapshotState> {
  const resetSettings = createDefaultSettings({
    onboarded: false,
    isDemoMode: false,
  });
  const categories = DEFAULT_CATEGORIES.map((c) => ({...c}));
  const db = await openDatabase();
  try {
    const tx = db.transaction(
      [
        STORES.debts,
        STORES.payments,
        STORES.expenses,
        STORES.categories,
        STORES.settings,
      ],
      'readwrite',
    );
    for (const storeName of Object.values(STORES)) {
      tx.objectStore(storeName).clear();
    }
    for (const c of categories) tx.objectStore(STORES.categories).put(c);
    tx.objectStore(STORES.settings).put(resetSettings);

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return {
      debts: [],
      payments: [],
      expenses: [],
      categories,
      settings: resetSettings,
    };
  } finally {
    db.close();
  }
}
