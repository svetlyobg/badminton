import type { Difficulty, ShotType } from './config';

export type Language = 'en' | 'bg';

const STORAGE_KEY = 'badminton_lang';

export const TRANSLATIONS = {
  en: {
    gameTitle: 'POV Badminton',
    gameSubtitle: 'Backyard Federball',
    loading: 'Loading...',
    playerName: 'YOU',
    opponentName: 'VANKO',

    // Start / Pause / Match Over menus
    clickToPlay: 'Click to play',
    tapToPlay: 'Tap to play',
    paused: 'Paused',
    resume: 'Resume',
    restartMatch: 'Restart match',
    playAgain: 'Play again',
    difficultyLabel: 'Difficulty',
    diffEasy: 'Easy',
    diffNormal: 'Normal',
    diffHard: 'Hard',
    languageToggle: 'BG / EN',
    youWin: 'YOU WIN!',
    opponentWins: 'VANKO WINS!',

    // Controls hint
    controlsHintEasy:
      'WASD: Move • Mouse: Aim • Left Click: Hit • Shift+Click: Drop / Net Shot • Right Click: Smash • M: Mode • N: Sound • Esc: Pause',
    controlsHintManual:
      'WASD: Move • Mouse: Swing • Shift: Drop / Net Shot • Hold Left Click: Smash • M: Mode • N: Sound • Esc: Pause',
    controlsHintTouch:
      'Touch & drag to aim, release to hit • DROP / SMASH buttons bottom-right',
    modeEasy: 'Easy',
    modeManual: 'Manual',
    modeShortLabel: 'Mode',

    // Touch & mobile UI
    rotatePhone: 'Rotate your phone',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',
    pauseButton: 'Pause',
    soundToggle: 'Sound on/off (N)',
    dropButton: 'DROP',
    smashButton: 'SMASH',

    // Serve prompts
    yourServePrompt: 'Your serve — Click to serve',
    yourServePromptTouch: 'Your serve — Touch & release to serve',
    opponentServePrompt: 'Vanko is serving...',
    servingBadge: 'SERVE',

    // Rally / Fault messages
    msgOut: 'OUT',
    msgNet: 'NET',
    msgPoint: 'POINT',
    msgFault: 'FAULT',
    pointForPlayer: 'Your point',
    pointForOpponent: 'Point for VANKO',

    // Miss feedback
    missTooEarly: 'TOO EARLY',
    missTooLate: 'TOO LATE',
    missOutOfReach: 'OUT OF REACH',

    // Shot names
    shotClear: 'CLEAR',
    shotDrop: 'DROP',
    shotSmash: 'SMASH',
    shotDrive: 'DRIVE',
    shotPush: 'PUSH',
    shotLift: 'LIFT',
    shotNetShot: 'NET SHOT',
    shotServe: 'SERVE',
  },
  bg: {
    gameTitle: 'Бадминтон',
    gameSubtitle: 'Федербал на двора',
    loading: 'Зареждане...',
    playerName: 'ТИ',
    opponentName: 'ВАНКО',

    // Start / Pause / Match Over menus
    clickToPlay: 'Кликни за игра',
    tapToPlay: 'Докосни за игра',
    paused: 'Пауза',
    resume: 'Продължи',
    restartMatch: 'Нов мач',
    playAgain: 'Играй отново',
    difficultyLabel: 'Трудност',
    diffEasy: 'Лесно',
    diffNormal: 'Нормално',
    diffHard: 'Трудно',
    languageToggle: 'BG / EN',
    youWin: 'ТИ ПЕЧЕЛИШ!',
    opponentWins: 'ВАНКО ПЕЧЕЛИ!',

    // Controls hint
    controlsHintEasy:
      'WASD: Движение • Мишка: Прицел • Ляв клик: Удар • Shift+клик: Скъсен / На мрежата • Десен клик: Забиване • M: Режим • N: Звук • Esc: Пауза',
    controlsHintManual:
      'WASD: Движение • Мишка: Замах • Shift: Скъсен / На мрежата • Задръж ляв клик: Забиване • M: Режим • N: Звук • Esc: Пауза',
    controlsHintTouch:
      'Докосни и плъзни за прицел, пусни за удар • Бутони СКЪСЕН / ЗАБИВАНЕ долу вдясно',
    modeEasy: 'Лесен',
    modeManual: 'Ръчен',
    modeShortLabel: 'Режим',

    // Touch & mobile UI
    rotatePhone: 'Завърти телефона',
    fullscreen: 'Цял екран',
    exitFullscreen: 'Изход от цял екран',
    pauseButton: 'Пауза',
    soundToggle: 'Звук вкл./изкл. (N)',
    dropButton: 'СКЪСЕН',
    smashButton: 'ЗАБИВАНЕ',

    // Serve prompts
    yourServePrompt: 'Твой сервис — кликни за подаване',
    yourServePromptTouch: 'Твой сервис — докосни и пусни за подаване',
    opponentServePrompt: 'Ванко сервира...',
    servingBadge: 'СЕРВИС',

    // Rally / Fault messages
    msgOut: 'АУТ',
    msgNet: 'МРЕЖА',
    msgPoint: 'ТОЧКА',
    msgFault: 'ГРЕШКА',
    pointForPlayer: 'Точка за теб',
    pointForOpponent: 'Точка за Ванко',

    // Miss feedback
    missTooEarly: 'РАНО',
    missTooLate: 'КЪСНО',
    missOutOfReach: 'НЕ СТИГНА',

    // Shot names
    shotClear: 'ВИСОК',
    shotDrop: 'СКЪСЕН',
    shotSmash: 'ЗАБИВАНЕ',
    shotDrive: 'ДРАЙВ',
    shotPush: 'БУТАНЕ',
    shotLift: 'ВДИГАНЕ',
    shotNetShot: 'НА МРЕЖАТА',
    shotServe: 'СЕРВИС',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

function loadInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'bg' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage errors (e.g., private browsing or restricted iframe)
  }
  return 'en';
}

let currentLanguage: Language = loadInitialLanguage();
const listeners = new Set<(lang: Language) => void>();

export function getLanguage(): Language {
  return currentLanguage;
}

export function setLanguage(lang: Language): void {
  if (currentLanguage === lang) return;
  currentLanguage = lang;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
  for (const listener of listeners) {
    listener(lang);
  }
}

export function toggleLanguage(): Language {
  const next: Language = currentLanguage === 'en' ? 'bg' : 'en';
  setLanguage(next);
  return next;
}

export function onLanguageChange(cb: (lang: Language) => void): void {
  listeners.add(cb);
}

export function t(key: TranslationKey): string {
  return TRANSLATIONS[currentLanguage][key];
}

export function getShotLabel(shot: ShotType | 'serve'): string {
  switch (shot) {
    case 'clear':
      return t('shotClear');
    case 'drop':
      return t('shotDrop');
    case 'smash':
      return t('shotSmash');
    case 'drive':
      return t('shotDrive');
    case 'push':
      return t('shotPush');
    case 'lift':
      return t('shotLift');
    case 'net_shot':
      return t('shotNetShot');
    case 'serve':
      return t('shotServe');
  }
}

export function getDifficultyLabel(diff: Difficulty): string {
  switch (diff) {
    case 'easy':
      return t('diffEasy');
    case 'normal':
      return t('diffNormal');
    case 'hard':
      return t('diffHard');
  }
}
