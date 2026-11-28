/* Hearth — app shell.
 * Hash router (dashboard / transactions / budgets / reports), the month
 * picker in the header, and the __shotReady flag screenshots wait for.
 */
'use strict';

(function () {
  var D = window.HearthData;
  var V = window.HearthViews;
  var main = document.getElementById('main');
  var monthSelect = document.getElementById('monthSelect');
  var currentMonth = null;

  window.__shotReady = false;

  function fillMonthSelect() {
    var months = D.months();
    if (!months.length) return;
    if (!currentMonth || months.indexOf(currentMonth) === -1) {
      currentMonth = months[months.length - 1];
    }
    monthSelect.innerHTML = months.map(function (m) {
      return '<option value="' + m + '"' + (m === currentMonth ? ' selected' : '') + '>' +
        D.monthLabel(m) + '</option>';
    }).join('');
  }

  function routeName() {
    var hash = (window.location.hash || '#/').replace(/^#\/?/, '');
    if (hash === 'transactions') return 'transactions';
    if (hash === 'budgets') return 'budgets';
    if (hash === 'plan') return 'plan';
    if (hash === 'bills') return 'bills';
    if (hash === 'reports') return 'reports';
    return 'dashboard';
  }

  function render() {
    window.__shotReady = false;
    D.load();
    fillMonthSelect();
    var route = routeName();
    document.querySelectorAll('.topbar nav a').forEach(function (a) {
      var on = a.dataset.nav === route;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    try {
      if (route === 'transactions') V.renderTransactions(main, currentMonth);
      else if (route === 'budgets') V.renderBudgets(main, currentMonth);
      else if (route === 'plan') V.renderPlan(main, currentMonth);
      else if (route === 'bills') V.renderBills(main, currentMonth);
      else if (route === 'reports') V.renderReports(main, currentMonth);
      else V.renderDashboard(main, currentMonth);
    } catch (err) {
      main.innerHTML = '<div class="page-head"><h1>Something went wrong</h1>' +
        '<p>Please reload the page. If the problem continues, use “Reset demo data” on the Transactions page.</p></div>';
      throw err;
    }
    window.scrollTo(0, 0);
    window.__shotReady = true;
  }

  monthSelect.addEventListener('change', function () {
    currentMonth = monthSelect.value;
    render();
  });

  window.addEventListener('hashchange', render);

  window.HearthApp = {
    rerender: render,
    getMonth: function () { return currentMonth; }
  };

  render();
})();
