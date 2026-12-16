/**
 * Privacy policy page: what Adelie stores, where it stays and who can reach it.
 *
 * The app is local-first and self-hosted, so the honest policy describes the deployment a person
 * is actually looking at — the server's data root, the browser's localStorage, and only the
 * services that person configured. All wording lives in the dictionaries (zh / en) so the page
 * follows the interface language like every other settings page.
 */
import { S } from "../../lib/strings";

export function PrivacySection() {
  return (
    <div className="space-y-4 text-sm">
      <p className="text-fg-muted leading-relaxed">{S.settings.privacyIntro}</p>
      <div className="space-y-4">
        {S.settings.privacySections.map((section) => (
          <section key={section.title}>
            <h3 className="mb-1 text-sm font-medium">{section.title}</h3>
            <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
