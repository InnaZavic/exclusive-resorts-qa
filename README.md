# Exclusive Resorts - Inquiry Form QA

QA work for the membership inquiry form:
**https://public-site.stage.exclusiveresorts.com/inquire/**

> A lead form at the top of a sales funnel. The work focuses on what actually
> costs the business money or creates security risk: the email endpoint,
> consent, and data handling.

## What's in here

| Path | Part |
|------|------|
| [`docs/bug-report.md`](docs/bug-report.md) | Exploratory testing: 3 verified bugs with screenshots |
| [`docs/test-plan.md`](docs/test-plan.md) | Scope, risk areas, 12 UI cases + 3 API cases |
| [`playwright/`](playwright/) | UI automation: 5 tests, Page Object Model, network stub |
| [`postman/`](postman/) | API collection + staging/production environments + Newman |
| [`.github/workflows/playwright.yml`](.github/workflows/playwright.yml) | CI (Playwright + Newman) |

## Headline findings (full detail in the bug report)

1. **BUG-01 (High)** `/validate-email/` leaks internal server errors (`TypeError`, `SyntaxError`) to the client.
2. **BUG-02 (Medium)** "Email is not valid" shown for a correctly-formatted address, which can scare users away.
3. **BUG-03 (Medium)** the endpoint always returns `200`, even for a wrong method or bad body; no status contract.

## Responsible testing

This is a live site, so no real CRM lead was created. Playwright stubs the submit
request with `page.route()`, and the lead endpoint is never called from Postman.
All test data is fake.

## Run the UI tests (Playwright)

```bash
npm install
npx playwright install --with-deps chromium webkit
npm test
```

```bash
npm run test:smoke      # @smoke only
npm run report          # open the HTML report
```

## Run the API tests (Postman / Newman)

```bash
npm run api             # staging
npm run api:prod        # production
```

## CI

[`.github/workflows/playwright.yml`](.github/workflows/playwright.yml) runs on push / PR:
the Playwright tests on Chromium + WebKit, and the Newman collection. Reports are
uploaded as artifacts.

## Notes

- **User-facing locators** (`getByRole`, `getByPlaceholder`) in the Page Object, so a CSS refactor doesn't break the tests.
- **Tags** (`@smoke`, `@regression`, `@negative`, `@security`, `@compliance`) let CI run subsets.
- The `/validate-email/` endpoint is bot-protected, so Postman sees `403`; the bugs were reproduced from the browser (see the bug report).
