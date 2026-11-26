import { Page, Locator, expect } from '@playwright/test';

export type ContactMethod = 'Phone' | 'Text' | 'Email';

export interface LeadData {
  firstName: string;
  lastName: string;
  email: string;
  postalCode: string;
  phone: string;
  contactMethod: ContactMethod;
  consent?: boolean;   // default true
  smsOptIn?: boolean;  // default false
}

export const VALID_LEAD: LeadData = {
  firstName: 'QA Candidate - Inna',
  lastName: 'Zavoiura-Test',
  email: 'qa.candidate+test@gmail.com',
  postalCode: '80202',
  phone: '3035551234',
  contactMethod: 'Email',
  consent: true,
  smsOptIn: false,
};

/**
 * Page Object for the membership-inquiry form.
 *
 * Locator strategy: user-facing locators (getByRole / getByPlaceholder /
 * getByLabel) are used wherever the DOM exposes a stable accessible name, so
 * the suite survives marketing's CSS refactors. The two consent checkboxes
 * expose a poor accessible name in the live DOM ("true"), so they are located
 * by their stable form-field `name` attribute instead — documented deviation.
 */
export class InquiryPage {
  readonly page: Page;
  readonly form: Locator;

  constructor(page: Page) {
    this.page = page;
    this.form = page.locator('main form').first();
  }

  // --- Locators -----------------------------------------------------------
  get firstName(): Locator { return this.form.getByPlaceholder('First'); }
  get lastName(): Locator { return this.form.getByPlaceholder('Last'); }
  get email(): Locator { return this.form.getByPlaceholder('name@example.com'); }
  get postalCode(): Locator { return this.form.getByPlaceholder('Postal Code'); }
  // The vue-tel-input wrapper <div> also carries this placeholder, so scope to
  // the actual tel <input> via its textbox role to avoid a strict-mode match.
  get phone(): Locator { return this.form.getByRole('textbox', { name: 'Enter a phone number' }); }

  contactRadio(method: ContactMethod): Locator {
    return this.form.getByRole('radio', { name: method });
  }

  // The styled radio hides the native input off-canvas; click its <label for>.
  contactRadioLabel(method: ContactMethod): Locator {
    return this.form.locator(`label.formkit-wrapper:has(input[value="${method}"])`);
  }

  // Awkward accessible name in live DOM -> use stable field name attribute.
  get consentCheckbox(): Locator { return this.form.locator('input[name="termsAgreement"]'); }
  get smsCheckbox(): Locator { return this.form.locator('input[name="smsOptIn"]'); }

  get submitButton(): Locator { return this.form.getByRole('button', { name: 'Submit' }).first(); }

  get successHeading(): Locator { return this.page.getByText('We appreciate your interest.'); }
  get errorBanner(): Locator { return this.page.locator('.error-banner').first(); }
  fieldErrors(): Locator { return this.form.locator('p.error'); }

  // --- Actions ------------------------------------------------------------
  async goto(): Promise<void> {
    await this.page.goto('/inquire/', { waitUntil: 'domcontentloaded' });
    await expect(this.firstName).toBeVisible();
    await this.dismissCookieBanner();
    // Let Vue/FormKit finish hydrating so the first field doesn't drop keystrokes.
    // This marketing site has always-on analytics, so bound the idle wait rather
    // than waiting the full navigation timeout for an idle that never comes.
    await this.page.waitForLoadState('networkidle', { timeout: 3_000 }).catch(() => {});
    await this.firstName.click();
  }

  /** Best-effort dismissal of the OneTrust cookie banner if it overlays the form. */
  async dismissCookieBanner(): Promise<void> {
    const confirm = this.page.getByRole('button', { name: /confirm my choices/i });
    if (await confirm.isVisible().catch(() => false)) {
      await confirm.click().catch(() => {});
    }
  }

  /**
   * FormKit (Vue) commits its model from per-keystroke input events, not from a
   * single programmatic value set, so `.fill()` leaves the FormKit node empty
   * and submit reports "required". Type the value instead to drive the model.
   */
  async typeInto(field: Locator, value: string): Promise<void> {
    await field.click();
    await field.fill(''); // clear any existing value
    await field.pressSequentially(value, { delay: 15 });
    // Verify the FormKit model actually took the value; retype once if the
    // first keystrokes were dropped during hydration.
    if ((await field.inputValue()) !== value) {
      await field.fill('');
      await field.pressSequentially(value, { delay: 25 });
    }
  }

  async fill(data: LeadData): Promise<void> {
    await this.typeInto(this.firstName, data.firstName);
    await this.typeInto(this.lastName, data.lastName);
    await this.typeInto(this.email, data.email);
    await this.typeInto(this.postalCode, data.postalCode); // moving focus here blurs email
    // Email is validated server-side (async ~700ms). Wait for it to settle so a
    // subsequent submit isn't rejected for an "unvalidated" email.
    await this.waitForEmailValidation();
    await this.typeInto(this.phone, data.phone);
    await this.contactRadioLabel(data.contactMethod).click();
    if (data.consent ?? true) await this.setChecked(this.consentCheckbox, true);
    if (data.smsOptIn ?? false) await this.setChecked(this.smsCheckbox, true);
  }

  /** Wait for the POST /validate-email/ round-trip to finish (best effort). */
  async waitForEmailValidation(): Promise<void> {
    await this.page
      .waitForResponse((r) => r.url().includes('/validate-email/'), { timeout: 5_000 })
      .catch(() => {});
  }

  /** The custom checkboxes hide the native input off-canvas; click the label. */
  async setChecked(input: Locator, checked: boolean): Promise<void> {
    const isChecked = await input.isChecked().catch(() => false);
    if (isChecked !== checked) {
      // Clicking the wrapping <label> toggles the styled control reliably.
      await input.locator('xpath=ancestor::label[1]').click({ force: true });
    }
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  async fillAndSubmit(data: LeadData): Promise<void> {
    await this.fill(data);
    await this.submit();
  }
}
