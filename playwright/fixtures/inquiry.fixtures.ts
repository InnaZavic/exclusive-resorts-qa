import { test as base, Route } from '@playwright/test';
import { InquiryPage, VALID_LEAD, LeadData } from '../pages/InquiryPage';

/**
 * Fixtures:
 *  - `inquiry`     : a ready InquiryPage navigated to /inquire/.
 *  - `stubEmailOk` : forces POST /validate-email/ to return {valid:true} so the
 *                    happy path isn't blocked by the live mailbox verifier
 *                    (which rejects every synthetic test address).
 *  - `captureSubmit`: intercepts the lead-submit network call, returns a
 *                    synthetic 200, and records every captured request so a test
 *                    can assert on the payload WITHOUT creating a real CRM lead.
 */

type SubmitCapture = {
  requests: Array<{ url: string; method: string; postData: string | null }>;
};

type Fixtures = {
  inquiry: InquiryPage;
  stubEmailOk: void;
  captureSubmit: SubmitCapture;
};

export const test = base.extend<Fixtures>({
  stubEmailOk: [
    async ({ page }, use) => {
      await page.route('**/validate-email/**', (route: Route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ valid: true }),
        }),
      );
      await use();
    },
    { auto: false },
  ],

  captureSubmit: [
    async ({ page }, use) => {
      const capture: SubmitCapture = { requests: [] };
      // Stub any non-asset POST that leaves the page as the "lead submit",
      // so real leads are never written to the CRM during a test run.
      await page.route('**/*', async (route) => {
        const req = route.request();
        const url = req.url();
        const isAsset = /\.(js|css|json|png|jpe?g|svg|woff2?)(\?|$)|\/_nuxt\//.test(url);
        if (req.method() === 'POST' && !isAsset && !url.includes('/validate-email/')) {
          capture.requests.push({ url, method: req.method(), postData: req.postData() });
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, stubbed: true }),
          });
        }
        return route.fallback();
      });
      await use(capture);
    },
    { auto: false },
  ],

  inquiry: async ({ page }, use) => {
    const inquiry = new InquiryPage(page);
    await inquiry.goto();
    await use(inquiry);
  },
});

export { expect } from '@playwright/test';
export { VALID_LEAD };
export type { LeadData };
