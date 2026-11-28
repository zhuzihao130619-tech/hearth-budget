/* Hearth — data layer.
 * Owns the demo seed, localStorage persistence, and the small helpers
 * every page uses (money formatting, per-month summaries, categories).
 * Nothing here touches the network.
 */
'use strict';

(function () {
  var STORAGE_KEY = 'hearth-budget-v1';

  var CATEGORIES = [
    { id: 'housing', name: 'Housing', color: '#8a5a2b' },
    { id: 'groceries', name: 'Groceries', color: '#2e7d4f' },
    { id: 'transport', name: 'Transport', color: '#2563eb' },
    { id: 'utilities', name: 'Utilities', color: '#d97706' },
    { id: 'dining', name: 'Dining Out', color: '#dc2626' },
    { id: 'entertainment', name: 'Entertainment', color: '#7c3aed' },
    { id: 'health', name: 'Health', color: '#0891b2' },
    { id: 'clothing', name: 'Clothing', color: '#db2777' },
    { id: 'personal', name: 'Personal', color: '#65a30d' },
    { id: 'savings', name: 'Savings', color: '#0f766e' }
  ];

  var ACCOUNTS = ['Checking', 'Savings', 'Cash'];

  /* Monthly budget targets (US dollars). Savings is a target, not spending. */
  var BUDGETS = {
    housing: 1450, groceries: 650, transport: 320, utilities: 240,
    dining: 300, entertainment: 180, health: 200, clothing: 150,
    personal: 120, savings: 800
  };

  /* 50/30/20 plan: which budget categories count as Needs, Wants, Savings. */
  var PLAN_GROUPS = [
    { id: 'needs', name: 'Needs', targetPct: 50, cats: ['housing', 'groceries', 'transport', 'utilities', 'health'] },
    { id: 'wants', name: 'Wants', targetPct: 30, cats: ['dining', 'entertainment', 'clothing', 'personal'] },
    { id: 'savings', name: 'Savings', targetPct: 20, cats: ['savings'] }
  ];

  /* Recurring bills for the Hart household. `match` ties a bill to the
   * transaction that pays it, so the paid/due status comes from the ledger
   * itself instead of a second source of truth. Amounts are the usual
   * monthly amounts (November 2026 figures). */
  var BILLS = [
    { name: 'Rent — Maple Street apartment', amount: 1450.00, frequency: 'Monthly', day: 1, match: 'Rent' },
    { name: 'Electric bill — City Power', amount: 86.30, frequency: 'Monthly', day: 4, match: 'Electric bill' },
    { name: 'Internet — FiberLink', amount: 65.00, frequency: 'Monthly', day: 6, match: 'Internet' },
    { name: 'Streaming subscription', amount: 15.99, frequency: 'Monthly', day: 6, match: 'Streaming' },
    { name: 'Gym membership', amount: 45.00, frequency: 'Monthly', day: 12, match: 'Gym' },
    { name: 'Mobile phone', amount: 55.00, frequency: 'Monthly', day: 20, match: 'Mobile phone' }
  ];

  /* Savings goals. Saved-to-date is demo progress, not derived from the
   * ledger — a goal is a target the household is working toward. */
  var GOALS = [
    { name: 'Emergency fund', saved: 6400, target: 10000 },
    { name: 'Rainy Day Fund', saved: 1200, target: 2000 },
    { name: 'New car fund', saved: 850, target: 5000 }
  ];

  /* Seed rows: [date, description, category, type, amount, account]
   * type: 'income' | 'expense' | 'saving'. The Hart household, Oct–Nov 2026. */
  var SEED_ROWS = [
    /* --- October 2026 --- */
    ['2026-10-01', 'Alex Hart — salary', 'income', 'income', 3850.00, 'Checking'],
    ['2026-10-01', 'Rent — Maple Street apartment', 'housing', 'expense', 1450.00, 'Checking'],
    ['2026-10-01', 'Transfer to savings', 'savings', 'saving', 800.00, 'Savings'],
    ['2026-10-02', 'Lunch at Noodle House', 'dining', 'expense', 16.75, 'Cash'],
    ['2026-10-03', 'Whole Foods Market', 'groceries', 'expense', 98.40, 'Checking'],
    ['2026-10-04', 'Electric bill — City Power', 'utilities', 'expense', 79.60, 'Checking'],
    ['2026-10-05', 'Shell gas', 'transport', 'expense', 36.80, 'Checking'],
    ['2026-10-06', 'Internet — FiberLink', 'utilities', 'expense', 65.00, 'Checking'],
    ['2026-10-06', 'Haircut', 'personal', 'expense', 28.00, 'Cash'],
    ['2026-10-07', 'Streaming subscription', 'entertainment', 'expense', 15.99, 'Checking'],
    ['2026-10-08', 'Monthly metro pass', 'transport', 'expense', 96.00, 'Checking'],
    ['2026-10-09', 'Dinner at Osteria Verde', 'dining', 'expense', 58.40, 'Checking'],
    ['2026-10-10', "Trader Joe's", 'groceries', 'expense', 121.60, 'Checking'],
    ['2026-10-11', 'Water bill', 'utilities', 'expense', 38.20, 'Checking'],
    ['2026-10-12', 'Pharmacy — cold medicine', 'health', 'expense', 22.15, 'Checking'],
    ['2026-10-13', 'Movie night', 'entertainment', 'expense', 24.00, 'Checking'],
    ['2026-10-14', 'New running shoes', 'clothing', 'expense', 86.00, 'Checking'],
    ['2026-10-15', 'Jordan Hart — salary', 'income', 'income', 2600.00, 'Checking'],
    ['2026-10-16', 'Takeout — Thai', 'dining', 'expense', 29.90, 'Checking'],
    ['2026-10-17', 'Whole Foods Market', 'groceries', 'expense', 105.25, 'Checking'],
    ['2026-10-18', 'Gym membership', 'health', 'expense', 45.00, 'Checking'],
    ['2026-10-19', 'Chevron gas', 'transport', 'expense', 39.40, 'Checking'],
    ['2026-10-20', 'Mobile phone', 'utilities', 'expense', 55.00, 'Checking'],
    ['2026-10-21', 'Birthday gift for Dad', 'personal', 'expense', 45.00, 'Checking'],
    ['2026-10-21', 'Savings interest', 'income', 'income', 30.00, 'Savings'],
    ['2026-10-23', 'Dinner at Blue Fin', 'dining', 'expense', 71.20, 'Checking'],
    ['2026-10-24', "Trader Joe's", 'groceries', 'expense', 88.90, 'Checking'],
    ['2026-10-25', 'Board game night', 'entertainment', 'expense', 42.00, 'Cash'],
    ['2026-10-26', 'Winter jacket', 'clothing', 'expense', 124.00, 'Checking'],
    ['2026-10-28', 'Saturday farmers market', 'groceries', 'expense', 47.50, 'Cash'],
    ['2026-10-30', 'Lunch at Banh Mi shop', 'dining', 'expense', 19.85, 'Cash'],
    /* --- November 2026 --- */
    ['2026-11-01', 'Alex Hart — salary', 'income', 'income', 3850.00, 'Checking'],
    ['2026-11-01', 'Rent — Maple Street apartment', 'housing', 'expense', 1450.00, 'Checking'],
    ['2026-11-01', 'Transfer to savings', 'savings', 'saving', 800.00, 'Savings'],
    ['2026-11-02', 'Whole Foods Market', 'groceries', 'expense', 86.40, 'Checking'],
    ['2026-11-02', 'Lunch at Noodle House', 'dining', 'expense', 18.50, 'Cash'],
    ['2026-11-03', 'Shell gas', 'transport', 'expense', 38.00, 'Checking'],
    ['2026-11-04', 'Electric bill — City Power', 'utilities', 'expense', 86.30, 'Checking'],
    ['2026-11-05', 'Saturday farmers market', 'groceries', 'expense', 42.10, 'Cash'],
    ['2026-11-05', 'Pharmacy — vitamins', 'health', 'expense', 28.40, 'Checking'],
    ['2026-11-06', 'Internet — FiberLink', 'utilities', 'expense', 65.00, 'Checking'],
    ['2026-11-06', 'Streaming subscription', 'entertainment', 'expense', 15.99, 'Checking'],
    ['2026-11-07', 'Monthly metro pass', 'transport', 'expense', 96.00, 'Checking'],
    ['2026-11-07', 'Dinner at Osteria Verde', 'dining', 'expense', 64.00, 'Checking'],
    ['2026-11-08', 'Whole Foods Market', 'groceries', 'expense', 112.75, 'Checking'],
    ['2026-11-08', 'Birthday gift for Mom', 'personal', 'expense', 35.00, 'Checking'],
    ['2026-11-09', 'Movie night', 'entertainment', 'expense', 28.00, 'Checking'],
    ['2026-11-10', 'Water bill', 'utilities', 'expense', 42.15, 'Checking'],
    ['2026-11-10', 'Winter coat', 'clothing', 'expense', 129.00, 'Checking'],
    ['2026-11-11', 'Chevron gas', 'transport', 'expense', 34.50, 'Checking'],
    ['2026-11-12', "Trader Joe's", 'groceries', 'expense', 94.20, 'Checking'],
    ['2026-11-12', 'Gym membership', 'health', 'expense', 45.00, 'Checking'],
    ['2026-11-13', 'Lunch with Sam', 'dining', 'expense', 24.75, 'Cash'],
    ['2026-11-14', 'Concert tickets', 'entertainment', 'expense', 120.00, 'Checking'],
    ['2026-11-15', 'Jordan Hart — salary', 'income', 'income', 2650.00, 'Checking'],
    ['2026-11-15', 'Whole Foods Market', 'groceries', 'expense', 78.55, 'Checking'],
    ['2026-11-16', 'Takeout — Thai', 'dining', 'expense', 32.40, 'Checking'],
    ['2026-11-17', 'Haircut', 'personal', 'expense', 28.00, 'Cash'],
    ['2026-11-18', 'Downtown parking', 'transport', 'expense', 18.00, 'Checking'],
    ['2026-11-19', "Trader Joe's", 'groceries', 'expense', 103.30, 'Checking'],
    ['2026-11-19', 'Dentist copay', 'health', 'expense', 60.00, 'Checking'],
    ['2026-11-20', 'Mobile phone', 'utilities', 'expense', 55.00, 'Checking'],
    ['2026-11-20', 'Savings interest', 'income', 'income', 14.20, 'Savings'],
    ['2026-11-21', 'Dinner at Blue Fin', 'dining', 'expense', 78.90, 'Checking'],
    ['2026-11-22', 'Bookstore', 'entertainment', 'expense', 32.50, 'Checking'],
    ['2026-11-23', 'Whole Foods Market', 'groceries', 'expense', 88.90, 'Checking'],
    ['2026-11-24', 'Shell gas', 'transport', 'expense', 41.20, 'Checking'],
    ['2026-11-24', 'Socks and gloves', 'clothing', 'expense', 18.50, 'Checking'],
    ['2026-11-25', 'Coffee and pastry', 'dining', 'expense', 12.60, 'Cash'],
    ['2026-11-26', 'Thanksgiving groceries', 'groceries', 'expense', 61.25, 'Checking'],
    ['2026-11-26', 'Household supplies', 'personal', 'expense', 14.99, 'Checking'],
    ['2026-11-27', 'Rideshare to airport', 'transport', 'expense', 22.40, 'Checking'],
    ['2026-11-27', 'Lunch at Banh Mi shop', 'dining', 'expense', 21.30, 'Cash'],
    ['2026-11-28', 'Thanksgiving brunch', 'dining', 'expense', 58.00, 'Checking']
  ];

  function buildSeed() {
    var tx = SEED_ROWS.map(function (row, i) {
      return {
        id: 't' + (i + 1),
        date: row[0], desc: row[1], category: row[2],
        type: row[3], amount: row[4], account: row[5]
      };
    });
    return { transactions: tx, budgets: Object.assign({}, BUDGETS) };
  }

  var state = null;
  var memoryOnly = false;

  function load() {
    if (state) return state;
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions) && parsed.budgets) {
          state = parsed;
          return state;
        }
      }
    } catch (e) { memoryOnly = true; }
    state = buildSeed();
    save();
    return state;
  }

  function save() {
    if (memoryOnly) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { memoryOnly = true; }
  }

  function monthOf(dateStr) { return dateStr.slice(0, 7); }

  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  function monthLabel(monthId) {
    var parts = monthId.split('-');
    return MONTH_NAMES[Number(parts[1]) - 1] + ' ' + parts[0];
  }

  var moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  function fmt(n) { return moneyFmt.format(n); }

  function fmtDate(dateStr) {
    var parts = dateStr.split('-');
    return MONTH_NAMES[Number(parts[1]) - 1].slice(0, 3) + ' ' + Number(parts[2]) + ', ' + parts[0];
  }

  function categoryById(id) {
    if (id === 'income') return { id: 'income', name: 'Income', color: '#14532d' };
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return { id: id, name: id, color: '#6b7280' };
  }

  function months() {
    load();
    var seen = {};
    state.transactions.forEach(function (t) { seen[monthOf(t.date)] = true; });
    return Object.keys(seen).sort();
  }

  function transactionsFor(monthId) {
    load();
    return state.transactions
      .filter(function (t) { return monthOf(t.date) === monthId; })
      .sort(function (a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); });
  }

  function summary(monthId) {
    var list = transactionsFor(monthId);
    var s = { income: 0, expenses: 0, savings: 0, balance: 0, savingsRate: 0, byCategory: {} };
    CATEGORIES.forEach(function (c) { s.byCategory[c.id] = 0; });
    list.forEach(function (t) {
      if (t.type === 'income') s.income += t.amount;
      else if (t.type === 'saving') s.savings += t.amount;
      else {
        s.expenses += t.amount;
        s.byCategory[t.category] = (s.byCategory[t.category] || 0) + t.amount;
      }
    });
    s.balance = s.income - s.expenses - s.savings;
    s.savingsRate = s.income > 0 ? (s.savings / s.income) * 100 : 0;
    return s;
  }

  function addTransaction(tx) {
    load();
    tx.id = 't' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    state.transactions.push(tx);
    save();
    return tx;
  }

  function updateTransaction(id, patch) {
    load();
    for (var i = 0; i < state.transactions.length; i++) {
      if (state.transactions[i].id === id) {
        Object.assign(state.transactions[i], patch);
        save();
        return state.transactions[i];
      }
    }
    return null;
  }

  function deleteTransaction(id) {
    load();
    state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
    save();
  }

  function resetToSeed() {
    state = buildSeed();
    save();
  }

  function getBudgets() { load(); return Object.assign({}, state.budgets); }

  function setBudget(catId, amount) {
    load();
    state.budgets[catId] = amount;
    save();
  }

  function daysInMonth(monthId) {
    var parts = monthId.split('-');
    return new Date(Number(parts[0]), Number(parts[1]), 0).getDate();
  }

  /* 50/30/20 split for a month, computed from the same summary the other
   * pages use. Each group carries its actual spend, its target in dollars,
   * the over/under difference, and a per-category breakdown. */
  function planGroups(monthId) {
    var s = summary(monthId);
    return PLAN_GROUPS.map(function (g) {
      var actual = 0;
      var detail = g.cats.map(function (catId) {
        var val = catId === 'savings' ? s.savings : (s.byCategory[catId] || 0);
        actual += val;
        return { cat: categoryById(catId), amount: val };
      });
      var target = s.income * g.targetPct / 100;
      return {
        id: g.id, name: g.name, targetPct: g.targetPct,
        actual: actual, target: target, diff: actual - target,
        pctOfIncome: s.income > 0 ? actual / s.income * 100 : 0,
        detail: detail
      };
    });
  }

  /* Recurring bills with a paid/due status for the given month (paid when
   * the ledger holds a matching payment) and the next due date, which is
   * the same day of the following month. Sorted by due day. */
  function billsFor(monthId) {
    var list = transactionsFor(monthId);
    var parts = monthId.split('-');
    var year = Number(parts[0]), mon = Number(parts[1]);
    var next = mon === 12 ? { y: year + 1, m: 1 } : { y: year, m: mon + 1 };
    return BILLS.map(function (b) {
      var paid = list.some(function (t) { return t.desc.indexOf(b.match) !== -1; });
      var due = next.y + '-' + String(next.m).padStart(2, '0') + '-' +
        String(b.day).padStart(2, '0');
      return {
        name: b.name, amount: b.amount, frequency: b.frequency,
        day: b.day, paid: paid, nextDue: due
      };
    }).sort(function (a, b) { return a.day - b.day; });
  }

  /* Cumulative spending by day against the ideal linear pace: the month's
   * planned spending (all budgets except savings) spread evenly over the
   * month. `lastDay` is the last day that actually has spending. */
  function spendingPace(monthId) {
    var days = daysInMonth(monthId);
    var budgets = getBudgets();
    var planned = 0;
    Object.keys(budgets).forEach(function (k) { if (k !== 'savings') planned += budgets[k] || 0; });
    var byDay = {};
    transactionsFor(monthId).forEach(function (t) {
      if (t.type !== 'expense') return;
      var d = Number(t.date.slice(8, 10));
      byDay[d] = (byDay[d] || 0) + t.amount;
    });
    var actual = [], cum = 0, lastDay = 0;
    for (var d = 1; d <= days; d++) {
      cum += byDay[d] || 0;
      if (byDay[d]) lastDay = d;
      actual.push({ day: d, cum: Math.round(cum * 100) / 100 });
    }
    return { days: days, planned: planned, actual: actual, lastDay: lastDay };
  }

  window.HearthData = {
    categories: CATEGORIES,
    accounts: ACCOUNTS,
    load: load,
    months: months,
    monthLabel: monthLabel,
    monthOf: monthOf,
    transactionsFor: transactionsFor,
    allTransactions: function () {
      load();
      return state.transactions.slice().sort(function (a, b) {
        return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
      });
    },
    summary: summary,
    addTransaction: addTransaction,
    updateTransaction: updateTransaction,
    deleteTransaction: deleteTransaction,
    resetToSeed: resetToSeed,
    getBudgets: getBudgets,
    setBudget: setBudget,
    goals: GOALS,
    daysInMonth: daysInMonth,
    planGroups: planGroups,
    billsFor: billsFor,
    spendingPace: spendingPace,
    categoryById: categoryById,
    fmt: fmt,
    fmtDate: fmtDate
  };
})();
