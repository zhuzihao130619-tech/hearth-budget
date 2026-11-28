/* Hearth — views.
 * Renders the four pages (dashboard, transactions, budgets, reports) into
 * <main> and wires up every control. All state lives in HearthData.
 */
'use strict';

(function () {
  var D = window.HearthData;
  var C = window.HearthCharts;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function monthShort(monthId) {
    var parts = monthId.split('-');
    var names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[Number(parts[1]) - 1] + ' ' + parts[0];
  }

  function catOptions(selected) {
    var html = '<option value="income">Income</option>';
    D.categories.forEach(function (c) {
      html += '<option value="' + c.id + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    });
    return html;
  }

  function accountOptions(selected) {
    return D.accounts.map(function (a) {
      return '<option' + (a === selected ? ' selected' : '') + '>' + esc(a) + '</option>';
    }).join('');
  }

  function summaryCards(monthId) {
    var s = D.summary(monthId);
    var spentPct = s.income > 0 ? (s.expenses / s.income * 100) : 0;
    var leftPct = s.income > 0 ? (s.balance / s.income * 100) : 0;
    return '<section class="summary" aria-label="Monthly summary">' +
      '<div class="stat"><p class="label">Income</p>' +
      '<p class="value pos">' + D.fmt(s.income) + '</p>' +
      '<p class="sub">Money in, ' + esc(D.monthLabel(monthId)) + '</p></div>' +
      '<div class="stat"><p class="label">Expenses</p>' +
      '<p class="value">' + D.fmt(s.expenses) + '</p>' +
      '<p class="sub">' + spentPct.toFixed(0) + '% of income spent</p></div>' +
      '<div class="stat"><p class="label">To savings</p>' +
      '<p class="value">' + D.fmt(s.savings) + '</p>' +
      '<p class="sub">' + s.savingsRate.toFixed(1) + '% of income saved</p></div>' +
      '<div class="stat hero"><p class="label">Left to spend</p>' +
      '<p class="value ' + (s.balance < 0 ? 'neg' : 'pos') + '">' + D.fmt(s.balance) + '</p>' +
      '<p class="sub">Safe to spend — ' + leftPct.toFixed(0) + '% of income still unspent</p></div>' +
      '</section>';
  }

  /* One budget card's ratio and its plain-language note, shared by the
   * Budgets page render and the in-place update when a target is edited. */
  function budgetNote(c, spent, budget) {
    var ratio = budget > 0 ? spent / budget : 0;
    var remain = budget - spent;
    var note = c.id === 'savings'
      ? (remain >= 0 ? D.fmt(remain) + ' to go to reach the goal' : D.fmt(-remain) + ' past the goal — nice work')
      : (remain >= 0 ? D.fmt(remain) + ' left' : D.fmt(-remain) + ' over budget');
    return { ratio: ratio, note: note };
  }

  /* Patch the Budgets page in place after a target is edited: the edited
   * card, the top summary bar, and the totals notice. Text and widths only
   * — no nodes are replaced, so a Save click that follows a blur is safe. */
  function patchBudgetSummary(root, monthId) {
    var s = D.summary(monthId);
    var budgets = D.getBudgets();
    var assigned = 0, spent = 0;
    D.categories.forEach(function (c) {
      assigned += budgets[c.id] || 0;
      spent += (c.id === 'savings' ? s.savings : (s.byCategory[c.id] || 0));
    });
    var el;
    if ((el = root.querySelector('#pb-assigned'))) el.textContent = D.fmt(assigned);
    if ((el = root.querySelector('#pb-left'))) el.textContent = D.fmt(s.income - assigned);
    if ((el = root.querySelector('#pb-rate'))) el.textContent = s.savingsRate.toFixed(1) + '%';
    if ((el = root.querySelector('#budget-notice-text'))) {
      el.innerHTML = '<strong>' + D.fmt(spent) + ' of ' + D.fmt(assigned) +
        ' planned.</strong> That is ' + (assigned ? Math.round(spent / assigned * 100) : 0) +
        '% of the month\u2019s plan, savings included.';
    }
  }

  function patchBudgetCard(root, monthId, catId) {
    var s = D.summary(monthId);
    var budgets = D.getBudgets();
    var c = D.categoryById(catId);
    var spent = catId === 'savings' ? s.savings : (s.byCategory[catId] || 0);
    var budget = budgets[catId] || 0;
    var n = budgetNote(c, spent, budget);
    var input = root.querySelector('#bud-' + catId);
    if (!input) return;
    var card = input.closest('.budget-card');
    if (!card) return;
    var pct = card.querySelector('h3 span:last-child');
    if (pct) pct.textContent = Math.round(n.ratio * 100) + '%';
    var line = card.querySelector('.spent-line');
    if (line) {
      line.innerHTML = '<strong>' + D.fmt(spent) + '</strong> of ' + D.fmt(budget) +
        ' planned · ' + n.note;
    }
    var bar = card.querySelector('.bar');
    if (bar) {
      bar.className = 'bar' + (n.ratio > 1 ? ' over' : (n.ratio > 0.85 ? ' warn' : ''));
      var fill = bar.querySelector('span');
      if (fill) fill.style.width = Math.min(100, n.ratio * 100).toFixed(1) + '%';
    }
    card.classList.toggle('over', n.ratio > 1 && catId !== 'savings');
    patchBudgetSummary(root, monthId);
  }

  function budgetRows(monthId, limit) {
    var s = D.summary(monthId);
    var budgets = D.getBudgets();
    var rows = D.categories.filter(function (c) { return c.id !== 'savings'; }).map(function (c) {
      var spent = s.byCategory[c.id] || 0;
      var budget = budgets[c.id] || 0;
      return { cat: c, spent: spent, budget: budget, ratio: budget > 0 ? spent / budget : 0 };
    });
    rows.sort(function (a, b) { return b.ratio - a.ratio; });
    if (limit) rows = rows.slice(0, limit);
    return rows.map(function (r) {
      var cls = r.ratio > 1 ? 'over' : (r.ratio > 0.85 ? 'warn' : '');
      var tag = r.ratio > 1
        ? ' <span class="over-tag">' + D.fmt(r.spent - r.budget) + ' over</span>' : '';
      return '<div class="progress-row"><span><span class="cat-dot" style="background:' + r.cat.color + '"></span>' +
        esc(r.cat.name) + '</span>' +
        '<div class="bar ' + cls + '" role="img" aria-label="' + esc(r.cat.name) + ': ' + D.fmt(r.spent) +
        ' of ' + D.fmt(r.budget) + ' budget"><span style="width:' + Math.min(100, r.ratio * 100).toFixed(1) + '%"></span></div>' +
        '<span class="num">' + D.fmt(r.spent) + ' / ' + D.fmt(r.budget) + tag + '</span></div>';
    }).join('');
  }

  function transactionRows(list) {
    if (!list.length) {
      return '<tr><td colspan="6" class="muted">No transactions match. Try clearing a filter, or add one below.</td></tr>';
    }
    return list.map(function (t) {
      var cat = D.categoryById(t.category);
      var amt, cls;
      if (t.type === 'income') { amt = '+' + D.fmt(t.amount); cls = 'amount-in'; }
      else if (t.type === 'saving') { amt = '→ ' + D.fmt(t.amount); cls = 'amount-in'; }
      else { amt = '−' + D.fmt(t.amount); cls = 'amount-out'; }
      return '<tr><td>' + esc(D.fmtDate(t.date)) + '</td>' +
        '<td>' + esc(t.desc) + '</td>' +
        '<td><span class="cat-dot" style="background:' + cat.color + '"></span>' + esc(cat.name) + '</td>' +
        '<td>' + esc(t.account) + '</td>' +
        '<td class="num ' + cls + '">' + amt + '</td>' +
        '<td class="num"><button type="button" class="btn small secondary" data-edit="' + t.id + '">Edit</button> ' +
        '<button type="button" class="btn small danger" data-delete="' + t.id + '">Delete</button></td></tr>';
    }).join('');
  }

  function addFormHtml(formId, title) {
    return '<form id="' + formId + '" class="card" aria-label="' + esc(title) + '">' +
      '<h2>' + esc(title) + '</h2>' +
      '<input type="hidden" name="editingId" value="">' +
      '<div class="form-row"><div class="field"><label for="' + formId + '-desc">Description</label>' +
      '<input id="' + formId + '-desc" name="desc" type="text" required maxlength="80" placeholder="e.g. Whole Foods Market"></div>' +
      '<div class="field"><label for="' + formId + '-amount">Amount (USD)</label>' +
      '<input id="' + formId + '-amount" name="amount" type="number" required min="0.01" step="0.01" inputmode="decimal" placeholder="0.00"></div></div>' +
      '<div class="form-row-3"><div class="field"><label for="' + formId + '-type">Type</label>' +
      '<select id="' + formId + '-type" name="type"><option value="expense">Expense</option><option value="income">Income</option><option value="saving">Move to savings</option></select></div>' +
      '<div class="field"><label for="' + formId + '-category">Category</label>' +
      '<select id="' + formId + '-category" name="category">' + catOptions('groceries') + '</select></div>' +
      '<div class="field"><label for="' + formId + '-date">Date</label>' +
      '<input id="' + formId + '-date" name="date" type="date" required value="2026-11-28"></div></div>' +
      '<div class="field"><label for="' + formId + '-account">Account</label>' +
      '<select id="' + formId + '-account" name="account">' + accountOptions('Checking') + '</select></div>' +
      '<div class="btn-row"><button type="submit" class="btn">Save transaction</button>' +
      '<button type="button" class="btn secondary" data-cancel-edit hidden>Cancel edit</button>' +
      '<span class="small muted" role="status" data-form-msg></span></div></form>';
  }

  function bindAddForm(root, formId, onSaved) {
    var form = root.querySelector('#' + formId);
    if (!form) return;
    var typeSel = form.querySelector('[name="type"]');
    var catSel = form.querySelector('[name="category"]');
    function syncCategory() {
      if (typeSel.value === 'income') {
        catSel.value = 'income';
        catSel.disabled = true;
      } else if (typeSel.value === 'saving') {
        catSel.value = 'savings';
        catSel.disabled = true;
      } else {
        catSel.disabled = false;
        if (catSel.value === 'income' || catSel.value === 'savings') catSel.value = 'groceries';
      }
    }
    typeSel.addEventListener('change', syncCategory);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var amount = Math.round(parseFloat(data.get('amount')) * 100) / 100;
      if (!amount || amount <= 0) return;
      var editingId = data.get('editingId');
      var tx = {
        desc: String(data.get('desc')).trim(),
        amount: amount,
        type: data.get('type'),
        category: data.get('type') === 'income' ? 'income'
          : (data.get('type') === 'saving' ? 'savings' : data.get('category')),
        date: data.get('date'),
        account: data.get('account')
      };
      if (editingId) D.updateTransaction(editingId, tx);
      else D.addTransaction(tx);
      var msg = form.querySelector('[data-form-msg]');
      if (msg) msg.textContent = editingId ? 'Transaction updated.' : 'Transaction added.';
      form.reset();
      form.querySelector('[name="editingId"]').value = '';
      form.querySelector('[data-cancel-edit]').hidden = true;
      form.querySelector('h2').textContent = form.dataset.title || 'Add a transaction';
      syncCategory();
      if (onSaved) onSaved();
    });
    form.querySelector('[data-cancel-edit]').addEventListener('click', function () {
      form.reset();
      form.querySelector('[name="editingId"]').value = '';
      this.hidden = true;
      form.querySelector('h2').textContent = form.dataset.title || 'Add a transaction';
      syncCategory();
    });
    form.dataset.title = form.querySelector('h2').textContent;
    syncCategory();
  }

  function fillEditForm(form, t) {
    form.querySelector('[name="editingId"]').value = t.id;
    form.querySelector('[name="desc"]').value = t.desc;
    form.querySelector('[name="amount"]').value = t.amount.toFixed(2);
    form.querySelector('[name="type"]').value = t.type;
    form.querySelector('[name="category"]').value = t.category;
    form.querySelector('[name="date"]').value = t.date;
    form.querySelector('[name="account"]').value = t.account;
    form.querySelector('h2').textContent = 'Edit transaction';
    form.querySelector('[data-cancel-edit]').hidden = false;
    var catSel = form.querySelector('[name="category"]');
    catSel.disabled = (t.type !== 'expense');
    form.scrollIntoView({ block: 'start', behavior: 'smooth' });
    form.querySelector('[name="desc"]').focus();
  }

  /* ---------- Dashboard ---------- */
  function renderDashboard(root, monthId) {
    var s = D.summary(monthId);
    var slices = D.categories.filter(function (c) { return c.id !== 'savings'; })
      .map(function (c) {
        return { label: c.name, value: s.byCategory[c.id] || 0, color: c.color };
      })
      .filter(function (x) { return x.value > 0; })
      .sort(function (a, b) { return b.value - a.value; });
    var legend = slices.map(function (x) {
      return '<li><span><span class="cat-dot" style="background:' + x.color + '"></span>' + esc(x.label) + '</span>' +
        '<span class="amt">' + D.fmt(x.value) + ' · ' + (s.expenses ? (x.value / s.expenses * 100).toFixed(0) : 0) + '%</span></li>';
    }).join('');
    var recent = D.transactionsFor(monthId).slice(0, 6);
    var savingsBar = D.getBudgets().savings || 0;
    var bills = D.billsFor(monthId);
    var billsTotal = bills.reduce(function (sum, b) { return sum + b.amount; }, 0);
    var nextMonth = bills.length ? D.monthLabel(bills[0].nextDue.slice(0, 7)) : '';
    var billsHtml = bills.map(function (b) {
      return '<li><span>' + esc(b.name) + '</span>' +
        '<span class="amt">' + D.fmt(b.amount) + ' · due ' + esc(D.fmtDate(b.nextDue)) +
        ' <span class="pill ' + (b.paid ? 'paid' : 'due') + '">' + (b.paid ? 'Paid' : 'Due') + '</span></span></li>';
    }).join('');
    var goalsHtml = D.goals.map(function (g) {
      var pct = Math.round(g.saved / g.target * 100);
      return '<div class="goal-row"><div class="goal-head"><span>' + esc(g.name) + '</span>' +
        '<span>' + D.fmt(g.saved) + ' of ' + D.fmt(g.target) + ' · ' + pct + '%</span></div>' +
        '<div class="bar"><span style="width:' + pct + '%"></span></div></div>';
    }).join('');

    root.innerHTML =
      '<div class="page-head"><h1>Your ' + esc(D.monthLabel(monthId)) + ' money, at a glance</h1>' +
      '<p>What came in, what went out, what is still safe to spend — and how each budget is holding up.</p></div>' +
      summaryCards(monthId) +
      '<div class="grid-2">' +
      '<section class="card"><h2>Where the money went</h2>' +
      '<div class="donut-wrap"><canvas id="donut" width="220" height="220" role="img" aria-label="Donut chart of spending by category"></canvas>' +
      '<ul class="legend">' + legend + '</ul></div>' +
      '<p class="small muted">Total spending ' + D.fmt(s.expenses) + ' — rent is the biggest slice, as usual.</p></section>' +
      '<section class="card"><h2>Budgets to watch</h2>' + budgetRows(monthId, 4) +
      '<p style="margin:14px 0 0"><a href="#/budgets">See all budgets →</a></p></section>' +
      '</div>' +
      '<div class="grid-2">' +
      '<section class="card"><h2>Bills due soon</h2>' +
      '<ul class="bill-list">' + billsHtml + '</ul>' +
      '<p class="small muted">' + bills.length + ' recurring bills · ' + D.fmt(billsTotal) +
      ' due in ' + esc(nextMonth) + '. A bill counts as paid when its payment shows up in this month\u2019s transactions.</p>' +
      '<p style="margin:10px 0 0"><a href="#/bills">See all bills →</a></p></section>' +
      '<section class="card"><h2>Goals in motion</h2>' + goalsHtml +
      '<p class="small muted">Three things the household is saving toward. Progress is updated when money is set aside.</p>' +
      '<p style="margin:10px 0 0"><a href="#/plan">See the 50/30/20 plan →</a></p></section>' +
      '</div>' +
      '<section class="card"><h2>Recent transactions</h2>' +
      '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Account</th><th class="num">Amount</th><th class="num">Actions</th></tr></thead>' +
      '<tbody>' + transactionRows(recent) + '</tbody></table></div>' +
      '<p style="margin:12px 0 0"><a href="#/transactions">See all transactions →</a></p></section>' +
      addFormHtml('quick-add', 'Add a transaction');

    C.drawDonut(root.querySelector('#donut'), slices, D.fmt(s.expenses));
    bindAddForm(root, 'quick-add', function () { window.HearthApp.rerender(); });
    root.querySelectorAll('[data-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (window.confirm('Delete this transaction?')) {
          D.deleteTransaction(btn.dataset.delete);
          window.HearthApp.rerender();
        }
      });
    });
    root.querySelectorAll('[data-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = D.allTransactions().find(function (x) { return x.id === btn.dataset.edit; });
        if (t) fillEditForm(root.querySelector('#quick-add'), t);
      });
    });
  }

  /* ---------- Transactions ---------- */
  var txFilter = { q: '', category: 'all', type: 'all' };

  function renderTransactions(root, monthId) {
    var all = D.transactionsFor(monthId);
    function applyFilter() {
      return all.filter(function (t) {
        if (txFilter.category !== 'all' && t.category !== txFilter.category) return false;
        if (txFilter.type !== 'all' && t.type !== txFilter.type) return false;
        if (txFilter.q) {
          var hay = (t.desc + ' ' + D.categoryById(t.category).name + ' ' + t.account).toLowerCase();
          if (hay.indexOf(txFilter.q.toLowerCase()) === -1) return false;
        }
        return true;
      });
    }
    function renderList() {
      var list = applyFilter();
      var total = list.reduce(function (sum, t) {
        return sum + (t.type === 'income' ? t.amount : -t.amount);
      }, 0);
      var tbody = root.querySelector('#tx-body');
      tbody.innerHTML = transactionRows(list);
      root.querySelector('#tx-count').textContent =
        list.length + ' transaction' + (list.length === 1 ? '' : 's') + ' · net ' + D.fmt(total);
      tbody.querySelectorAll('[data-delete]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (window.confirm('Delete this transaction?')) {
            D.deleteTransaction(btn.dataset.delete);
            renderTransactions(root, monthId);
          }
        });
      });
      tbody.querySelectorAll('[data-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var t = D.allTransactions().find(function (x) { return x.id === btn.dataset.edit; });
          if (t) fillEditForm(root.querySelector('#tx-add'), t);
        });
      });
    }

    var catOpts = '<option value="all">All categories</option>' +
      '<option value="income">Income</option>' +
      D.categories.map(function (c) {
        return '<option value="' + c.id + '"' + (txFilter.category === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>';
      }).join('');

    root.innerHTML =
      '<div class="page-head"><h1>Transactions</h1>' +
      '<p>Every dollar in and out for ' + esc(D.monthLabel(monthId)) + '. Search, filter, edit, or delete — changes save on this device right away.</p></div>' +
      '<section class="card"><h2>Find transactions</h2>' +
      '<div class="filters">' +
      '<div class="field grow"><label for="f-q">Search</label>' +
      '<input id="f-q" type="search" placeholder="e.g. Whole Foods, rent, metro" value="' + esc(txFilter.q) + '"></div>' +
      '<div class="field"><label for="f-cat">Category</label><select id="f-cat">' + catOpts + '</select></div>' +
      '<div class="field"><label for="f-type">Type</label><select id="f-type">' +
      '<option value="all"' + (txFilter.type === 'all' ? ' selected' : '') + '>All types</option>' +
      '<option value="income"' + (txFilter.type === 'income' ? ' selected' : '') + '>Income</option>' +
      '<option value="expense"' + (txFilter.type === 'expense' ? ' selected' : '') + '>Expenses</option>' +
      '<option value="saving"' + (txFilter.type === 'saving' ? ' selected' : '') + '>To savings</option>' +
      '</select></div></div>' +
      '<p class="small muted" id="tx-count" role="status"></p>' +
      '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Account</th><th class="num">Amount</th><th class="num">Actions</th></tr></thead>' +
      '<tbody id="tx-body"></tbody></table></div>' +
      '<div class="btn-row" style="margin-top:14px">' +
      '<button type="button" class="btn secondary" id="export-csv">Download CSV</button>' +
      '<button type="button" class="btn secondary" id="reset-demo">Reset demo data</button>' +
      '</div></section>' +
      addFormHtml('tx-add', 'Add a transaction');

    root.querySelector('#f-q').addEventListener('input', function (e) { txFilter.q = e.target.value; renderList(); });
    root.querySelector('#f-cat').addEventListener('change', function (e) { txFilter.category = e.target.value; renderList(); });
    root.querySelector('#f-type').addEventListener('change', function (e) { txFilter.type = e.target.value; renderList(); });
    root.querySelector('#export-csv').addEventListener('click', function () {
      var list = applyFilter();
      var lines = ['date,description,category,type,amount,account'];
      list.forEach(function (t) {
        var desc = '"' + t.desc.replace(/"/g, '""') + '"';
        lines.push([t.date, desc, D.categoryById(t.category).name, t.type, t.amount.toFixed(2), t.account].join(','));
      });
      var blob = new Blob([lines.join('\n')], { type: 'text/csv' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'hearth-transactions-' + monthId + '.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    root.querySelector('#reset-demo').addEventListener('click', function () {
      if (window.confirm('Reset everything back to the demo data? Your own edits will be lost.')) {
        D.resetToSeed();
        renderTransactions(root, monthId);
      }
    });
    bindAddForm(root, 'tx-add', function () { renderTransactions(root, monthId); });
    renderList();
  }

  /* ---------- Budgets ---------- */
  function renderBudgets(root, monthId) {
    var s = D.summary(monthId);
    var budgets = D.getBudgets();
    var totalBudget = 0, totalSpent = 0;
    D.categories.forEach(function (c) {
      totalBudget += budgets[c.id] || 0;
      totalSpent += (c.id === 'savings' ? s.savings : (s.byCategory[c.id] || 0));
    });
    var leftToAssign = s.income - totalBudget;
    var cards = D.categories.map(function (c) {
      var spent = c.id === 'savings' ? s.savings : (s.byCategory[c.id] || 0);
      var budget = budgets[c.id] || 0;
      var n = budgetNote(c, spent, budget);
      var cls = n.ratio > 1 ? 'over' : (n.ratio > 0.85 ? 'warn' : '');
      return '<article class="budget-card' + (n.ratio > 1 && c.id !== 'savings' ? ' over' : '') + '">' +
        '<h3><span><span class="cat-dot" style="background:' + c.color + '"></span>' + esc(c.name) + '</span>' +
        '<span>' + Math.round(n.ratio * 100) + '%</span></h3>' +
        '<p class="spent-line"><strong>' + D.fmt(spent) + '</strong> of ' + D.fmt(budget) + ' planned · ' + n.note + '</p>' +
        '<div class="bar ' + cls + '" role="img" aria-label="' + esc(c.name) + ': ' + D.fmt(spent) + ' of ' + D.fmt(budget) + '"><span style="width:' + Math.min(100, n.ratio * 100).toFixed(1) + '%"></span></div>' +
        '<div class="edit-row"><label for="bud-' + c.id + '">Monthly budget</label>' +
        '<input id="bud-' + c.id + '" type="number" min="0" step="1" value="' + budget + '" inputmode="decimal">' +
        '<button type="button" class="btn small" data-budget="' + c.id + '">Save</button>' +
        '<span class="small muted" data-budget-msg="' + c.id + '" role="status"></span></div></article>';
    }).join('');

    root.innerHTML =
      '<div class="page-head"><h1>Budgets</h1>' +
      '<p>Set a monthly plan for each category. Hearth compares what you actually spent in ' +
      esc(D.monthLabel(monthId)) + ' against the plan — amber means nearly there, red means over.</p></div>' +
      '<div class="plan-bar" role="group" aria-label="Budget summary">' +
      '<div><p class="pb-label">Take-home</p><p class="pb-value" id="pb-takehome">' + D.fmt(s.income) + '</p></div>' +
      '<div><p class="pb-label">Assigned</p><p class="pb-value" id="pb-assigned">' + D.fmt(totalBudget) + '</p></div>' +
      '<div><p class="pb-label">Left to assign</p><p class="pb-value" id="pb-left">' + D.fmt(leftToAssign) + '</p></div>' +
      '<div><p class="pb-label">Savings rate</p><p class="pb-value" id="pb-rate">' + s.savingsRate.toFixed(1) + '%</p></div></div>' +
      '<div class="notice"><p id="budget-notice-text"><strong>' + D.fmt(totalSpent) + ' of ' + D.fmt(totalBudget) +
      ' planned.</strong> That is ' + (totalBudget ? Math.round(totalSpent / totalBudget * 100) : 0) +
      '% of the month\u2019s plan, savings included.</p></div>' +
      '<div class="budget-grid">' + cards + '</div>';

    /* Editing a target saves as soon as the field is left (change), and the
     * card updates in place; the Save button does the same plus a full
     * refresh. Saving never replaces nodes, so a Save click that follows
     * the blur is never aimed at a detached button. */
    root.querySelectorAll('.budget-card input[type="number"]').forEach(function (input) {
      input.addEventListener('change', function () {
        var catId = input.id.replace(/^bud-/, '');
        var val = Math.max(0, Math.round(parseFloat(input.value) || 0));
        D.setBudget(catId, val);
        input.value = val;
        var msg = root.querySelector('[data-budget-msg="' + catId + '"]');
        if (msg) msg.textContent = 'Saved.';
        patchBudgetCard(root, monthId, catId);
      });
    });
    root.querySelectorAll('[data-budget]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var catId = btn.dataset.budget;
        var input = root.querySelector('#bud-' + catId);
        var val = Math.max(0, Math.round(parseFloat(input.value) || 0));
        D.setBudget(catId, val);
        var msg = root.querySelector('[data-budget-msg="' + catId + '"]');
        if (msg) msg.textContent = 'Saved.';
        renderBudgets(root, monthId);
      });
    });
  }

  /* ---------- Reports ---------- */
  function renderReports(root, monthId) {
    var s = D.summary(monthId);
    var monthList = D.months();
    var groups = monthList.map(function (m) {
      var ms = D.summary(m);
      return { label: monthShort(m), income: ms.income, expenses: ms.expenses };
    });
    var byCat = D.categories.filter(function (c) { return c.id !== 'savings'; })
      .map(function (c) {
        return { cat: c, spent: s.byCategory[c.id] || 0 };
      })
      .filter(function (x) { return x.spent > 0; })
      .sort(function (a, b) { return b.spent - a.spent; });
    var catRows = byCat.map(function (x) {
      return '<tr><td><span class="cat-dot" style="background:' + x.cat.color + '"></span>' + esc(x.cat.name) + '</td>' +
        '<td class="num">' + D.fmt(x.spent) + '</td>' +
        '<td class="num">' + (s.expenses ? (x.spent / s.expenses * 100).toFixed(1) : '0.0') + '%</td></tr>';
    }).join('');
    var top = D.transactionsFor(monthId).filter(function (t) { return t.type === 'expense'; })
      .sort(function (a, b) { return b.amount - a.amount; }).slice(0, 5);
    var topRows = top.map(function (t, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(t.desc) + '</td><td>' + esc(D.fmtDate(t.date)) + '</td>' +
        '<td class="num">' + D.fmt(t.amount) + '</td></tr>';
    }).join('');

    var insights = [];
    insights.push('You saved <strong>' + D.fmt(s.savings) + '</strong> in ' + esc(D.monthLabel(monthId)) +
      ' — a <strong>' + s.savingsRate.toFixed(1) + '% savings rate</strong>.');
    var over = D.categories.filter(function (c) {
      return c.id !== 'savings' && (s.byCategory[c.id] || 0) > (D.getBudgets()[c.id] || 0);
    });
    if (over.length) {
      insights.push('Over budget: ' + over.map(function (c) {
        return esc(c.name) + ' (' + D.fmt((s.byCategory[c.id] || 0) - (D.getBudgets()[c.id] || 0)) + ' over)';
      }).join(', ') + '.');
    } else {
      insights.push('Every spending category stayed inside its budget this month.');
    }
    if (monthList.length > 1) {
      var prev = D.summary(monthList[monthList.length - 2]);
      var diff = s.expenses - prev.expenses;
      insights.push(diff >= 0
        ? 'Spending is <strong>' + D.fmt(diff) + ' higher</strong> than ' + esc(D.monthLabel(monthList[monthList.length - 2])) + '.'
        : 'Spending is <strong>' + D.fmt(-diff) + ' lower</strong> than ' + esc(D.monthLabel(monthList[monthList.length - 2])) + '.');
    }
    if (top.length) {
      insights.push('The biggest single expense was <strong>' + esc(top[0].desc) + ' (' + D.fmt(top[0].amount) + ')</strong>.');
    }

    var pace = D.spendingPace(monthId);
    var paceActual = pace.lastDay > 0 ? pace.actual[pace.lastDay - 1].cum : 0;
    var paceIdeal = pace.planned * pace.lastDay / pace.days;
    var paceDiff = paceActual - paceIdeal;
    var paceText = pace.lastDay > 0
      ? 'By ' + esc(D.fmtDate(monthId + '-' + String(pace.lastDay).padStart(2, '0'))) +
        ', spending reached <strong>' + D.fmt(paceActual) + '</strong> — ' +
        D.fmt(Math.abs(paceDiff)) + (paceDiff > 0 ? ' ahead of' : ' behind') +
        ' the ideal pace of ' + D.fmt(pace.planned / pace.days) + ' a day. The ideal line spreads the month\u2019s ' +
        D.fmt(pace.planned) + ' planned spending evenly over ' + pace.days + ' days.'
      : 'No spending recorded yet this month.';

    root.innerHTML =
      '<div class="page-head"><h1>Reports</h1>' +
      '<p>Month by month, in plain numbers. Compare income with spending, see which categories eat the most, and spot the biggest single expenses.</p></div>' +
      '<div class="insight"><p>' + insights.join(' ') + '</p></div>' +
      summaryCards(monthId) +
      '<section class="card chart-card"><h2>Income vs expenses</h2>' +
      '<canvas id="bars" width="640" height="300" role="img" aria-label="Bar chart comparing income and expenses by month"></canvas>' +
      '<p class="small muted">Green bars are income, red bars are spending (not counting money moved to savings).</p></section>' +
      '<section class="card chart-card" id="pace-card"><h2>Spending pace — ' + esc(D.monthLabel(monthId)) + '</h2>' +
      '<canvas id="pace" width="640" height="300" role="img" aria-label="Line chart of cumulative spending against the ideal daily pace"></canvas>' +
      '<p class="small muted">' + paceText + '</p></section>' +
      '<div class="grid-2">' +
      '<section class="card"><h2>Spending by category — ' + esc(D.monthLabel(monthId)) + '</h2>' +
      '<div class="table-wrap"><table><thead><tr><th>Category</th><th class="num">Spent</th><th class="num">Share</th></tr></thead>' +
      '<tbody>' + catRows + '</tbody>' +
      '<tfoot><tr><td>Total</td><td class="num">' + D.fmt(s.expenses) + '</td><td class="num">100%</td></tr></tfoot></table></div></section>' +
      '<section class="card"><h2>Biggest expenses — ' + esc(D.monthLabel(monthId)) + '</h2>' +
      '<div class="table-wrap"><table><thead><tr><th>#</th><th>What</th><th>Date</th><th class="num">Amount</th></tr></thead>' +
      '<tbody>' + topRows + '</tbody></table></div></section>' +
      '</div>';

    C.drawMonthBars(root.querySelector('#bars'), groups);
    C.drawPaceChart(root.querySelector('#pace'), pace);
  }

  /* ---------- 50/30/20 Plan ---------- */
  function renderPlan(root, monthId) {
    var s = D.summary(monthId);
    var groups = D.planGroups(monthId);
    var verdictLines = groups.map(function (g) {
      if (g.diff > 0) {
        return '<p><strong>' + esc(g.name) + '</strong> is <strong>' + D.fmt(g.diff) +
          ' over</strong> its ' + g.targetPct + '% target (' + D.fmt(g.actual) + ' of ' +
          D.fmt(g.target) + ').</p>';
      }
      return '<p><strong>' + esc(g.name) + '</strong> is <strong>' + D.fmt(-g.diff) +
        ' under</strong> its ' + g.targetPct + '% target (' + D.fmt(g.actual) + ' of ' +
        D.fmt(g.target) + ').</p>';
    }).join('');
    var savings = groups[2];
    var closing = '';
    if (savings.diff < 0 && s.balance > 0) {
      closing = '<p>Moving <strong>' + D.fmt(-savings.diff) + '</strong> of the <strong>' +
        D.fmt(s.balance) + '</strong> left over to savings would hit the 20% target exactly.</p>';
    } else if (savings.diff >= 0) {
      closing = '<p>Savings is on target — the 20% rule is met with <strong>' + D.fmt(s.balance) +
        '</strong> still left over.</p>';
    }

    var groupCards = groups.map(function (g) {
      var over = g.diff > 0;
      var detailRows = g.detail.map(function (x) {
        return '<tr><td><span class="cat-dot" style="background:' + x.cat.color + '"></span>' +
          esc(x.cat.name) + '</td><td class="num">' + D.fmt(x.amount) + '</td>' +
          '<td class="num">' + (g.actual ? (x.amount / g.actual * 100).toFixed(0) : '0') + '%</td></tr>';
      }).join('');
      return '<section class="card plan-group"><h3><span>' + esc(g.name) + ' — ' +
        g.pctOfIncome.toFixed(1) + '% of income</span><span>' + D.fmt(g.actual) + ' / ' +
        D.fmt(g.target) + '</span></h3>' +
        '<div class="plan-track" role="img" aria-label="' + esc(g.name) + ': ' + D.fmt(g.actual) +
        ' of ' + D.fmt(g.target) + ' target"><span class="fill' + (over ? ' over' : '') +
        '" style="width:' + Math.min(100, g.pctOfIncome).toFixed(1) + '%"></span>' +
        '<span class="tick" style="left:' + g.targetPct + '%" title="Target ' + g.targetPct + '%"></span></div>' +
        '<p class="small muted">Target ' + g.targetPct + '% of take-home pay · ' +
        (over ? D.fmt(g.diff) + ' over target' : D.fmt(-g.diff) + ' under target') + '</p>' +
        '<div class="table-wrap"><table><thead><tr><th>Category</th><th class="num">Amount</th><th class="num">Share</th></tr></thead>' +
        '<tbody>' + detailRows + '</tbody></table></div></section>';
    }).join('');

    root.innerHTML =
      '<div class="page-head"><h1>The 50/30/20 plan</h1>' +
      '<p>Half of take-home pay for needs, 30% for wants, 20% for savings. The bars below show where ' +
      esc(D.monthLabel(monthId)) + ' actually landed — the black tick is the target.</p></div>' +
      '<div class="verdict" aria-label="Verdict"><p><strong>Verdict</strong></p>' + verdictLines + closing + '</div>' +
      groupCards;
  }

  /* ---------- Bills ---------- */
  function renderBills(root, monthId) {
    var bills = D.billsFor(monthId);
    var total = bills.reduce(function (sum, b) { return sum + b.amount; }, 0);
    var paidCount = bills.filter(function (b) { return b.paid; }).length;
    var nextMonth = bills.length ? D.monthLabel(bills[0].nextDue.slice(0, 7)) : '';
    var rows = bills.map(function (b) {
      return '<tr><td>' + esc(b.name) + '</td><td class="num">' + D.fmt(b.amount) + '</td>' +
        '<td>' + esc(b.frequency) + '</td><td>' + esc(D.fmtDate(b.nextDue)) + '</td>' +
        '<td><span class="pill ' + (b.paid ? 'paid' : 'due') + '">' + (b.paid ? 'Paid' : 'Due') + '</span></td></tr>';
    }).join('');

    root.innerHTML =
      '<div class="page-head"><h1>Recurring bills</h1>' +
      '<p>Everything the household pays on a schedule. Status comes from the ledger: a bill counts as paid when its payment shows up in ' +
      esc(D.monthLabel(monthId)) + '\u2019s transactions.</p></div>' +
      '<div class="notice"><p><strong>' + bills.length + ' recurring bills · ' + D.fmt(total) +
      ' a month · ' + D.fmt(total * 12) + ' a year.</strong> ' + paidCount + ' of ' + bills.length +
      ' were paid in ' + esc(D.monthLabel(monthId)) + '; the next round is due in ' + esc(nextMonth) + '.</p></div>' +
      '<section class="card"><h2>All bills</h2>' +
      '<div class="table-wrap"><table><thead><tr><th>Bill</th><th class="num">Amount</th><th>Frequency</th><th>Next due</th><th>Status</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div></section>';
  }

  window.HearthViews = {
    renderDashboard: renderDashboard,
    renderTransactions: renderTransactions,
    renderBudgets: renderBudgets,
    renderReports: renderReports,
    renderPlan: renderPlan,
    renderBills: renderBills,
    esc: esc
  };
})();
