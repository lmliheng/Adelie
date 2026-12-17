/**
 * 语音和翻译 (admin only, server-global): the one Settings page holding the deployment's keys
 * for speech recognition, real-time voice and plugin-document translation.
 *
 * Each service keeps its own form, its own Save and its own API endpoint — the three keys may
 * come from different providers — and the page stacks the three blocks so the operator finds
 * every key in one place. The heading and description of each block live inside the section
 * components themselves.
 */
import { AsrSection } from "./asr-section";
import { RealtimeSection } from "./realtime-section";
import { TranslationSection } from "./translation-section";

export function SpeechTranslationSection() {
  return (
    <div className="space-y-10">
      <AsrSection />
      <RealtimeSection />
      <TranslationSection />
    </div>
  );
}
