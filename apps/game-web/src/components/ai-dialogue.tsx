import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction } from '../use-game-web-session';

interface AiDialogueProps {
  readonly view: FirstSliceRuntimeView;
  readonly interaction: GameWebAiInteraction;
  readonly capability: 'available' | 'disabled';
  readonly busy: boolean;
  readonly retryAvailable: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSelectOption: (option: FirstSliceRuntimeOption) => void;
  readonly onClassifyDraft: () => void;
  readonly onConfirmIntent: () => void;
  readonly onCancelAi: () => void;
  readonly onAcknowledgeAi: () => void;
}

function IntentOptions({
  options,
  disabled,
  onSelectOption,
}: Pick<AiDialogueProps, 'onSelectOption'> & {
  readonly options: readonly FirstSliceRuntimeOption[];
  readonly disabled: boolean;
}) {
  return (
    <div className="intent-options" aria-label="也可以直接选择最接近的意思">
      <p className="intent-options__label">也可以直接选择意思</p>
      {options.map((option, index) => (
        <button
          className="intent-option"
          type="button"
          key={option.actionId}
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
  const limit = Math.min(props.view.freeText?.maxLength ?? 280, 280);
  const canClassify =
    props.capability === 'available' && props.draft.trim().length > 0 && !props.busy;
  return (
    <div className="intent-composer">
      <label htmlFor="playerDraft">你想怎样回应张飞？</label>
      <textarea
        id="playerDraft"
        value={props.draft}
        maxLength={limit}
        disabled={props.busy}
        aria-describedby="playerDraftHelp playerDraftCount"
        onChange={(event) => props.onDraftChange(event.target.value)}
      />
      <div className="draft-meta">
        <span id="playerDraftHelp">
          {props.capability === 'available'
            ? '先理解你的意思，再由你亲自确认；未确认不会改变剧情。'
            : '当前不能理解自由表达，草稿仍保留；可从固定意思中继续。'}
        </span>
        <span id="playerDraftCount">
          {props.draft.length}/{limit}
        </span>
      </div>
      <button
        className="primary-button composer-action"
        type="button"
        disabled={!canClassify}
        aria-disabled={!canClassify}
        onClick={props.onClassifyDraft}
      >
        理解这句话
      </button>
    </div>
  );
}

function CandidateCard(props: AiDialogueProps) {
  if (props.interaction.kind !== 'candidate') return null;
  return (
    <section className="intent-confirmation" aria-labelledby="intentConfirmationTitle">
      <p className="eyebrow">待你确认</p>
      <h3 id="intentConfirmationTitle">我会把你的意思理解为</h3>
      <blockquote>{props.interaction.confirmationText}</blockquote>
      <p>只有按下确认后，这个意思才会进入人物记忆与自动存档。</p>
      <div className="confirmation-actions">
        <button
          className="text-button"
          type="button"
          disabled={props.busy}
          onClick={props.onCancelAi}
        >
          返回修改
        </button>
        <button
          className="primary-button"
          type="button"
          disabled={props.busy || props.retryAvailable}
          onClick={props.onConfirmIntent}
        >
          按此意思说
        </button>
      </div>
    </section>
  );
}

function ProgressCard(props: AiDialogueProps) {
  const interaction = props.interaction;
  if (interaction.kind === 'classifying') {
    return (
      <div className="ai-waiting-stack">
        <section className="ai-progress" aria-live="polite" aria-busy="true">
          <span className="progress-mark" aria-hidden="true" />
          <div>
            <p className="eyebrow">正在理解</p>
            <p>{interaction.statusText}</p>
          </div>
          <button className="text-button" type="button" onClick={props.onCancelAi}>
            取消等待
          </button>
        </section>
        <IntentOptions
          options={props.view.options.filter((option) => option.kind === 'intent')}
          disabled={false}
          onSelectOption={props.onSelectOption}
        />
      </div>
    );
  }
  if (interaction.kind === 'saving') {
    return (
      <section className="ai-progress" aria-live="polite" aria-busy="true">
        <span className="progress-mark" aria-hidden="true" />
        <div>
          <p className="eyebrow">正在确认行动</p>
          <p>正在先保存“{interaction.confirmationText}”……</p>
        </div>
      </section>
    );
  }
  if (interaction.kind === 'expressing') {
    return (
      <section className="ai-expression" aria-live="polite" aria-busy="true">
        <p className="eyebrow">行动已经保存</p>
        <p className="confirmed-meaning">你表达的是：{interaction.confirmationText}</p>
        <div className="ai-progress ai-progress--inline">
          <span className="progress-mark" aria-hidden="true" />
          <p>{interaction.statusText}</p>
        </div>
        <button className="secondary-button" type="button" onClick={props.onCancelAi}>
          采用固定回应
        </button>
      </section>
    );
  }
  return null;
}

function CompletedExpression(props: AiDialogueProps) {
  if (props.interaction.kind !== 'complete') return null;
  return (
    <section className="ai-expression" aria-labelledby="aiExpressionTitle" aria-live="polite">
      <div className="expression-source">
        <span>{props.interaction.source === 'fixed' ? '固定回应' : '生成表达'}</span>
      </div>
      <p className="confirmed-meaning">你刚才表达的是：{props.interaction.confirmationText}</p>
      <div className="speaker-response">
        <strong id="aiExpressionTitle">{props.interaction.speakerName}</strong>
        <p>{props.interaction.text}</p>
      </div>
      {props.interaction.notice !== null && (
        <p className="expression-notice">{props.interaction.notice}</p>
      )}
      <button
        className="primary-button expression-continue"
        type="button"
        onClick={props.onAcknowledgeAi}
      >
        继续门首职责
      </button>
    </section>
  );
}

export function AiDialogue(props: AiDialogueProps) {
  const interaction = props.interaction;
  if (interaction.kind === 'candidate') return <CandidateCard {...props} />;
  if (
    interaction.kind === 'classifying' ||
    interaction.kind === 'saving' ||
    interaction.kind === 'expressing'
  ) {
    return <ProgressCard {...props} />;
  }
  if (interaction.kind === 'complete') return <CompletedExpression {...props} />;
  return (
    <div className="intent-entry">
      {interaction.kind === 'classification_failed' && (
        <div className="status-message status-message--error" role="alert">
          {interaction.message}
        </div>
      )}
      <DraftComposer {...props} />
      <IntentOptions
        options={props.view.options.filter((option) => option.kind === 'intent')}
        disabled={props.busy}
        onSelectOption={props.onSelectOption}
      />
    </div>
  );
}
