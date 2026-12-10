"use client";

/**
 * Last resort, when the app's frame itself fails. It replaces the whole document,
 * so it carries its own styles and follows the device's light/dark setting.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong · DaybookLife</title>
        <style>{`
          :root { --bg: #f3efe3; --card: #fffdf7; --ink: #1d2b4c; --muted: #5d6478; --line: #e3dccb; --accent: #f2a93b; color-scheme: light dark; }
          @media (prefers-color-scheme: dark) { :root { --bg: #14151c; --card: #1b1d26; --ink: #eceef5; --muted: #9aa0b4; --line: #2a2d3a; } }
          html, body { height: 100%; margin: 0; }
          body { display: grid; place-items: center; padding: 24px; background: var(--bg); color: var(--ink); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
          main { width: 100%; max-width: 380px; text-align: center; background: var(--card); border: 1px solid var(--line); border-radius: 28px; padding: 36px 28px 28px; }
          h1 { margin: 0 0 6px; font-size: 24px; letter-spacing: -0.02em; }
          p { margin: 0; color: var(--muted); }
          .row { display: flex; gap: 8px; margin-top: 24px; }
          button, a { flex: 1; display: grid; place-items: center; height: 44px; border-radius: 14px; font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; }
          button { border: 0; background: var(--ink); color: var(--bg); }
          a { border: 1px solid var(--line); color: var(--ink); }
          button:focus-visible, a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
          code { display: block; margin-top: 16px; font-size: 11px; color: var(--muted); }
        `}</style>
        <main>
          <h1>Something went wrong</h1>
          <p>DaybookLife couldn&apos;t start. Nothing you saved is lost.</p>
          <div className="row">
            <button type="button" onClick={() => retry()}>
              Try again
            </button>
            {/* A full page load on purpose: the app itself is broken, so client navigation may be too. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Go to Today</a>
          </div>
          {error.digest && <code>Error code {error.digest}</code>}
        </main>
      </body>
    </html>
  );
}
