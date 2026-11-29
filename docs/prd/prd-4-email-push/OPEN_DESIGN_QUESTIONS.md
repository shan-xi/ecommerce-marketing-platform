# Open Design Questions — Campaign Email Push

**Status:** Decisions required before owner approval and implementation.

## Product Decisions

1. **Channel enablement:** Is email optional per campaign (recommended default: off), or should every published campaign attempt email by default?
2. **Content fields:** Approve subject, preheader, headline, body, CTA label. Should any content be inherited from the in-app message, or must Admins author email copy separately?
3. **Personalization:** Are `{memberName}` and `{campaignName}` required, optional, or excluded from the first release?
4. **Preview:** Should preview be an in-app rendering only, or should Admins also send a test email to a configured test address?
5. **Campaign URL:** Confirm public base URL and route format for each environment.
6. **Pause behavior:** Confirm that a committed email job continues after campaign pause, matching Phase 7 in-app delivery.

## Consent, Legal and Privacy — Release Blockers

7. What is the legal basis/consent model for campaign marketing email in each target market?
8. What is the default marketing-email preference for existing seeded members and newly registered members? Do not infer opt-in from registration or an existing address.
9. How is consent collected, recorded, versioned, withdrawn, and audited?
10. Is unsubscribe one-click, confirmation-based, or both? How should provider-required List-Unsubscribe headers be supported?
11. What sender identity, physical/contact details, footer wording and preference-center link are required?
12. What is the retention period for consent evidence and delivery records?
13. Is legal/compliance review required before enabling production sends? (Recommended: yes.)

## Delivery and Operations

14. Which provider is approved for local testing and production? Is Gmail SMTP only a development option?
15. What is expected maximum campaign audience size and sending rate?
16. What are retry count, backoff, batch size, and provider throttling policy?
17. For SMTP timeout after possible acceptance, prefer at-most-once (avoid duplicates but risk loss) or at-least-once (avoid loss but risk duplicate)? How should ambiguous deliveries be surfaced?
18. Should delivery status be recipient-level visible to Admins, or aggregate-only for the first release?
19. Should provider bounce/complaint webhooks be included in the first release? Recommendation: defer; report only SMTP acceptance until supported.
20. Does deployment remain exactly one backend instance for the first release, or is a durable multi-instance worker-claim design required?

## Scope and Acceptance

21. Should email opens/clicks be tracked? Recommendation: not in initial scope; existing campaign landing-page analytics can remain independent.
22. Should campaign email support plain text plus restricted HTML, or plain text only for the first release?
23. Are non-English email templates required in the first release? Which locales and fallback behavior?
24. What constitutes successful completion for a campaign email job when some recipients are skipped or permanently fail?

## Recommended Defaults for Owner Review

- Optional per-campaign email channel, disabled by default.
- Separate email subject/preheader/body/CTA content; do not silently reuse the in-app body.
- Reuse immutable publication audience snapshot.
- Apply consent suppression immediately before send.
- Separate email worker/job/state from existing in-app delivery.
- Plain-text and restricted HTML multipart templates; no arbitrary HTML.
- No open/click tracking in the initial release.
- Display SMTP acceptance as “Sent/Accepted by email provider”, never “Delivered”.
- Keep password-reset emails independent from marketing preferences.
