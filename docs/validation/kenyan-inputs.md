# Kenyan shared input validation

Source review recorded 14 November 2026.

- The KRA PIN schema accepts an 11-character PIN with a letter, nine digits, and a final letter. KRA's official individual PIN guide describes the PIN as 11 characters beginning with `A` and ending with a letter; the official KRA tax-compliance article notes individual PINs begin `A0` and entity PINs `P0`. The current schema accepts the `A` and `P` classes used for individual and entity records. It validates shape only; it does not verify that a PIN is registered or active.
  - https://www.kra.go.ke/images/publications/Step-By-Step-Guide-for-Application-Of-PIN-Without-Obligation-2025.pdf
  - https://www.kra.go.ke/news-center/blog/2132-tax-compliance-101-what-you-need-to-know
- Kenyan phone validation follows the Communications Authority's March 2025 numbering plan: the national significant number has 7 to 9 digits excluding country code `254`. The accepted national `0` prefix is the domestic presentation form; the `+254` prefix is the E.164 form. This validates length and country presentation, not whether a specific number is allocated or reachable.
  - https://www.ca.go.ke/sites/default/files/CA/Numbering%20Plan/Telecommunication%20Numbering%20Plan%20for%20Kenya%20March%202025.pdf
- Money inputs use exactly two decimal places; quantity inputs allow up to four decimal places to match database `NUMERIC(18,4)` columns. These are application/database conventions, not claims about statutory tax rates or legal requirements.
