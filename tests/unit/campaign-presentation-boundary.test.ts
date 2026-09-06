import { describe, expect, it } from 'vitest';

import {
  createCampaignWorldInitialState,
  recordPlayerWorldInput,
  buildCampaignSceneArbitrationRequest,
  commitCampaignSceneArbitration,
  buildCampaignWorldEvolutionRequest,
} from '../../packages/game-domain/src/index';
import { AI_SCENE_ARBITRATION_CONTRACT_VERSION } from '../../packages/contracts/src/index';
import { projectCampaignWorldView } from '../../packages/game-runtime/src/index';
import {
  campaignDutyLabel,
  campaignInteractionPrompt,
} from '../../packages/game-runtime/src/campaign-player-presentation';

const EXPECTED_DUTY_COPY = {
  'duty.act1.field-verification': {
    label: '核对所见，报给徐庶；阵势由他来定',
    prompt: '徐庶在等你说明旗号变化：先报所见，再说你的判断。',
  },
  'duty.act2.messenger-and-escort': {
    label: '验明书信，再把疑点和送别安排说清',
    prompt: '书信已经送到：先验信，再把疑点和送别安排说清。',
  },
  'duty.act3.retinue-preparation': {
    label: '安顿人马行装，先定一路要保住什么',
    prompt: '求访还要继续：先安顿人马和行装，再说这一路要保住什么。',
  },
  'duty.act4.outer-arrangements': {
    label: '照应草庐外侧，把急报先交给关羽',
    prompt: '你守在草庐外侧：把急报的轻重和依据先交给关羽。',
  },
  'duty.act5.order-verification': {
    label: '核对军令与分工，把疑点交给孔明',
    prompt: '军令已经下达：让各部说清各自要做什么，再把疑点交给孔明。',
  },
  'duty.act6.assigned': {
    label: '听清军师分派，报明自己能守的条件',
    prompt: '战事将起：听清军师交给你的那一段，先报明你能守住的条件。',
  },
  'duty.act6.signal': {
    label: '守住约定信号，另备失联时的传法',
    prompt: '战事将起：守住约定信号，也说清失联时怎么传达。',
  },
  'duty.act6.liaison': {
    label: '把亲见敌情与路线，送到指定接应者手里',
    prompt: '敌情瞬息会变：把亲眼确认的消息，送到军师指定的接应者手里。',
  },
  'duty.act6.fire-support': {
    label: '核对风向与火势条件，再报给军师',
    prompt: '火攻等不得含混：先核对风向与火势条件，再把依据报给军师。',
  },
  'duty.act6.local-interception': {
    label: '按军令守住截击段，判断何时追、何时收',
    prompt: '局部有变：按军令守住截击段，判断何时追、何时收。',
  },
  'duty.act6.escort': {
    label: '护住在场人员，也把撤路留出来',
    prompt: '战场会乱：先护住在场人员，再把撤路留出来。',
  },
} as const;

describe('campaign presentation boundary', () => {
  it('keeps player-facing guidance out of the AI request payload', () => {
    const initial = createCampaignWorldInitialState();
    const view = projectCampaignWorldView(initial);
    const recorded = recordPlayerWorldInput(
      initial,
      'command.campaign.presentation-boundary',
      '我已核过阵门，请军师判断。',
    );
    const arbitration = buildCampaignSceneArbitrationRequest(
      recorded,
      'request.campaign.presentation-boundary.arbitration',
    );
    const state = commitCampaignSceneArbitration(recorded, arbitration, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: arbitration.requestId,
      basedOnRevision: arbitration.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'authority_duty' }],
    });
    const request = buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign.presentation-boundary.response',
      'xu-shu',
      '我已核过阵门，请军师判断。',
    );
    const serializedRequest = JSON.stringify(request);

    expect(view.scenePresentation.interaction.prompt).toContain('徐庶在等你说明旗号变化');
    expect(view.scenePresentation.dutyLabel).toBe('核对所见，报给徐庶；阵势由他来定');
    expect(serializedRequest).not.toContain('徐庶在等你报阵势');
    expect(serializedRequest).not.toContain('核对所见，报给徐庶；阵势由他来定');
  });

  it('uses concrete, positive guidance for every campaign duty', () => {
    for (const [dutyId, copy] of Object.entries(EXPECTED_DUTY_COPY)) {
      expect(campaignDutyLabel(dutyId)).toBe(copy.label);
      expect(campaignInteractionPrompt(dutyId)).toBe(copy.prompt);
    }
  });
});
