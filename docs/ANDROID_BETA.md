# Self-service Android closed beta

Depends on [lanis_api #98](https://github.com/Lanis-dev/lanis_api/pull/98).
Rollout: backend then UI; admin #15 is superseded, with no queue or export dependency.
Only the PR-specific frontend preview deployment is authorized. Recruitment defaults to disabled until
the CLOSED release is approved and actual opt-in/download access is verified.

Backend configuration:
- `ANDROID_BETA_ENABLED=false` (default; retain while release is in review).
- `ANDROID_BETA_GROUP_URL=https://groups.google.com/g/lanis-beta/about`
- `ANDROID_BETA_JOIN_URL=https://play.google.com/apps/testing/de.joancode.lanis`

Eligible Android browsers see a dashboard invitation and a timetable banner when recruitment is due. The dashboard waits for onboarding and other dialogs before opening the guide. The web install promotion is the fallback. Showing the guide starts the existing seven-day cooldown. The X and Escape close immediately and snooze automatic recruitment for seven days. Existing permanent dismissals remain in force. Settings → App & Hilfe and shared links stay available without changing that preference. Native clients and demo views skip recruitment.

The guide uses both PNGs from the Android widget picker and three steps. Users advance manually. Session storage remembers the current step in the tab. Desktop dashboard visitors can open the guide manually without an automatic popup. They can scan a locally rendered QR code linking to the current origin with only /?joinbeta. The Play Store destination is de.joancode.lanis.

With analytics consent, filter android_beta by source (automatic, dashboard, timetable, settings, shared) and action (view, start, group, test, store, later). Count unique accounts for each step. The three outbound actions represent clicks only. Compare against Play Console counts separately.

The first action opens Google AccountChooser with the configured group/about
page as its return URL. This avoids the group page's generic sign-in link, which
returns to the Groups home page. LANIS receives no Google credentials or OAuth
callback. Google still requires explicit confirmation to join the group. Legacy
/group/.../subscribe redirects to the private conversations page; /g/.../subscribe
returns 404, so neither is used.

Users sign into Google with their Play Store account, join the group, then
explicitly join the CLOSED test with the same account before downloading. Some
supervised child accounts may be restricted by Google. Membership only establishes
eligibility. LANIS does not collect Google email, verify membership/enrollment or
installation, or infer any of them from link clicks. No OAuth, Groups API,
self-confirmation, approval popup or waiting-list state remains.

The API retains only account ID, dismissal and cooldown-until. It removes the old
email registry on migration while preserving recruitment preferences. Privacy copy
and the [operator runbook](https://github.com/Lanis-dev/lanis_api/blob/feat/android-beta-signup/docs/android-closed-beta.md)
describe activation and genuine 12-tester/14-day participation requirements.

Run npm run typecheck, npm run test:analytics, npm run test:beta and CHROME_PATH=/path/to/chromium npm run test:beta:browser. The browser test renders source styles with Tailwind and uses fixture accounts. Screenshots go to /tmp.

### Shared invitation link

Share `https://lanis.arg-server.de/?joinbeta` to open the beta popup explicitly.
The request survives login and onboarding in the same tab and is consumed when
shown. It also works on desktop and after a previous automatic-invitation
dismissal, without resetting that preference. Recruitment must still be enabled
and its configuration must load successfully. Other URL parameters and the hash
are preserved; `joinbeta` itself is removed to prevent repeated openings.

Explicit link requests are handled independently of dashboard module loading. If
beta configuration cannot be loaded, a visible error offers a retry while keeping
the request pending. Before frontend production rollout, use the PR preview URL
with `/?joinbeta`; the production website does not yet contain this feature.
