import type Phaser from 'phaser';
import { EMPTY_INPUT } from './game/types';
import { createGame, type GameScene } from './game/GameScene';
import { App } from './ui/app';
import './styles.css';

function showBootError(message: string): void {
  const el = document.getElementById('boot-error');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
}

function boot(): void {
  let game: Phaser.Game | null = null;
  let attached = false;

  const app: App = new App({
    onSceneReady: () => {
      if (attached) return;
      const attach = (): void => {
        if (attached) return;
        if (!game) {
          window.setTimeout(attach, 8);
          return;
        }
        try {
          const scene = game.scene.getScene('GameScene') as GameScene;
          if (!scene || !scene.sys) {
            window.setTimeout(attach, 8);
            return;
          }
          attached = true;
          app.attachScene(scene);
        } catch {
          window.setTimeout(attach, 8);
        }
      };
      attach();
    },
  });

  try {
    game = createGame({
      sampleInput: () => app.bridge.sampleInput() ?? EMPTY_INPUT,
      onSimEvents: (events) => app.bridge.onSimEvents(events),
      onLevelComplete: (stats) => app.bridge.onLevelComplete(stats),
      onSceneReady: () => app.bridge.onSceneReady(),
    });
  } catch (err) {
    console.error(err);
    showBootError('Afterimage could not start its renderer in this browser. Try a current version of Chrome, Edge or Firefox with hardware acceleration enabled.');
    return;
  }

  window.setTimeout(() => {
    if (!attached) {
      showBootError('The archive is taking too long to open. Reload the page, or check that WebGL / Canvas is available in this browser.');
    }
  }, 10000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
