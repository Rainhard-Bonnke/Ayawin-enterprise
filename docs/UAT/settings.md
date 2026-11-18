# Settings UAT

1. Sign in as a Finance Manager or administrator with `foundation.view` and open Settings.
2. Initialize the eTIMS sandbox device and test its connection; confirm success and that workspace state refreshes.
3. Rotate the M-Pesa sandbox callback token and confirm the settings workspace refreshes without exposing secret values.
4. Edit and save a notification template; confirm it reloads from the server.
5. Open Warehouses, search by warehouse name or manager, and confirm only matching rows remain.
6. Open Tax & Excise and follow the Tax Management link. Confirm the tax workspace opens; Settings intentionally shows no static tax rates.
7. Verify unauthorized users cannot perform each action. Record tester, date, build, evidence, and defects.

Automated browser evidence: `e2e/settings-module-navigation.spec.ts` covers the Finance Manager warehouse search, URL-backed tab selection, browser Back restoration, and Tax Management cross-link. It passed in the production Playwright run on 2026-11-18; screenshot: `../evidence/settings-tax-management-link.png`.
