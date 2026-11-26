# Postman / API suite

API checks for the inquiry form endpoint **`POST /validate-email/`**, with staging and production environments.

## Run from CLI (Newman)

```bash
# staging
newman run collection.json -e environment.staging.json

# production
newman run collection.json -e environment.production.json
```

Switch environments by swapping the `-e` file; only the `baseUrl` variable changes.

## What's covered

Three requests, each with a `pm.test` assertion:

- **API-01** POST valid email
- **API-02** POST SQL-injection in email (no DB error leaked)
- **API-03** GET on the endpoint

**Why they all assert `403`:** from an API client (Postman/Newman/curl) the endpoint answers **403 Forbidden** instead of JSON. From a real browser it returns JSON `{"valid": boolean}`. So the collection documents what the endpoint does to an API client, and the in-browser bugs are shown in the bug report:

- **BUG-01** error responses leak internal server errors (`TypeError`, `SyntaxError`).
- **BUG-03** every request returns `200` in the browser (even `GET` and bad bodies); no status/method contract.

I did not spoof browser headers to force JSON out of Postman; that would defeat a protection control, not test it. Per the brief, when an endpoint is protected the right move is to document the blocker, not force a green run.

## The lead endpoint `POST /submit-form/` (captured, NOT run here)

This is the real lead-creation endpoint. Captured request shape:

```
POST {{baseUrl}}/submit-form/
Content-Type: application/json

{"values":"Email=<email>&Phone=<+1 ...>&FirstName=<first>&LastName=<last>&ZIP=<zip>&preferredContactType=Email&termsAgreement=true"}
```

Success response: `{"success": true}`.

It is **not** called here, because every run would create a real CRM lead on a live site. Instead it is automated in **Playwright (TC-02)** with `page.route()` stubbing the POST, so the test checks the captured data without creating a real lead.
