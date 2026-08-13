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
  if (mode === 'preview' || mode === 'production' || mode === 'test') return mode;
  return 'development';
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), playerBundleBoundary()],
  define: {
    'globalThis.__LONGZHONG_APP_ENVIRONMENT__': JSON.stringify(appEnvironment(mode)),
    'globalThis.__LONGZHONG_AI_GATEWAY_URL__': JSON.stringify(
      readBuildEnvironmentValue('LONGZHONG_AI_GATEWAY_URL'),
    ),
  },
  build: {
    outDir: mode === 'preview' ? '../../dist/game-web-preview' : '../../dist/game-web',
    emptyOutDir: true,
    sourcemap: false,
  },
}));
