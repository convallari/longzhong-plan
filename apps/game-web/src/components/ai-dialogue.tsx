import { useState } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction } from '../game-web-session-types';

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
  freeTextPrimary,
}: {
  readonly options: readonly FirstSliceRuntimeOption[];
  readonly disabled: boolean;
  readonly onSelectOption: (option: FirstSliceRuntimeOption) => void;
  readonly freeTextPrimary: boolean;
}) {
  const visible = freeTextPrimary
    ? options.filter((option) => option.kind === 'continue')
    : options;
  if (visible.length === 0) return null;
  return (
    <div className="intent-options" aria-label="当前可执行动作">
      {visible.map((option) => (
        <button
          className={`intent-option intent-option--${option.kind}`}
          type="button"
          key={option.candidateId}
          disabled={disabled}
          onClick={() => onSelectOption(option)}
        >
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
  if (props.view.interaction.freeText === null) return null;
  const canSubmit = !props.busy && !composing && props.draft.trim().length > 0;
  return (
    <div className="intent-composer">
      <label htmlFor="playerDraft">直接介入</label>
      <p className="intent-composer__prompt">{props.view.interaction.freeText?.prompt}</p>
      <textarea
        id="playerDraft"
        value={props.draft}
        maxLength={maxLength}
        placeholder="直接说一句话、问一个问题，或写下此刻准备采取的行动。"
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
          介入现场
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
  if (interaction.kind === 'saving') {
    return <Progress text="这句话正在成为你的行动…" onCancel={props.onCancelAi} />;
  }
  if (interaction.kind === 'expressing') {
    return <Progress text={interaction.statusText} onCancel={props.onCancelAi} />;
  }
  if (interaction.kind === 'complete' || interaction.kind === 'ambient') return null;
  return null;
}

export function AiDialogue(props: AiDialogueProps) {
  const active = props.interaction.kind !== 'idle' && props.interaction.kind !== 'ambient';
  const freeTextPrimary = props.view.interaction.freeText !== null;
  return (
    <div className="intent-entry">
      {active ? (
        <InteractionState {...props} />
      ) : (
        <>
          <DraftComposer {...props} />
          <OptionList
            options={props.view.options}
            disabled={props.busy}
            onSelectOption={props.onSelectOption}
            freeTextPrimary={freeTextPrimary}
          />
        </>
      )}
    </div>
  );
}
