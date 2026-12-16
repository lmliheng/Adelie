# Plugin settings, proxy probe and subagent refusals speak the app's language

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[中文版](2026-12-16-plugin-probe-subagent-refusals-in-app-words.zh.md)

The plugin settings card, the proxy reachability block and the subagent panel show their refusals
through the shared error-text mapping. A settings group that went away (`plugin_config_unknown`),
a reachability target no longer on the list (`probe_target_not_found`) and a subagent that cannot
take a message right now (`subagent_busy`) had no sentence in the dictionary, so a Chinese screen
printed the server's English line.

- The dictionary gains three codes in Chinese and English: `plugin_config_unknown`,
  `probe_target_not_found` and `subagent_busy`.
- `plugin_config_invalid` is deliberately left out: the save dialog reads the rejected field's
  name out of the server's message, and a dictionary line would hide it.
- Tests: `api-error-text.test.ts` covers the three codes in both locales; `plugin-config-save`,
  `proxy-probe` and `subagent-send-refusal` each pin their own localized sentence; the subagent
  send-refusal e2e stub now uses an unmapped code so the server-words fallback stays covered.
- No API change, no new dependency, nothing structural beyond the copy.
