# Test plan - membership inquiry form

**Form:** https://public-site.stage.exclusiveresorts.com/inquire/

---

## 1. Scope

**What I test**
- The inquiry form at `/inquire/`: field validation, happy-path submit, the consent checkbox, the email check (`POST /validate-email/`), basic security (XSS, error leaks), and core accessibility / mobile layout.
- UI tests in Playwright. The submit request is **stubbed**, so tests never create a real CRM lead.
- API tests in Postman/Newman against `/validate-email/`, with staging and production environments.

**What I do NOT test (and why)**
- **Real lead creation.** This is a live funnel; writing real leads on every run is irresponsible. Tests stub the submit and check the captured data instead.
- **Real submit endpoint (`POST /submit-form/`).** Captured and automated in Playwright with the POST stubbed (zero real leads). Not run from Postman, where it would create real leads and is bot-protected. Documented as a blocker in the Postman README.
- **Visual regression, full WCAG audit, load testing, email deliverability.** Out of the time box; listed under "what I'd do with another day".

---

## 2. Risk areas (what drives priority)

| Risk | Why it matters | Priority |
|------|----------------|----------|
| Lead loss | Every lead is money. A broken submit or over-strict email check costs sales. | P0 |
| Consent / compliance | The consent checkbox is a legal requirement. Submitting without it is a legal risk. | P0 |
| Security | Free-text fields reach the CRM and emails; the email endpoint already leaks errors (BUG-01). | P0 |
| Accessibility | Required state and errors aren't exposed to screen readers. | P1 |
| Edge cases | Double submit, long input, international formats. | P1 / P2 |

Principle: compliance, security and the money path are **P0**. Things that lower quality but still let a valid lead through are **P1 / P2**. I kept 12 sharp cases instead of many shallow ones.

---

## 3. Test cases

> Priority: **P0** release-blocking, **P1** high, **P2** medium. Tags map to the automation tags.

| ID | Title | Priority | Tags | Automated? |
|----|-------|----------|------|-----------|
| TC-01 | Page loads with all fields visible (Name, Email, Postal, Phone, Contact method, Consent, Submit) | P0 | `@smoke` | Yes |
| TC-02 | Valid lead submits; captured payload has all entered values | P0 | `@smoke @regression` | Yes (stubbed POST) |
| TC-03 | Empty submit is blocked with per-field errors + banner | P0 | `@negative @regression` | Yes |
| TC-04 | Bad / undeliverable email rejected; valid email accepted | P1 | `@negative` | Manual (can be automated) |
| TC-05 | Phone rejects letters (numbers and `+` only) | P1 | `@negative` | Manual (can be automated) |
| TC-06 | Consent is required; submit blocked when unchecked; not pre-checked | P0 | `@regression @compliance` | Yes |
| TC-07 | XSS/HTML in Name is not executed or shown as markup | P0 | `@security @regression` | Yes |
| TC-08 | Contact-method radios are mutually exclusive | P1 | `@regression` | Manual (can be automated) |
| TC-09 | SMS opt-in is optional and not pre-checked | P1 | `@compliance` | Manual (can be automated) |
| TC-10 | Form is usable with a screen reader and keyboard (Tab reaches every field) | P1 | `@a11y` | Manual (can be automated) |
| TC-11 | Form is usable and single-column at 375px mobile | P2 | `@regression` | Manual (can be automated) |
| TC-12 | Double-clicking Submit fires only one request | P1 | `@regression` | Manual (can be automated) |

### API cases (Postman, see `postman/`)

Run against `POST /validate-email/`. From an API client the endpoint answers `403`, so each case verifies that. (The in-browser bugs BUG-01 and BUG-03 are shown in the bug report.)

| ID | Scenario | Seen from Postman |
|----|----------|-------------------|
| API-01 | POST valid email | `403` |
| API-02 | POST SQL-injection in email | `403`, no DB error in body |
| API-03 | `GET` the endpoint | `403` (not `405`) |
