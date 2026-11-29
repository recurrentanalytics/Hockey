import { choice } from '../ui/menu.js';
import { MenuScene } from './menuScene.js';
import { ControlsScene } from './controls.js';
import { toggleFullscreen, isFullscreen, canFullscreen } from '../engine/fullscreen.js';

// Sound, picture and the device. What belongs to a match (teams, rules, length, level) is in the game menu.
export class SettingsScene extends MenuScene {
  constructor(app) {
    super(app, {
      title: 'EINSTELLUNGEN',
      top: 46,
      width: 230,
      items: [
        { label: 'STEUERUNG', value: () => '>', onSelect: () => app.push(new ControlsScene(app)) },
        choice('TON', 'sound'),
        choice('TOR-WIEDERHOLUNG', 'replays'),
        choice('TOUCH-STEUERUNG', 'touchControls'),
        choice('PIXELGENAU', 'pixelPerfect', () => app.display.resize()),
        { label: 'VOLLBILD', value: () => (!canFullscreen() ? '-' : isFullscreen() ? 'AN' : 'AUS'), disabled: () => !canFullscreen(), onSelect: toggleFullscreen, onLeft: toggleFullscreen, onRight: toggleFullscreen },
        choice('AUTO-VOLLBILD', 'autoFullscreen'),
        { label: 'ZURÜCK', onSelect: () => app.pop() },
      ],
    });
  }
}
