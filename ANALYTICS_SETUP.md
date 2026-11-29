# Optional quiz analytics setup

Quiz Quest can send two aggregate events to a founder-owned Plausible Analytics site. Measurement is off in this repository: the configuration domain in `index.html` is blank, so the app makes no analytics requests and hides the disclosure. The quiz does not load a third-party analytics script.

## Enable it

1. The founder creates and controls a Plausible account and adds a site for the exact HTTPS hostname serving the quiz. For the current GitHub Pages site, that hostname is `anupamas02.github.io` (do not include `https://` or a path). No API key or secret is needed.
2. In Plausible, add custom event goals named exactly `Quiz Start` and `Quiz Complete`.
3. In `index.html`, set the `content` value on `<meta name="quiz-analytics-domain" ...>` to that exact hostname. The app fails closed if it is blank, malformed, does not match the page hostname, or the page is not served over HTTPS.
4. Review the visitor notice, privacy policy and applicable consent requirements, then deploy the merged site. If the hosting platform applies a Content Security Policy, allow `connect-src https://plausible.io`.
5. Check the browser Network panel and Plausible dashboard after deployment. One `Quiz Start` is sent after each valid full-quiz start; one `Quiz Complete` is sent when that round reaches results after five answers. Replays count as new rounds. No pageviews, sample-question plays, or resume clicks are sent as events.

Clear the meta `content` value and redeploy to disable measurement. This is a public site identifier, not a credential. Never put a secret in the page.

## What is sent

Each request is a POST to `https://plausible.io/api/event` with only an allowlisted event name, the configured hostname, and the clean path from the page's canonical URL. The request omits the URL query and fragment, referrer, cookies and custom properties. It does not include a nickname, selected answers, score, question text or other quiz state. The browser's network connection still exposes its IP address and user-agent to Plausible; Plausible documents using these to derive anonymous aggregate visitor reporting. The enabled visitor notice says this plainly and links to Plausible's data policy.

Requests use `fetch` with `keepalive`; a blocked endpoint, unavailable API or network failure is ignored, so play continues normally. Browser extensions, strict privacy settings, or an incompatible Content Security Policy can prevent events from reaching Plausible.

Plausible is a third-party service chosen for privacy-focused aggregate reporting, but using it still involves third-party processing. The founder should check Plausible's current terms and data-processing terms, update any site privacy notice as needed, and decide whether local law or the site's deployment requires prior visitor consent before enabling it. This code does not create an account, turn analytics on, or implement a consent manager.
