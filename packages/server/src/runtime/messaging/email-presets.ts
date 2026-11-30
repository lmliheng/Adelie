/**
 * SMTP submission presets for the email channel's three supported providers.
 *
 * A preset only fills in the host and port: the mailbox address and its authorization code
 * are always the user's own, and a "custom" provider exists for a server that is not on this
 * list. The names are what the panel shows, so they are Chinese-first like the rest of the
 * channel's copy — the ids are the stored discriminator and never change.
 *
 * `csu` is listed even though a server outside the campus network cannot reach it (see the
 * 2026-11-29 release notes): the preset is what the user picks, and whether the machine can
 * open a socket to it is a question the credential test answers, not one this table answers.
 */
export interface EmailProviderPreset {
  /** Stored discriminator. */
  id: string;
  /** Panel label. */
  label: string;
  smtpHost: string;
  smtpPort: number;
}

export const EMAIL_PROVIDER_PRESETS: readonly EmailProviderPreset[] = [
  { id: "126", label: "126 邮箱", smtpHost: "smtp.126.com", smtpPort: 465 },
  { id: "qq", label: "QQ 邮箱", smtpHost: "smtp.qq.com", smtpPort: 465 },
  { id: "csu", label: "中南大学邮箱", smtpHost: "smtp.csu.edu.cn", smtpPort: 465 },
];

/** The provider id for a mailbox the presets do not cover. */
export const EMAIL_CUSTOM_PROVIDER = "custom";

/** The preset behind a stored/provided provider id, or null for "custom" and anything unknown. */
export function emailProviderPreset(id: string): EmailProviderPreset | null {
  return EMAIL_PROVIDER_PRESETS.find((preset) => preset.id === id) ?? null;
}
