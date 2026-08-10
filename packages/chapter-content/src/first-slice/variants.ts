export const FIRST_SLICE_VARIANTS = [
  {
    variantId: 'variant.act4.incident.quiet',
    sceneId: 'scene.act4.gate-incident',
    label: '随从争执',
    lineIds: ['line.act4.incident.quiet.001'],
  },
  {
    variantId: 'variant.act4.incident.perimeter',
    sceneId: 'scene.act4.gate-incident',
    label: '马匹受惊',
    lineIds: ['line.act4.incident.perimeter.001'],
  },
  {
    variantId: 'variant.act4.incident.hold',
    sceneId: 'scene.act4.gate-incident',
    label: '从者越线',
    lineIds: ['line.act4.incident.hold.001'],
  },
  {
    variantId: 'variant.act4.incident.free',
    sceneId: 'scene.act4.gate-incident',
    label: '现场回应玩家行动',
    lineIds: ['line.act4.incident.free.001'],
  },
  {
    variantId: 'variant.act4.departure.reliable',
    sceneId: 'scene.act4.departure-echo',
    label: '说到做到',
    lineIds: ['line.act4.departure.zhang-fei.reliable'],
  },
  {
    variantId: 'variant.act4.departure.steady',
    sceneId: 'scene.act4.departure-echo',
    label: '守住位置',
    lineIds: ['line.act4.departure.zhang-fei.steady'],
  },
  {
    variantId: 'variant.act4.departure.repairing',
    sceneId: 'scene.act4.departure-echo',
    label: '失言后补救',
    lineIds: ['line.act4.departure.zhang-fei.repairing'],
  },
  {
    variantId: 'variant.act4.departure.wary',
    sceneId: 'scene.act4.departure-echo',
    label: '怪说与实事分开',
    lineIds: ['line.act4.departure.zhang-fei.wary'],
  },
] as const;
