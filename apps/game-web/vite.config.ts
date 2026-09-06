import react from '@vitejs/plugin-react-swc';
import { readBuildEnvironmentValue } from '@longzhong/config/build-environment';
import { defineConfig, type Plugin } from 'vite';

const FORBIDDEN_PLAYER_MODULES = ['/apps/dev-studio/', '/tests/', 'test-fixtures'];

function playerBundleBoundary(): Plugin {
  return {
    name: 'longzhong-player-bundle-boundary',
    generateBundle() {
      const forbidden = [...this.getModuleIds()].find((moduleId) => {
        const normalized = moduleId.replaceAll('\\', '/');
        return FORBIDDEN_PLAYER_MODULES.some((segment) => normalized.includes(segment));
      });
      if (forbidden !== undefined) {
        this.error(`Player bundle resolved a forbidden module: ${forbidden}`);
      }
    },
  };
}

function appEnvironment(mode: string): 'development' | 'preview' | 'production' | 'test' {
  const normalizedMode = mode === 'site' ? 'production' : mode;
  if (
    normalizedMode === 'preview' ||
    normalizedMode === 'production' ||
    normalizedMode === 'test'
  ) {
    return normalizedMode;
  }
  return 'development';
}

function scriptLiteral(value: string | null): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

function browserBuildConfig(mode: string): Plugin {
  const environment = appEnvironment(mode);
  const gatewayUrl = readBuildEnvironmentValue('LONGZHONG_AI_GATEWAY_URL');
  const minigameUrl = readBuildEnvironmentValue('LONGZHONG_MINIGAME_URL');
  const gatewayExpression =
    mode === 'site' ? 'globalThis.location.origin' : scriptLiteral(gatewayUrl);
  return {
    name: 'longzhong-browser-build-config',
    transformIndexHtml() {
      return [
        {
          tag: 'script',
          children: `globalThis.__LONGZHONG_APP_ENVIRONMENT__=${scriptLiteral(environment)};\nglobalThis.__LONGZHONG_AI_GATEWAY_URL__=${gatewayExpression};\nglobalThis.__LONGZHONG_MINIGAME_URL__=${scriptLiteral(minigameUrl)};`,
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => ({
  root: import.meta.dirname,
  plugins: [browserBuildConfig(mode), react(), playerBundleBoundary()],
  build: {
    outDir:
      mode === 'site'
        ? '../../dist/client'
        : mode === 'preview'
          ? '../../dist/game-web-preview'
          : '../../dist/game-web',
    emptyOutDir: true,
    sourcemap: false,
  },
}));
