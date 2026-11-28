# Hearth — Household Budget
[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/zhuzihao130619-tech/hearth-budget/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/zhuzihao130619-tech/hearth-budget/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

Hearth is a simple, offline household budget tracker that runs entirely from static files — no account, no uploads, no tracking. It shows the month at a glance, keeps every transaction in one searchable list, plans each spending category against a budget, and turns the numbers into plain-language reports.

## What it does

- **Dashboard** — monthly income, expenses, savings and what is left over; a donut of spending by category; the budgets closest to their limit; recent transactions.
- **Transactions** — add, edit, and delete income, expenses, and transfers to savings, with categories, dates, and accounts. Search by text, filter by category and type, export the filtered list as CSV.
- **Budgets** — a monthly plan for each category with a progress bar. Amber means nearly there, red means over. Budgets are editable and save immediately.
- **Reports** — income vs expenses by month on a hand-drawn bar chart, spending by category with shares, the five biggest expenses, and a short written summary of the month.
- **On your device** — everything is stored in the browser's local storage. Demo data for the Hart household is preloaded so every page shows real figures; "Reset demo data" on the Transactions page restores it.

## Run it

Serve the `app/` folder with any static server and open it in a browser:

```sh
python3 -m http.server --directory app 8080
# then open http://localhost:8080
```

It also works by opening `app/index.html` directly. There is no build step and nothing loads over the network — the only scripts and styles are the files in `app/`, and the charts are drawn on canvas by hand.

## Layout

- `app/` — the site: `index.html`, `style.css`, `data.js` (demo data + storage), `charts.js` (canvas charts), `views.js` (the four pages), `main.js` (router).
- `screenshots/` — renders of the site running, desktop and phone.
- `vendor/makefun-frontend.ts` — the make.fun library, copied from the kit unchanged.
- `main.ts` — the build script (Node 22): copies `app/` and `screenshots/` to the output directory and writes `dossier.json`.

## License

MIT. See [LICENSE](LICENSE).

Made with [Muse](https://muse.ai) for [make.fun — best household budget site](https://make.fun/bounty/best-household-budget-site-20261126-1457).
Fork this entry from [github.com/zhuzihao130619-tech/hearth-budget](https://github.com/zhuzihao130619-tech/hearth-budget).
