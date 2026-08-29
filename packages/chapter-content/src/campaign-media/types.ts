export type CampaignMediaLayout = 'wide-10-3' | 'portrait-2-3' | 'strategy-map';

export type CampaignMediaRole = 'act_intro' | 'story_illustration' | 'act_recap';

export type CampaignMediaPlacement =
  | { readonly kind: 'act_entry' }
  | { readonly kind: 'scene_entry'; readonly sceneId: string }
  | { readonly kind: 'attractor'; readonly attractorId: string }
  | { readonly kind: 'act_recap' };

interface CampaignMediaBase {
  readonly pageId: string;
  readonly mediaId: string;
  readonly actId: string;
  readonly role: CampaignMediaRole;
  readonly layout: CampaignMediaLayout;
  readonly placement: CampaignMediaPlacement;
  readonly alt: string;
  readonly caption: string;
  readonly narrative: readonly string[];
}

export interface CampaignStrategyBackdrop {
  readonly mediaId: string;
  readonly src: string;
  readonly alt: string;
  readonly objectPosition: string;
}

export type CampaignMediaDefinition =
  | (CampaignMediaBase & {
      readonly kind: 'image';
      readonly src: string;
      readonly objectPosition: string;
    })
  | (CampaignMediaBase & {
      readonly kind: 'placeholder';
      readonly brief: string;
    })
  | (CampaignMediaBase & {
      readonly kind: 'strategy_map';
      readonly backdrop?: CampaignStrategyBackdrop;
    });
