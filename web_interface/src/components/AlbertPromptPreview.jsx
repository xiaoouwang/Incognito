/**
 * Editable Albert chat prompt (system + user) for generative modes.
 * Defaults stay live-generated until the user edits; Reset restores them.
 */
export default function AlbertPromptPreview({
  title,
  hint = "",
  systemPrompt = "",
  userPrompt = "",
  systemOpen = false,
  userOpen = true,
  editable = true,
  dirty = false,
  onSystemChange,
  onUserChange,
  onReset,
  resetLabel = "Reset to generated",
  systemLabel = "system",
  userLabel = "user",
  editedLabel = "edited",
}) {
  const canEdit = Boolean(editable && onSystemChange && onUserChange);

  return (
    <div className={`gen-prompt-preview${dirty ? " is-dirty" : ""}`}>
      <div className="gen-prompt-preview-header">
        <strong>
          {title}
          {dirty ? <span className="gen-prompt-edited">{editedLabel}</span> : null}
        </strong>
        <span className="gen-prompt-preview-actions">
          {hint ? <span>{hint}</span> : null}
          {canEdit && dirty && onReset ? (
            <button type="button" className="link-button" onClick={onReset}>
              {resetLabel}
            </button>
          ) : null}
        </span>
      </div>
      <details className="gen-prompt-block" open={systemOpen}>
        <summary>{systemLabel}</summary>
        {canEdit ? (
          <textarea
            className="gen-prompt-textarea"
            value={systemPrompt}
            onChange={(event) => onSystemChange(event.target.value)}
            spellCheck={false}
            rows={6}
            translate="no"
          />
        ) : (
          <pre className="gen-prompt-pre" translate="no">
            {systemPrompt || "—"}
          </pre>
        )}
      </details>
      <details className="gen-prompt-block" open={userOpen}>
        <summary>{userLabel}</summary>
        {canEdit ? (
          <textarea
            className="gen-prompt-textarea gen-prompt-textarea-user"
            value={userPrompt}
            onChange={(event) => onUserChange(event.target.value)}
            spellCheck={false}
            rows={12}
            translate="no"
          />
        ) : (
          <pre className="gen-prompt-pre" translate="no">
            {userPrompt || "—"}
          </pre>
        )}
      </details>
    </div>
  );
}
