/**
 * Translation (admin only, server-global): the OpenAI-compatible endpoint, model and key behind
 * the on-demand Chinese translation of plugin documentation, on the same page as the speech
 * keys. Three fields written together by one PUT, so a rejected field writes nothing.
 *
 * The key is write-only, exactly as the speech keys above are: the read carries `hasKey`, never
 * the key, so the field starts empty on every visit and an empty one means "keep what is
 * stored". An empty stored key is not a broken configuration — translation then falls back to
 * the Project's default model — which is why the state line says so rather than showing an error.
 *
 * "Test connection" runs one minimal chat completion against the fields ON SCREEN rather than
 * the stored ones — saving a key just to find out whether it works is the wrong order — and a
 * save follows itself with one so a configuration that cannot connect is never left looking
 * finished. Saving takes effect on the next translation; there is nothing to restart.
 */
import { useCallback, useEffect, useState } from "react";
import type { TranslationConfig, TranslationTestResponse } from "@adelie/server/api";
import { Button, Input, PasswordInput, SettingsSection, toastInfo, toastSuccess } from "@adelie/ui";
import * as api from "../../api/endpoints";
import { ApiError } from "../../api/client";
import { apiErrorText, refusalText } from "../../lib/api-error";
import { S } from "../../lib/strings";
import { toneInk } from "../../lib/tone";
import { translationProbeFailureText } from "./translation-probe";

type Field = "baseUrl" | "model" | "apiKey";

/** Which slot a refused save's sentence lands in: one field, or the form as a whole. */
const FIELD_CODES: Readonly<Record<string, Field>> = {
  invalid_translation_base_url: "baseUrl",
  invalid_translation_model: "model",
  invalid_translation_api_key: "apiKey",
};

export function TranslationSection() {
  /** The stored config as hydrated on mount (null until then) — the no-change baseline. */
  const [stored, setStored] = useState<TranslationConfig | null>(null);
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [fieldError, setFieldError] = useState<{ field: Field; text: string } | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [loadRefusal, setLoadRefusal] = useState<string | null>(null);
  /** The last connectivity check's answer, drawn under the key's state; cleared by an edit. */
  const [check, setCheck] = useState<TranslationTestResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  const adopt = useCallback((next: TranslationConfig) => {
    setStored(next);
    setBaseUrl(next.baseUrl);
    setModel(next.model);
    // Never populated: the value is write-only, so the field is for a new key alone.
    setApiKey("");
    setFieldError(null);
    setRefusal(null);
    setLoadRefusal(null);
    setCheck(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await api.getTranslationConfig();
        if (!cancelled) adopt(res.config);
      } catch (e: unknown) {
        if (!cancelled) setLoadRefusal(apiErrorText(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [adopt]);

  /** The fields as one body: the typed key only when there is one, an empty box meaning "stored". */
  const fields = () => ({
    baseUrl: baseUrl.trim(),
    model: model.trim(),
    ...(apiKey.trim() !== "" ? { apiKey: apiKey.trim() } : {}),
  });

  /** A refusal both verbs share: the offending field, or the line above the buttons. */
  const showRefusal = (e: unknown): void => {
    const text = refusalText(e);
    const field = e instanceof ApiError ? FIELD_CODES[e.code] : undefined;
    if (field !== undefined) setFieldError({ field, text });
    else setRefusal(text);
  };

  /**
   * Ask the service whether it will take what is on screen. `ok: false` comes back as a result
   * rather than as a failure — the check ran, and what it found is either the provider's own
   * sentence or a code the app phrases in the reader's language (`translation-probe.ts`).
   */
  const runCheck = async () => {
    if (stored === null) return;
    setTesting(true);
    setFieldError(null);
    setRefusal(null);
    setCheck(null);
    try {
      setCheck(await api.testTranslationConfig(fields()));
    } catch (e: unknown) {
      showRefusal(e);
    } finally {
      setTesting(false);
    }
  };

  const save = async () => {
    if (stored === null) return;
    const next = fields();
    if (
      next.baseUrl === stored.baseUrl &&
      next.model === stored.model &&
      next.apiKey === undefined
    ) {
      toastInfo(S.common.noChangesToSave);
      return;
    }
    setBusy(true);
    setFieldError(null);
    setRefusal(null);
    try {
      const res = await api.putTranslationConfig(next);
      adopt(res.config);
      toastSuccess(S.common.saved);
      // A saved configuration that cannot connect is the state worth catching here rather than
      // at the first translation; the fields have not changed, so this checks what was stored.
      void runCheck();
    } catch (e: unknown) {
      showRefusal(e);
    } finally {
      setBusy(false);
    }
  };

  /** The edit this field invalidates: its own error, and any verdict on the fields as a whole. */
  const edited = (clear: () => void) => {
    clear();
    if (fieldError !== null) setFieldError(null);
    if (check !== null) setCheck(null);
  };

  const hydrated = stored !== null;
  const checkText =
    check === null
      ? ""
      : check.ok
        ? S.settings.translationTestOk(check.endpoint)
        : S.settings.translationTestFailed(check.endpoint) + translationProbeFailureText(check);
  return (
    <SettingsSection
      actions={
        <>
          <Button
            size="sm"
            variant="secondary"
            disabled={!hydrated || busy || testing}
            loading={testing}
            loadingLabel={S.settings.translationTestRunning}
            onClick={() => void runCheck()}
          >
            {S.settings.translationTest}
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!hydrated || busy || testing}
            onClick={() => void save()}
          >
            {S.common.save}
          </Button>
        </>
      }
    >
      <div className="space-y-1">
        <h3 className="text-sm font-medium text-fg">{S.settings.translationBlockTitle}</h3>
        <p className="text-xs text-fg-muted">{S.settings.translationInfo}</p>
      </div>
      {loadRefusal !== null && (
        <p
          role="alert"
          data-tooltip={loadRefusal}
          data-tooltip-content="text"
          className={`line-clamp-2 break-words text-xs ${toneInk.danger}`}
        >
          {loadRefusal}
        </p>
      )}
      <Input
        label={S.settings.translationBaseUrl}
        required
        size="sm"
        type="url"
        inputMode="url"
        placeholder="https://tokendance.space/gateway/v1"
        hint={S.settings.translationBaseUrlHint}
        value={baseUrl}
        disabled={!hydrated}
        {...(fieldError?.field === "baseUrl" ? { error: fieldError.text } : {})}
        onChange={(e) => edited(() => setBaseUrl(e.target.value))}
      />
      <Input
        label={S.settings.translationModel}
        required
        size="sm"
        placeholder="deepseek-v4.1-flash"
        hint={S.settings.translationModelHint}
        value={model}
        disabled={!hydrated}
        {...(fieldError?.field === "model" ? { error: fieldError.text } : {})}
        onChange={(e) => edited(() => setModel(e.target.value))}
      />
      <PasswordInput
        label={S.settings.translationApiKey}
        size="sm"
        autoComplete="off"
        hint={S.settings.translationApiKeyHint}
        value={apiKey}
        disabled={!hydrated}
        {...(fieldError?.field === "apiKey" ? { error: fieldError.text } : {})}
        onChange={(e) => edited(() => setApiKey(e.target.value))}
      />
      {/* Whether a key is stored is the one thing this field cannot show: it is always empty
          above, by design. Without this line a configured server looks unconfigured. */}
      {hydrated && (
        <p className="text-xs text-fg-muted">
          {stored.hasKey ? S.settings.translationKeyStored : S.settings.translationKeyMissing}
        </p>
      )}
      {/* What the last check found, under the state it is about. A failure this product named is
          phrased in the reader's language; the provider's own sentence is shown as it came,
          because it names what is wrong at the provider and that is where it is fixed. */}
      {check !== null && (
        <p
          {...(check.ok ? {} : { role: "alert" })}
          data-tooltip={checkText}
          data-tooltip-content="text"
          className={`line-clamp-2 break-words text-xs ${
            check.ok ? "text-fg-muted" : toneInk.danger
          }`}
        >
          {checkText}
        </p>
      )}
      {refusal !== null && (
        <p
          role="alert"
          data-tooltip={S.common.refused(refusal)}
          data-tooltip-content="text"
          className={`line-clamp-2 break-words text-xs ${toneInk.danger}`}
        >
          {S.common.refused(refusal)}
        </p>
      )}
    </SettingsSection>
  );
}
