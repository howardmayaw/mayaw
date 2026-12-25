import Phaser from 'phaser';
import { BattleScene } from './battle-scene.js';
import { UiScene } from './ui-scene.js';

window.game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: 1920, height: 1080, backgroundColor: '#1d2a24',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  disableContextMenu: true, scene: [BattleScene, UiScene]
});
