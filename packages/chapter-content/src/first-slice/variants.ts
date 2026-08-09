export const FIRST_SLICE_VARIANTS = [
  {
    variantId: 'variant.act4.departure.reliable',
    sceneId: 'scene.act4.departure-echo',
    label: '说到做到',
    lineIds: ['line.act4.departure.zhang-fei.reliable', 'line.act4.departure.system.reliable'],
  },
  {
    variantId: 'variant.act4.departure.steady',
    sceneId: 'scene.act4.departure-echo',
    label: '知道守分',
    lineIds: ['line.act4.departure.zhang-fei.steady', 'line.act4.departure.system.steady'],
  },
  {
    variantId: 'variant.act4.departure.repairing',
    sceneId: 'scene.act4.departure-echo',
    label: '失言后补救',
    lineIds: ['line.act4.departure.zhang-fei.repairing', 'line.act4.departure.system.repairing'],
  },
] as const;
