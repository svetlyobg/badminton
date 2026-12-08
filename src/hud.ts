import { SHOTS, type Difficulty } from './config';
import {
  getDifficultyLabel,
  onLanguageChange,
  t,
  toggleLanguage,
} from './i18n';
import type { ControlMode } from './racket';
import type { MatchPhase, RallyEndReason, Side } from './rules';

export interface HudCallbacks {
  onStartMatch: () => void;
  onResume: () => void;
  onRestartMatch: () => void;
  onSelectDifficulty: (diff: Difficulty) => void;
}

const HEART_LEAF_SVG = `
<svg viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">
  <defs>
    <linearGradient id="heartGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffb35c" />
      <stop offset="100%" stop-color="#e35b3c" />
    </linearGradient>
    <linearGradient id="leafGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#9be15d" />
      <stop offset="100%" stop-color="#3c8d2f" />
    </linearGradient>
  </defs>
  <path d="M30 54 C14 43 6 33 6 22 C6 13 13 8 20 8 C25 8 28 11 30 15 C32 11 35 8 40 8 C47 8 54 13 54 22 C54 33 46 43 30 54 Z"
        fill="url(#heartGrad)" stroke="#5c2d16" stroke-width="3" stroke-linejoin="round" />
  <path d="M35 52 C35 38 43 27 57 25 C57 39 49 50 35 52 Z"
        fill="url(#leafGrad)" stroke="#2c591e" stroke-width="2.6" stroke-linejoin="round" />
  <path d="M36 51 C42 43 48 35 55 27" fill="none" stroke="#d8f5a2" stroke-width="2" stroke-linecap="round" />
</svg>
`;

function injectHudStyles(): void {
  if (document.getElementById('badminton-hud-styles')) return;
  const style = document.createElement('style');
  style.id = 'badminton-hud-styles';
  style.textContent = `
    .hud-root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      user-select: none;
      font-family: 'Segoe UI', 'Roboto', 'Noto Sans', system-ui, -apple-system, sans-serif;
      color: #fff8eb;
    }

    /* Wooden sign scoreboard top-left */
    .hud-scoreboard {
      position: absolute;
      top: 18px;
      left: 18px;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 18px;
      border-radius: 10px;
      background: linear-gradient(180deg, #aa6f42 0%, #86522b 55%, #734422 100%);
      border: 3px solid #4e2d15;
      box-shadow: 0 5px 14px rgba(0, 0, 0, 0.35), inset 0 2px 0 rgba(255, 224, 178, 0.35);
      letter-spacing: 1px;
    }
    .hud-score-side {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 18px;
      font-weight: 800;
      text-shadow: 0 2px 2px rgba(45, 22, 8, 0.8);
    }
    .hud-score-num {
      font-size: 28px;
      font-weight: 900;
      min-width: 28px;
      text-align: center;
      color: #fffdf5;
      text-shadow: 0 2px 3px rgba(45, 22, 8, 0.9);
    }
    .hud-score-divider {
      width: 2px;
      height: 28px;
      background: rgba(255, 236, 200, 0.55);
      border-radius: 2px;
    }
    .hud-serve-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #ffe135;
      box-shadow: 0 0 8px rgba(255, 225, 53, 0.95);
      opacity: 0;
      transition: opacity 0.2s ease;
    }
    .hud-serve-dot.active {
      opacity: 1;
    }

    /* Decorative heart-with-leaf icon bottom-left */
    .hud-heart {
      position: absolute;
      bottom: 18px;
      left: 18px;
      filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.35));
    }

    /* Subtle status pill top-right */
    .hud-status-pill {
      position: absolute;
      top: 18px;
      right: 18px;
      padding: 8px 14px;
      border-radius: 999px;
      background: rgba(45, 28, 16, 0.72);
      border: 1.5px solid rgba(255, 228, 181, 0.35);
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.4px;
    }

    /* Serve prompt upper-center */
    .hud-serve-prompt {
      position: absolute;
      top: 86px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 20px;
      border-radius: 999px;
      background: rgba(45, 28, 16, 0.78);
      border: 2px solid rgba(255, 225, 53, 0.8);
      font-size: 16px;
      font-weight: 700;
      color: #fff6cf;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      display: none;
    }

    /* Center rally result banner (OUT / NET / POINT) */
    .hud-rally-banner {
      position: absolute;
      top: 38%;
      left: 50%;
      transform: translate(-50%, -50%);
      text-align: center;
      padding: 16px 34px;
      border-radius: 14px;
      background: rgba(42, 26, 15, 0.84);
      border: 3px solid #f4d35e;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
      opacity: 0;
      transition: opacity 0.2s ease;
    }
    .hud-rally-banner.visible {
      opacity: 1;
    }
    .hud-rally-title {
      font-size: 40px;
      font-weight: 900;
      letter-spacing: 3px;
      color: #ffe47a;
      text-shadow: 0 3px 6px rgba(0, 0, 0, 0.5);
    }
    .hud-rally-sub {
      margin-top: 4px;
      font-size: 17px;
      font-weight: 700;
      color: #fff8eb;
    }

    /* Brief shot / miss badge lower-center */
    .hud-shot-badge {
      position: absolute;
      left: 50%;
      bottom: 15%;
      transform: translateX(-50%);
      padding: 8px 22px;
      border-radius: 999px;
      background: rgba(28, 22, 16, 0.78);
      border: 2px solid rgba(244, 211, 94, 0.88);
      color: #fff8dc;
      font-size: 21px;
      font-weight: 800;
      letter-spacing: 2px;
      opacity: 0;
      transition: opacity 0.22s ease;
    }
    .hud-shot-badge.miss {
      border-color: rgba(235, 94, 72, 0.92);
      color: #ffd6cf;
    }

    /* Easy-mode aim reticle */
    .hud-reticle {
      position: absolute;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.88);
      box-shadow: 0 0 6px rgba(0, 0, 0, 0.55);
      transform: translate(-50%, -50%);
      display: none;
    }
    .hud-reticle.in-zone {
      border-color: #39e75f;
      background: rgba(57, 231, 95, 0.35);
    }

    /* Modal backdrop for Start / Pause / Game Over */
    .hud-modal-backdrop {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(24, 18, 12, 0.52);
      backdrop-filter: blur(3px);
      pointer-events: auto;
    }
    .hud-modal-backdrop.hidden {
      display: none;
    }
    .hud-modal-card {
      width: min(460px, 90vw);
      padding: 28px 30px;
      border-radius: 16px;
      background: linear-gradient(180deg, #9c653b 0%, #754724 100%);
      border: 4px solid #4c2c14;
      box-shadow: 0 18px 42px rgba(0, 0, 0, 0.5), inset 0 2px 0 rgba(255, 224, 178, 0.35);
      text-align: center;
    }
    .hud-modal-title {
      font-size: 34px;
      font-weight: 900;
      letter-spacing: 1px;
      color: #fff6dc;
      text-shadow: 0 3px 4px rgba(45, 22, 8, 0.8);
    }
    .hud-modal-subtitle {
      margin-top: 4px;
      font-size: 16px;
      font-weight: 600;
      color: #f4d8a8;
    }
    .hud-modal-score {
      margin-top: 12px;
      font-size: 26px;
      font-weight: 900;
      color: #ffe47a;
    }
    .hud-section-label {
      margin-top: 20px;
      margin-bottom: 8px;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: #f4d8a8;
    }
    .hud-btn-row {
      display: flex;
      gap: 10px;
      justify-content: center;
      flex-wrap: wrap;
    }
    .hud-btn {
      cursor: pointer;
      border: 2px solid #4e2d15;
      border-radius: 10px;
      padding: 10px 18px;
      font-family: inherit;
      font-size: 15px;
      font-weight: 800;
      color: #fff8eb;
      background: #613a1d;
      transition: transform 0.08s ease, background 0.15s ease;
    }
    .hud-btn:hover {
      background: #784925;
      transform: translateY(-1px);
    }
    .hud-btn.selected {
      background: #2ec4b6;
      border-color: #166b63;
      color: #0f2d2a;
    }
    .hud-btn-primary {
      margin-top: 22px;
      width: 100%;
      padding: 14px 20px;
      font-size: 19px;
      background: linear-gradient(180deg, #ffd95a 0%, #e5a928 100%);
      border-color: #6b4506;
      color: #3a2204;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    }
    .hud-btn-primary:hover {
      background: linear-gradient(180deg, #ffe27a 0%, #f0b738 100%);
    }
    .hud-btn-secondary {
      margin-top: 10px;
      width: 100%;
      padding: 10px 18px;
      font-size: 15px;
      background: rgba(58, 34, 16, 0.85);
    }
    .hud-lang-row {
      margin-top: 16px;
      display: flex;
      justify-content: center;
    }
    .hud-lang-btn {
      padding: 7px 16px;
      font-size: 13px;
      letter-spacing: 1px;
      background: rgba(38, 22, 10, 0.75);
      border-color: rgba(255, 224, 178, 0.45);
    }
    .hud-controls-hint {
      margin-top: 16px;
      font-size: 12px;
      line-height: 1.5;
      color: #f3dfc1;
      opacity: 0.92;
    }
  `;
  document.head.appendChild(style);
}

export class GameHUD {
  private readonly root: HTMLElement;
  private readonly callbacks: HudCallbacks;

  // Scoreboard elements
  private readonly playerNameEl: HTMLElement;
  private readonly opponentNameEl: HTMLElement;
  private readonly playerScoreEl: HTMLElement;
  private readonly opponentScoreEl: HTMLElement;
  private readonly playerServeDot: HTMLElement;
  private readonly opponentServeDot: HTMLElement;

  // Live HUD elements
  private readonly statusPillEl: HTMLElement;
  private readonly servePromptEl: HTMLElement;
  private readonly rallyBannerEl: HTMLElement;
  private readonly rallyTitleEl: HTMLElement;
  private readonly rallySubEl: HTMLElement;
  private readonly shotBadgeEl: HTMLElement;
  private readonly reticleEl: HTMLElement;

  // Modal elements
  private readonly modalBackdrop: HTMLElement;
  private readonly modalTitleEl: HTMLElement;
  private readonly modalSubtitleEl: HTMLElement;
  private readonly modalScoreEl: HTMLElement;
  private readonly diffLabelEl: HTMLElement;
  private readonly diffButtons = new Map<Difficulty, HTMLButtonElement>();
  private readonly primaryBtn: HTMLButtonElement;
  private readonly secondaryBtn: HTMLButtonElement;
  private readonly langBtn: HTMLButtonElement;
  private readonly controlsHintEl: HTMLElement;

  private currentPhase: MatchPhase = 'start';
  private currentDifficulty: Difficulty = 'easy';
  private currentMode: ControlMode = 'easy';
  private playerScore = 0;
  private opponentScore = 0;
  private server: Side = 'player';
  private matchWinner: Side | null = null;
  private shotBadgeTimeout: number | null = null;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    injectHudStyles();
    this.callbacks = callbacks;

    this.root = document.createElement('div');
    this.root.className = 'hud-root';

    // Top-left wooden scoreboard
    const scoreboard = document.createElement('div');
    scoreboard.className = 'hud-scoreboard';

    const leftSide = document.createElement('div');
    leftSide.className = 'hud-score-side';
    this.playerServeDot = document.createElement('span');
    this.playerServeDot.className = 'hud-serve-dot';
    this.playerNameEl = document.createElement('span');
    this.playerScoreEl = document.createElement('span');
    this.playerScoreEl.className = 'hud-score-num';
    leftSide.append(this.playerServeDot, this.playerNameEl, this.playerScoreEl);

    const divider = document.createElement('div');
    divider.className = 'hud-score-divider';

    const rightSide = document.createElement('div');
    rightSide.className = 'hud-score-side';
    this.opponentScoreEl = document.createElement('span');
    this.opponentScoreEl.className = 'hud-score-num';
    this.opponentNameEl = document.createElement('span');
    this.opponentServeDot = document.createElement('span');
    this.opponentServeDot.className = 'hud-serve-dot';
    rightSide.append(
      this.opponentScoreEl,
      this.opponentNameEl,
      this.opponentServeDot,
    );

    scoreboard.append(leftSide, divider, rightSide);
    this.root.appendChild(scoreboard);

    // Bottom-left decorative heart-with-leaf icon
    const heartEl = document.createElement('div');
    heartEl.className = 'hud-heart';
    heartEl.innerHTML = HEART_LEAF_SVG;
    this.root.appendChild(heartEl);

    // Top-right status pill
    this.statusPillEl = document.createElement('div');
    this.statusPillEl.className = 'hud-status-pill';
    this.root.appendChild(this.statusPillEl);

    // Upper-center serve prompt
    this.servePromptEl = document.createElement('div');
    this.servePromptEl.className = 'hud-serve-prompt';
    this.root.appendChild(this.servePromptEl);

    // Center rally banner (OUT / NET / POINT)
    this.rallyBannerEl = document.createElement('div');
    this.rallyBannerEl.className = 'hud-rally-banner';
    this.rallyTitleEl = document.createElement('div');
    this.rallyTitleEl.className = 'hud-rally-title';
    this.rallySubEl = document.createElement('div');
    this.rallySubEl.className = 'hud-rally-sub';
    this.rallyBannerEl.append(this.rallyTitleEl, this.rallySubEl);
    this.root.appendChild(this.rallyBannerEl);

    // Lower-center shot / miss badge
    this.shotBadgeEl = document.createElement('div');
    this.shotBadgeEl.className = 'hud-shot-badge';
    this.root.appendChild(this.shotBadgeEl);

    // Easy-mode aim reticle
    this.reticleEl = document.createElement('div');
    this.reticleEl.className = 'hud-reticle';
    this.root.appendChild(this.reticleEl);

    // Modal overlay (Start / Pause / Game Over)
    this.modalBackdrop = document.createElement('div');
    this.modalBackdrop.className = 'hud-modal-backdrop';

    const card = document.createElement('div');
    card.className = 'hud-modal-card';

    this.modalTitleEl = document.createElement('div');
    this.modalTitleEl.className = 'hud-modal-title';
    this.modalSubtitleEl = document.createElement('div');
    this.modalSubtitleEl.className = 'hud-modal-subtitle';
    this.modalScoreEl = document.createElement('div');
    this.modalScoreEl.className = 'hud-modal-score';

    this.diffLabelEl = document.createElement('div');
    this.diffLabelEl.className = 'hud-section-label';

    const diffRow = document.createElement('div');
    diffRow.className = 'hud-btn-row';
    for (const diff of ['easy', 'normal', 'hard'] as Difficulty[]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-btn';
      btn.addEventListener('click', () => {
        this.currentDifficulty = diff;
        this.updateDifficultySelection();
        this.callbacks.onSelectDifficulty(diff);
        this.refreshText();
      });
      this.diffButtons.set(diff, btn);
      diffRow.appendChild(btn);
    }

    this.primaryBtn = document.createElement('button');
    this.primaryBtn.type = 'button';
    this.primaryBtn.className = 'hud-btn hud-btn-primary';
    this.primaryBtn.addEventListener('click', () => {
      if (this.currentPhase === 'paused') {
        this.callbacks.onResume();
      } else {
        this.callbacks.onStartMatch();
      }
    });

    this.secondaryBtn = document.createElement('button');
    this.secondaryBtn.type = 'button';
    this.secondaryBtn.className = 'hud-btn hud-btn-secondary';
    this.secondaryBtn.addEventListener('click', () => {
      this.callbacks.onRestartMatch();
    });

    const langRow = document.createElement('div');
    langRow.className = 'hud-lang-row';
    this.langBtn = document.createElement('button');
    this.langBtn.type = 'button';
    this.langBtn.className = 'hud-btn hud-lang-btn';
    this.langBtn.addEventListener('click', () => {
      toggleLanguage();
    });
    langRow.appendChild(this.langBtn);

    this.controlsHintEl = document.createElement('div');
    this.controlsHintEl.className = 'hud-controls-hint';

    card.append(
      this.modalTitleEl,
      this.modalSubtitleEl,
      this.modalScoreEl,
      this.diffLabelEl,
      diffRow,
      this.primaryBtn,
      this.secondaryBtn,
      langRow,
      this.controlsHintEl,
    );
    this.modalBackdrop.appendChild(card);
    this.root.appendChild(this.modalBackdrop);

    container.appendChild(this.root);

    onLanguageChange(() => {
      this.refreshText();
    });

    this.updateDifficultySelection();
    this.refreshText();
  }

  public setScore(playerScore: number, opponentScore: number, server: Side): void {
    this.playerScore = playerScore;
    this.opponentScore = opponentScore;
    this.server = server;
    this.playerScoreEl.textContent = String(playerScore);
    this.opponentScoreEl.textContent = String(opponentScore);
    this.playerServeDot.classList.toggle('active', server === 'player');
    this.opponentServeDot.classList.toggle('active', server === 'opponent');
  }

  public setDifficulty(diff: Difficulty): void {
    this.currentDifficulty = diff;
    this.updateDifficultySelection();
    this.refreshText();
  }

  public setControlMode(mode: ControlMode): void {
    this.currentMode = mode;
    this.refreshText();
  }

  public setPhase(phase: MatchPhase, matchWinner: Side | null = null): void {
    this.currentPhase = phase;
    this.matchWinner = matchWinner;

    const showModal =
      phase === 'start' || phase === 'paused' || phase === 'game_over';
    this.modalBackdrop.classList.toggle('hidden', !showModal);

    if (phase !== 'between_rallies') {
      this.rallyBannerEl.classList.remove('visible');
    }

    if (phase === 'serve_player') {
      this.servePromptEl.style.display = 'block';
      this.servePromptEl.textContent = t('yourServePrompt');
    } else if (phase === 'serve_opponent') {
      this.servePromptEl.style.display = 'block';
      this.servePromptEl.textContent = t('opponentServePrompt');
    } else {
      this.servePromptEl.style.display = 'none';
    }

    this.refreshText();
  }

  public showRallyResult(reason: RallyEndReason, winner: Side): void {
    const titleKey =
      reason === 'out'
        ? 'msgOut'
        : reason === 'net'
          ? 'msgNet'
          : 'msgPoint';
    this.rallyTitleEl.textContent = t(titleKey);
    this.rallySubEl.textContent =
      winner === 'player' ? t('pointForPlayer') : t('pointForOpponent');
    this.rallyBannerEl.classList.add('visible');
  }

  public showShotBadge(label: string, isMiss = false): void {
    this.shotBadgeEl.textContent = label;
    this.shotBadgeEl.classList.toggle('miss', isMiss);
    this.shotBadgeEl.style.opacity = '1';
    if (this.shotBadgeTimeout !== null) {
      window.clearTimeout(this.shotBadgeTimeout);
    }
    this.shotBadgeTimeout = window.setTimeout(() => {
      this.shotBadgeEl.style.opacity = '0';
      this.shotBadgeTimeout = null;
    }, SHOTS.hudBadgeDurationMs);
  }

  public updateReticle(
    visible: boolean,
    aimX: number,
    aimY: number,
    inZone: boolean,
  ): void {
    if (!visible) {
      this.reticleEl.style.display = 'none';
      return;
    }
    const leftPct = 50 + aimX * 26;
    const topPct = 50 - aimY * 26;
    this.reticleEl.style.display = 'block';
    this.reticleEl.style.left = `${leftPct}%`;
    this.reticleEl.style.top = `${topPct}%`;
    this.reticleEl.classList.toggle('in-zone', inZone);
  }

  private updateDifficultySelection(): void {
    for (const [diff, btn] of this.diffButtons) {
      btn.classList.toggle('selected', diff === this.currentDifficulty);
    }
  }

  private refreshText(): void {
    this.playerNameEl.textContent = t('playerName');
    this.opponentNameEl.textContent = t('opponentName');
    this.playerScoreEl.textContent = String(this.playerScore);
    this.opponentScoreEl.textContent = String(this.opponentScore);
    this.playerServeDot.classList.toggle('active', this.server === 'player');
    this.opponentServeDot.classList.toggle('active', this.server === 'opponent');

    const modeText =
      this.currentMode === 'easy' ? t('modeEasy') : t('modeManual');
    this.statusPillEl.textContent = `${getDifficultyLabel(this.currentDifficulty)} • ${t('modeShortLabel')}: ${modeText} (M)`;

    if (this.currentPhase === 'serve_player') {
      this.servePromptEl.textContent = t('yourServePrompt');
    } else if (this.currentPhase === 'serve_opponent') {
      this.servePromptEl.textContent = t('opponentServePrompt');
    }

    this.diffLabelEl.textContent = t('difficultyLabel');
    this.diffButtons.get('easy')!.textContent = t('diffEasy');
    this.diffButtons.get('normal')!.textContent = t('diffNormal');
    this.diffButtons.get('hard')!.textContent = t('diffHard');
    this.langBtn.textContent = t('languageToggle');

    this.controlsHintEl.textContent =
      this.currentMode === 'easy'
        ? t('controlsHintEasy')
        : t('controlsHintManual');

    if (this.currentPhase === 'start') {
      this.modalTitleEl.textContent = t('gameTitle');
      this.modalSubtitleEl.textContent = t('gameSubtitle');
      this.modalScoreEl.style.display = 'none';
      this.primaryBtn.textContent = t('clickToPlay');
      this.secondaryBtn.style.display = 'none';
    } else if (this.currentPhase === 'paused') {
      this.modalTitleEl.textContent = t('paused');
      this.modalSubtitleEl.textContent = `${t('playerName')} ${this.playerScore} – ${this.opponentScore} ${t('opponentName')}`;
      this.modalScoreEl.style.display = 'none';
      this.primaryBtn.textContent = t('resume');
      this.secondaryBtn.textContent = t('restartMatch');
      this.secondaryBtn.style.display = 'block';
    } else if (this.currentPhase === 'game_over') {
      this.modalTitleEl.textContent =
        this.matchWinner === 'player' ? t('youWin') : t('opponentWins');
      this.modalSubtitleEl.textContent = t('gameTitle');
      this.modalScoreEl.textContent = `${t('playerName')} ${this.playerScore} – ${this.opponentScore} ${t('opponentName')}`;
      this.modalScoreEl.style.display = 'block';
      this.primaryBtn.textContent = t('playAgain');
      this.secondaryBtn.style.display = 'none';
    }
  }
}
