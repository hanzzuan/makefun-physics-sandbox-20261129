// Screenshot scenes for Tumbleworks.
// `?scene=title|build|collapse|result` builds a real yard with the same
// world builders the player uses, so every screenshot is a genuine render
// of this game's own code — never a drawing made for the screenshot.

import { sceneBuild, sceneCollapse, sceneResult } from './world.js';

/** The scene named by the page's ?scene= query, or null for normal play. */
export function sceneFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene');
  if (['title', 'build', 'collapse', 'result'].includes(scene)) return scene;
  return null;
}

/**
 * Set up `engine` for the named scene and say how the game should present
 * it: whether physics runs, which screen shows, and what the score reads.
 */
export function applyScene(engine, scene) {
  if (scene === 'build') {
    const demo = sceneBuild(engine);
    return {
      running: false,
      screen: 'play',
      score: 0,
      dragFrom: demo.dragFrom,
      dragTo: demo.dragTo,
      note: 'A tower half-built on the pad — drag a beam to finish it.',
    };
  }
  if (scene === 'collapse') {
    sceneCollapse(engine);
    return {
      running: true,
      screen: 'play',
      score: 15,
      note: 'The wrecker is through the tower — watch it come down!',
    };
  }
  if (scene === 'result') {
    const demo = sceneResult(engine);
    return {
      running: false,
      screen: 'result',
      score: demo.standing * 10,
      standing: demo.standing,
      total: demo.total,
      note: 'Shake test over — count what is still standing.',
    };
  }
  // 'title' (and the default): a lively starter yard behind the title card.
  return { running: false, screen: 'title', score: 0, note: '' };
}
