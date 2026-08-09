import { useEffect, useState } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction } from '../use-game-web-session';
import { shouldLeadWithFreeText } from './player-interaction-policy';
import { ProgressiveText } from './progressive-text';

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
  const [showMore, setShowMore] = useState(false);
  const suggested = options.filter((option) => option.suggested);
  const additional = options.filter((option) => !option.suggested);
  useEffect(() => setShowMore(false), [options]);
  const onlyContinue = options.every((option) => option.kind === 'continue');
  const visible =
    onlyContinue || !freeTextPrimary
      ? showMore
        ? [...suggested, ...additional]
        : suggested
      : showMore
        ? [...suggested, ...additional]
        : [];
  const hasHiddenDirections = !onlyContinue && freeTextPrimary;
  return (
    <div className="intent-options" aria-label="可选回应方向">
      {visible.length > 0 && !onlyContinue && <p className="intent-options__label">可选回应方向</p>}
      {visible.map((option) => (
        <button
          className={`intent-option intent-option--${option.kind}`}
          type="button"
          key={option.candidateId}
          disabled={disabled}
          onClick={() => onSelectOption(option)}
        >
          <strong>{option.label}</strong>
          {showMore && option.summary !== null && <small>{option.summary}</small>}
        </button>
      ))}
      {(additional.length > 0 || hasHiddenDirections) && (
        <button
          className="text-button intent-options__more"
          type="button"
          disabled={disabled}
          aria-expanded={showMore}
          onClick={() => setShowMore((current) => !current)}
        >
          {showMore
            ? '收起回应方向'
            : freeTextPrimary
              ? '不知道怎么回应？看看可选方向'
              : `再看 ${additional.length} 种回应方向`}
        </button>
      )}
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
          确认我的意思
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
      <section className="ai-expression">
        <p className="visually-hidden" aria-live="polite">
          {interaction.observableReaction} {interaction.speakerName}：{interaction.text}
          {interaction.transitionText}
        </p>
        {props.view.page.character === null && (
          <p className="ai-observable-reaction" aria-hidden="true">
            {interaction.observableReaction}
          </p>
        )}
        <div className="speaker-response">
          <strong aria-hidden="true">{interaction.speakerName}</strong>
          <p>
            <ProgressiveText text={interaction.text} />
          </p>
        </div>
        {interaction.transitionText !== null && (
          <p className="scene-transition" aria-hidden="true">
            {interaction.transitionText}
          </p>
        )}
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
  const freeTextPrimary = shouldLeadWithFreeText(
    props.capability,
    props.view.interaction.freeText,
    props.view.options,
  );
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
            freeTextPrimary={freeTextPrimary}
          />
        </>
      )}
    </div>
  );
}
