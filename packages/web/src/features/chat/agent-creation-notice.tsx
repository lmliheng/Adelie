/**
 * The strip above the composer in a conversation that only existed to create an agent with AI
 * (see lib/agent-creation-chat.ts): the run has settled, the conversation has done its job, and
 * it would otherwise stay in the sidebar looking like any other chat.
 *
 * It is a strip rather than a dialog because it belongs to the conversation on screen and can
 * wait — the person may come back to this page long after the run finished, and a modal that
 * greets them would be in the way. Deleting is the caller's job (the chat page runs the same
 * path the sidebar's delete takes); this component only draws the question, its busy state and
 * a refusal left by a failed DELETE.
 */
import { Button, NoticeStrip } from "@adelie/ui";
import { S } from "../../lib/strings";

export function AgentCreationNotice({
  deleting = false,
  refusal = null,
  onDelete,
  onKeep,
}: {
  /** A DELETE is in flight: the primary button shows its spinner. */
  deleting?: boolean;
  /** Why the last DELETE did not land, shown in place of nothing. */
  refusal?: string | null;
  onDelete: () => void;
  onKeep: () => void;
}) {
  return (
    <NoticeStrip tone="info" className="anim-fade mb-2 rounded-md border px-3 py-2 text-xs">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div data-slot="body" className="min-w-0 flex-1">
          <p data-slot="title" className="font-medium">
            {S.chat.agentCreationNoticeTitle}
          </p>
          <p className="mt-0.5 opacity-80">{S.chat.agentCreationNoticeBody}</p>
          {refusal !== null && (
            <p role="alert" className="mt-1 font-medium">
              {S.common.refused(refusal)}
            </p>
          )}
        </div>
        <div data-slot="actions" className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
          <Button variant="ghost" size="sm" disabled={deleting} onClick={onKeep}>
            {S.chat.agentCreationNoticeKeep}
          </Button>
          <Button variant="danger" size="sm" loading={deleting} onClick={onDelete}>
            {S.chat.deleteSession}
          </Button>
        </div>
      </div>
    </NoticeStrip>
  );
}
