export type BrowserSaveErrorCode =
  'corrupt' | 'quota' | 'slot_mismatch' | 'storage_unavailable' | 'writer_lock_lost';

export class BrowserSaveError extends Error {
  constructor(
    readonly code: BrowserSaveErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'BrowserSaveError';
  }
}

export function browserSaveMessage(error: unknown): string {
  if (!(error instanceof BrowserSaveError)) return '发生了无法识别的本地错误，请重试。';
  switch (error.code) {
    case 'corrupt':
      return '这个存档已经损坏，无法继续读取。你可以返回目录后删除它。';
    case 'quota':
      return '浏览器没有足够空间写入存档。请释放空间后重试。';
    case 'slot_mismatch':
      return '存档槽位与内容不一致，为避免覆盖错误进度，已经停止读取。';
    case 'storage_unavailable':
      return '浏览器存储当前不可用。请检查隐私设置或稍后重试。';
    case 'writer_lock_lost':
      return '存档会话已被外部修改。请重新载入页面后继续。';
  }
}
