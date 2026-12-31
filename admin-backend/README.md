# Portfolio Studio

Private GitHub-authenticated editor for ykimran/ykimran.github.io.

- Node 22, Vercel Functions, Auth.js encrypted cookie sessions.
- Only GitHub user ID 85554274 may sign in.
- Publishing writes only index.html on main in the fixed portfolio repository.
- The browser receives no GitHub access token. Drafts remain local; never include credentials in draft data.
- The authenticated editor uses its own bundled shell. Repository HTML is transported only as escaped JSON and rendered in an opaque-origin, script-enabled sandboxed iframe.
- A fresh per-response CSP nonce authorizes the bundled editor and isolated preview scripts only; exported and published HTML never receives the dashboard nonce. Both deployment adapters share this implementation.
- GitHub Pages remains the public website. Vercel deployment protection remains enabled.

## One-time owner setup

Register a GitHub OAuth app with the studio's production origin as homepage and `<production-origin>/api/auth/callback/github` as callback. In Vercel Production environment variables, add AUTH_GITHUB_ID and AUTH_GITHUB_SECRET, then redeploy. Configure APP_ORIGIN to the exact production HTTPS origin. AUTH_SECRET must be a securely generated secret. Never commit secrets.

The OAuth request asks for read:user and public_repo so the owner can publish. All server publishing endpoints still restrict operations to the fixed repository. Cookies are Secure, HttpOnly, and expire after four hours. State, PKCE, and Auth.js CSRF protection protect the login flow; publishing additionally requires a matching Origin header. Missing credentials fail closed.

## Development

Run npm ci and npm test. Tests use synthetic credentials only and do not call GitHub. Production secrets are configured only in Vercel.

## Search Console analytics

The owner-only Analytics tab queries Google Search Console via `/api/analytics`.
Set the following Vercel Production environment variables (never commit their values):

- `GSC_CLIENT_ID`, `GSC_CLIENT_SECRET`: web OAuth client credentials.
- `GSC_REFRESH_TOKEN`: refresh token from a read-only OAuth grant (`https://www.googleapis.com/auth/webmasters.readonly`).
- `GSC_SITE_URL`: exact verified Search Console property URL (including the trailing slash for a URL-prefix property).

The backend exchanges the refresh token automatically and caches reports in memory for
five minutes per range. The dashboard loads analytics only when the tab opens; missing,
expired or denied credentials display an error rather than simulated data. The report
uses finalized web search data ending three days before the current Pacific date, with
equal-length prior-period comparisons. The latest three days are omitted to account for
Google's reporting delay. It does not track or add scripts to the public site.
Cloudflare needs the same four GSC bindings separately if analytics is desired there.
