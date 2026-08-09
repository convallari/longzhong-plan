import { useState } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction } from '../use-game-web-session';

interface AiDialogueProps {
  readonly view: FirstSliceRuntimeView;
  readonly interaction: GameWebAiInteraction;
  readonly capability: 'available' | 'disabled';
  readonly busy: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSelectOption: (option: FirstSliceRuntimeOption) => void;
  readonly onClassifyDraft: () => void;
  readonly onConfirmInteraction: () => void;
  readonly onCancelAi: () => void;
  readonly onAcknowledgeAi: () => void;
}

function OptionList({
  options,
  disabled,
  onSelectOption,
}: {
  readonly options: readonly FirstSliceRuntimeOption[];
  readonly disabled: boolean;
  readonly onSelectOption: (option: FirstSliceRuntimeOption) => void;
}) {
  return (
    <div className="intent-options" aria-label="可以直接选择">
      {options.map((option, index) => (
        <button
          className="intent-option"
          type="button"
          key={option.candidateId}
          disabled={disabled}
          onClick={() => onSelectOption(option)}
        >
          <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <strong>{option.label}</strong>
          {option.summary !== null && <small>{option.summary}</small>}
        </button>
      ))}
    </div>
  );
}

function DraftComposer(props: AiDialogueProps) {
  const [composing, setComposing] = useState(false);
  const maxLength = props.view.interaction.freeText?.maxLength ?? 0;
  if (props.capability === 'disabled' || props.view.interaction.freeText === null) return null;
  const canSubmit = !props.busy && !composing && props.draft.trim().length > 0;
  return (
    <div className="intent-composer">
      <label htmlFor="playerDraft">用自己的话介入</label>
      <textarea
        id="playerDraft"
        value={props.draft}
        maxLength={maxLength}
        placeholder="可以说一句话、提出问题，或描述准备采取的行动。"
        onChange={(event) => props.onDraftChange(event.target.value)}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
      />
      <div className="draft-meta">
        <span>
          {props.draft.length}/{maxLength}
        </span>
        <button
          className="secondary-button composer-action"
          type="button"
          disabled={!canSubmit}
          onClick={props.onClassifyDraft}
        >
          说出或行动
        </button>
      </div>
    </div>
  );
}

function Progress({ text, onCancel }: { readonly text: string; readonly onCancel: () => void }) {
  return (
    <div className="ai-progress" role="status">
      <span className="progress-mark" aria-hidden="true" />
      <p>{text}</p>
      <button className="text-button" type="button" onClick={onCancel}>
        取消
      </button>
    </div>
  );
}

function InteractionState(props: AiDialogueProps) {
  const interaction = props.interaction;
  if (interaction.kind === 'classifying') {
    return <Progress text={interaction.statusText} onCancel={props.onCancelAi} />;
  }
  if (interaction.kind === 'candidate') {
    return (
      <section className="intent-confirmation">
        <p className="eyebrow">我理解为</p>
        <blockquote>{interaction.confirmationText}</blockquote>
        <div className="confirmation-actions">
          <button className="text-button" type="button" onClick={props.onCancelAi}>
            改一改
          </button>
          <button className="primary-button" type="button" onClick={props.onConfirmInteraction}>
            就这样
          </button>
        </div>
      </section>
    );
  }
  if (interaction.kind === 'saving') {
    return <Progress text="这句话正在成为你的行动…" onCancel={props.onCancelAi} />;
  }
  if (interaction.kind === 'expressing') {
    return <Progress text={interaction.statusText} onCancel={props.onCancelAi} />;
  }
  if (interaction.kind === 'complete') {
    return (
      <section className="ai-expression" aria-live="polite">
        <div className="speaker-response">
          <strong>{interaction.speakerName}</strong>
          <p>{interaction.text}</p>
        </div>
        <button
          className="primary-button expression-continue"
          type="button"
          onClick={props.onAcknowledgeAi}
        >
          继续
        </button>
      </section>
    );
  }
  return null;
}

export function AiDialogue(props: AiDialogueProps) {
  const active =
    props.interaction.kind !== 'idle' && props.interaction.kind !== 'classification_failed';
  return (
    <div className="intent-entry">
      {active ? (
        <InteractionState {...props} />
      ) : (
        <>
          {props.interaction.kind === 'classification_failed' && (
            <p className="status-message status-message--error" role="alert">
              {props.interaction.message}
            </p>
          )}
          <DraftComposer {...props} />
          <OptionList
            options={props.view.options}
            disabled={props.busy}
            onSelectOption={props.onSelectOption}
          />
        </>
      )}
    </div>
  );
}
