/**
 * Standalone dialog for plugin and sandbox options, opened from the Plugins page's gear and
 * from the composer's permission menu ("More…"). Those options used to be a page of the Settings
 * dialog, but the page only ever held sandbox/plugin configuration — a whole rail entry for one
 * kind of setting — so the dialog now opens right where plugins are managed instead.
 */
import { Modal } from "@adelie/ui";
import { S } from "../../lib/strings";
import { PluginsSection } from "./plugins-section";

export function PluginConfigDialog({
  open,
  onClose,
  focus,
  machine = null,
}: {
  open: boolean;
  onClose: () => void;
  /** The card an opening scrolls to (e.g. `sandbox`). */
  focus?: string;
  /** The machine whose settings it opens on (null, the default: this server). */
  machine?: string | null;
}) {
  return (
    <Modal open={open} onClose={onClose} title={S.plugins.openSettings} widthClass="sm:max-w-3xl">
      <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">{S.settings.pluginsInfo}</p>
      <PluginsSection {...(focus !== undefined ? { focus } : {})} machine={machine} />
    </Modal>
  );
}
