import { test, expect, VALID_LEAD } from '../fixtures/inquiry.fixtures';

/**
 * UI automation for the membership-inquiry form.
 * Tags: @smoke @regression @negative @security @compliance
 * All happy-path submissions stub the network so no real CRM lead is created.
 */

test.describe('Inquiry form', () => {
  // ---- TC-01 ------------------------------------------------------------
  test('TC-01 page loads with all required fields visible @smoke', async ({ inquiry }) => {
    await expect(inquiry.firstName).toBeVisible();
    await expect(inquiry.lastName).toBeVisible();
    await expect(inquiry.email).toBeVisible();
    await expect(inquiry.postalCode).toBeVisible();
    await expect(inquiry.phone).toBeVisible();
    await expect(inquiry.contactRadio('Phone')).toBeAttached();
    await expect(inquiry.contactRadio('Text')).toBeAttached();
    await expect(inquiry.contactRadio('Email')).toBeAttached();
    await expect(inquiry.consentCheckbox).toBeAttached();
    await expect(inquiry.submitButton).toBeVisible();
  });

  // ---- TC-02 ------------------------------------------------------------
  test('TC-02 valid lead submits and payload carries entered values @smoke @regression',
    async ({ inquiry, stubEmailOk, captureSubmit }) => {
      void stubEmailOk;
      await inquiry.fillAndSubmit(VALID_LEAD);

      // The lead POST to /submit-form/ is intercepted by captureSubmit, so no
      // real CRM lead is created. Assert it fired and carried our values.
      await expect
        .poll(() => captureSubmit.requests.length, { timeout: 10_000 })
        .toBeGreaterThan(0);

      const submit = captureSubmit.requests[0];
      expect(submit.url).toContain('/submit-form/');
      // Body is JSON { values: "Email=...&FirstName=...&..." } (form-encoded).
      const values = new URLSearchParams(JSON.parse(submit.postData ?? '{}').values);
      expect(values.get('Email')).toBe(VALID_LEAD.email);
      expect(values.get('FirstName')).toBe(VALID_LEAD.firstName);
      expect(values.get('LastName')).toBe(VALID_LEAD.lastName);
    });

  // ---- TC-03 ------------------------------------------------------------
  test('TC-03 empty submit is blocked with required-field errors @negative @regression',
    async ({ inquiry }) => {
      await inquiry.submit();
      await expect(inquiry.errorBanner).toBeVisible();
      await expect(inquiry.fieldErrors().first()).toContainText(/required/i);
      // Still on the form — no success state.
      await expect(inquiry.successHeading).toBeHidden();
    });

  // ---- TC-06 ------------------------------------------------------------
  test('TC-06 consent is required and not pre-checked; submit blocked when unchecked @regression @compliance',
    async ({ inquiry, stubEmailOk }) => {
      void stubEmailOk;
      // Compliance: marketing consent must default to OFF (opt-in).
      await expect(inquiry.consentCheckbox).not.toBeChecked();

      await inquiry.fill({ ...VALID_LEAD, consent: false });
      await inquiry.submit();

      await expect(inquiry.errorBanner).toBeVisible();
      await expect(inquiry.successHeading).toBeHidden();
    });

  // ---- TC-07 ------------------------------------------------------------
  test('TC-07 XSS payload in Name is not executed or reflected as markup @security @regression',
    async ({ page, inquiry }) => {
      let alertFired = false;
      page.on('dialog', async (d) => { alertFired = true; await d.dismiss(); });

      const payload = '<img src=x onerror=alert(1)><b>xss</b>';
      await inquiry.firstName.fill(payload);
      await inquiry.email.click();

      // No injected <img>/<b> element exists in the live DOM (value stays text).
      await expect(page.locator('main img[src="x"]')).toHaveCount(0);
      await expect(inquiry.firstName).toHaveValue(payload);
      expect(alertFired).toBe(false);
    });
});
