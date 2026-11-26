# Exploratory Testing - Bug Report

**Form:** Exclusive Resorts membership inquiry - https://public-site.stage.exclusiveresorts.com/inquire/
**Setup:** Chromium desktop + mobile (375px), DevTools open. Chrome 150.0.7871.125 (Official Build) (arm64), macOS 26.5.2 (25F84).

---

## Findings

| ID | Title | Severity | Steps | Expected | Actual |
|----|-------|----------|-------|----------|--------|
| BUG-01 | Email endpoint leaks server errors | **High** | `POST /validate-email/` with body `{}` | Generic error, no internals | `200` with a raw `TypeError`/`SyntaxError` stack trace in the response - internal info disclosure. |
| BUG-02 | Misleading "Email is not valid" on a correctly-formatted address | Medium | Enter `test@gmail.com`, blur the field | Accept it, or say "we couldn't verify this mailbox" | A live mailbox check returns `valid:false` and the field shows **"Email is not valid."** - but the address is correctly formatted, so the copy wrongly implies a typo and a user may give up. (Plus-addresses like `qa.candidate+test@gmail.com` are accepted - the "rejects +tag" idea was tested and disproved.) |
| BUG-03 | Endpoint always returns `200` | Medium | `POST` bad body, or `GET` the endpoint | Errors `4xx`, wrong method `405` | Everything returns `200`. No status contract, no method check - breaks monitoring. |

---

## Evidence

### BUG-01 - server error leaked to the client
Calling the endpoint from the page console with an empty body returns the raw internal exception:

```js
fetch('/validate-email/', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({})
}).then(r => r.json()).then(console.log)
// → { valid: false, error: "TypeError: Cannot read properties of undefined (reading 'endsWith')" }

// a SQLi-style payload leaks a different internal error, exposing a downstream service:
body: JSON.stringify({ email: "' OR 1=1 --" })
// → { valid: false, error: "SyntaxError: Unexpected token '<', \"<!DOCTYPE \"... is not valid JSON" }
```

![Console: empty body returns a raw TypeError stack trace](images/bug-01-stacktrace.png)

### BUG-02 - "Email is not valid" on a correctly-formatted address
A live mailbox check marks `test@gmail.com` invalid, while a plus-addressed inbox is accepted - so the generic copy is misleading, not a format problem:

![Form shows "Email is not valid." for test@gmail.com](images/bug-02-email-validation.webp)

![Console: test@gmail.com → valid:false, qa.candidate+test@gmail.com → valid:true](images/bug-02-console-results.webp)

![Network: validate-email response {valid:false} while the field shows the error](images/bug-02-network-preview.webp)

### BUG-03 - endpoint returns 200 for a wrong method
A `GET` to the POST-only endpoint still returns `200` instead of `405`:

```js
fetch('/validate-email/', { method: 'GET' }).then(r => console.log('GET →', r.status));
// → GET → 200
```

![Console: GET request returns status 200](images/bug-03-get-200.webp)

---

## Works correctly (checked, no bug)

- **Phone** rejects letters, keeps the last valid value, auto-detects country.
- **Empty submit** is blocked with a banner + per-field "required" messages.
- **Consent** checkbox is required and not pre-checked (correct opt-in).
- **Mobile 375px** reflows to one usable column.

---

## Minor notes

- **Console on load** logs a Vue/Nuxt **hydration mismatch** ("Hydration completed but contains mismatches") and a blocked sandboxed `about:blank` script. Not user-facing, but hydration mismatches can cause subtle UI/state glitches - worth cleaning up.

![Console on load: hydration mismatch + blocked sandboxed script](images/console-errors-on-load.webp)

---

## Fix priority

1. **BUG-01** - internal info disclosure on a public endpoint (highest risk).
2. **BUG-02** - misleading validation message (lead-loss risk).
3. **BUG-03** - no status/method contract on the endpoint.
