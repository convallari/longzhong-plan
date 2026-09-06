export const BUILD_ENVIRONMENT_KEYS = [
  'LONGZHONG_AI_GATEWAY_URL',
  'LONGZHONG_MINIGAME_URL',
] as const;

export type BuildEnvironmentKey = (typeof BUILD_ENVIRONMENT_KEYS)[number];

export function readBuildEnvironmentValue(
  key: BuildEnvironmentKey,
  environment: Readonly<Record<string, string | undefined>> = process.env,
): string | null {
  const value = environment[key]?.trim();
  return value === undefined || value === '' ? null : value;
}
