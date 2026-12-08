import { COURT, RULES } from './config';

export type Side = 'player' | 'opponent';
export type RallyEndReason = 'out' | 'net' | 'point';

export type MatchPhase =
  | 'start'
  | 'serve_player'
  | 'serve_opponent'
  | 'rally'
  | 'between_rallies'
  | 'paused'
  | 'game_over';

export interface RallyOutcome {
  winner: Side;
  reason: RallyEndReason;
  matchWinner: Side | null;
}

export interface ServiceSetup {
  server: Side;
  // +1 means +X half of court, -1 means -X half of court
  playerXSign: 1 | -1;
  opponentXSign: 1 | -1;
  playerPos: { x: number; z: number };
  opponentPos: { x: number; z: number };
  // Diagonal target box bounds on receiver's half
  targetBox: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
}

export class MatchRules {
  public playerScore = 0;
  public opponentScore = 0;
  public server: Side = 'player';
  public phase: MatchPhase = 'start';
  public matchWinner: Side | null = null;

  private lastHitter: Side = 'player';
  private serveInFlight = false;
  private serverCourtSign: 1 | -1 = 1;
  private phaseBeforePause: MatchPhase = 'serve_player';
  private phaseTimer = 0;

  public startNewMatch(): void {
    this.playerScore = 0;
    this.opponentScore = 0;
    this.server = 'player';
    this.matchWinner = null;
    this.lastHitter = 'player';
    this.serveInFlight = false;
    this.phaseTimer = 0;
    this.phase = 'serve_player';
  }

  public pause(): void {
    if (
      this.phase === 'start' ||
      this.phase === 'paused' ||
      this.phase === 'game_over'
    ) {
      return;
    }
    this.phaseBeforePause = this.phase;
    this.phase = 'paused';
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = this.phaseBeforePause;
  }

  public get isPlaying(): boolean {
    return (
      this.phase === 'serve_player' ||
      this.phase === 'serve_opponent' ||
      this.phase === 'rally' ||
      this.phase === 'between_rallies'
    );
  }

  // Compute service court positions and diagonal target box for the current server & score.
  public getServiceSetup(): ServiceSetup {
    const serverScore =
      this.server === 'player' ? this.playerScore : this.opponentScore;
    const isEven = serverScore % 2 === 0;

    // Player (+Z facing -Z): right court = +X (even), left court = -X (odd).
    // Opponent (-Z facing +Z): right court = -X (even), left court = +X (odd).
    const playerXSign: 1 | -1 =
      this.server === 'player' ? (isEven ? 1 : -1) : isEven ? 1 : -1;
    // Wait: both server and receiver stand diagonally opposite!
    // If player serves even -> player on +X, opponent receives on -X.
    // If player serves odd  -> player on -X, opponent receives on +X.
    // If opponent serves even -> opponent on -X (their right), player receives on +X.
    // If opponent serves odd  -> opponent on +X (their left), player receives on -X.
    const opponentXSign: 1 | -1 = playerXSign === 1 ? -1 : 1;

    const marginX = RULES.serveTargetMarginX;
    const targetSign = this.server === 'player' ? opponentXSign : playerXSign;
    const minX =
      targetSign === 1 ? marginX : -(COURT.halfWidth - marginX);
    const maxX =
      targetSign === 1 ? COURT.halfWidth - marginX : -marginX;

    const minZ =
      this.server === 'player' ? -RULES.serveMaxDepth : RULES.serveMinDepth;
    const maxZ =
      this.server === 'player' ? -RULES.serveMinDepth : RULES.serveMaxDepth;

    return {
      server: this.server,
      playerXSign,
      opponentXSign,
      playerPos: {
        x:
          playerXSign *
          (this.server === 'player' ? RULES.playerServeX : RULES.playerReceiveX),
        z: this.server === 'player' ? RULES.playerServeZ : RULES.playerReceiveZ,
      },
      opponentPos: {
        x:
          opponentXSign *
          (this.server === 'opponent'
            ? RULES.opponentServeX
            : RULES.opponentReceiveX),
        z:
          this.server === 'opponent'
            ? RULES.opponentServeZ
            : RULES.opponentReceiveZ,
      },
      targetBox: { minX, maxX, minZ, maxZ },
    };
  }

  public registerServe(server: Side): void {
    const setup = this.getServiceSetup();
    this.lastHitter = server;
    this.serveInFlight = true;
    this.serverCourtSign =
      server === 'player' ? setup.playerXSign : setup.opponentXSign;
    this.phase = 'rally';
  }

  public registerHit(hitter: Side): void {
    this.lastHitter = hitter;
    this.serveInFlight = false;
  }

  // Evaluate a floor contact during a rally, update score, and return outcome.
  public resolveFloorLanding(
    landX: number,
    landZ: number,
    hitNet: boolean,
  ): RallyOutcome {
    const hitter = this.lastHitter;
    const receiver: Side = hitter === 'player' ? 'opponent' : 'player';
    const landedOnHitterSide =
      (hitter === 'player' && landZ >= 0) ||
      (hitter === 'opponent' && landZ < 0);

    let winner: Side;
    let reason: RallyEndReason;

    if (landedOnHitterSide) {
      winner = receiver;
      reason = hitNet ? 'net' : 'point';
    } else if (this.serveInFlight) {
      // Serve must land in the diagonal service box on receiver's half
      const tol = RULES.lineTolerance;
      const inDiagonalX =
        landX * this.serverCourtSign <= tol &&
        Math.abs(landX) <= COURT.halfWidth + tol;
      const absZ = Math.abs(landZ);
      const inServiceZ =
        absZ >= COURT.shortServiceLineDist - tol &&
        absZ <= COURT.halfLength + tol;

      if (inDiagonalX && inServiceZ) {
        winner = hitter;
        reason = 'point';
      } else {
        winner = receiver;
        reason = 'out';
      }
    } else {
      // Regular rally shot: must land inside singles court boundaries
      const tol = RULES.lineTolerance;
      const inBounds =
        Math.abs(landX) <= COURT.halfWidth + tol &&
        Math.abs(landZ) <= COURT.halfLength + tol;

      if (inBounds) {
        winner = hitter;
        reason = 'point';
      } else {
        winner = receiver;
        reason = 'out';
      }
    }

    // Update score and server
    if (winner === 'player') {
      this.playerScore++;
    } else {
      this.opponentScore++;
    }
    this.server = winner;
    this.serveInFlight = false;

    // Check match victory (21, win by 2, cap at 30)
    const matchWinner = this.checkMatchWinner();
    this.matchWinner = matchWinner;

    if (matchWinner) {
      this.phase = 'game_over';
      this.phaseTimer = 0;
    } else {
      this.phase = 'between_rallies';
      this.phaseTimer = RULES.betweenRallyDelaySec;
    }

    return { winner, reason, matchWinner };
  }

  // Advance timers for between-rally pause and AI serve delay.
  // Returns 'ready_serve_player' | 'trigger_ai_serve' | null.
  public stepTimers(dt: number): 'ready_serve_player' | 'trigger_ai_serve' | null {
    if (this.phase === 'between_rallies') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.server === 'player') {
          this.phase = 'serve_player';
          return 'ready_serve_player';
        } else {
          this.phase = 'serve_opponent';
          this.phaseTimer = RULES.aiServeDelaySec;
          return null;
        }
      }
    } else if (this.phase === 'serve_opponent') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        return 'trigger_ai_serve';
      }
    }
    return null;
  }

  private checkMatchWinner(): Side | null {
    const p = this.playerScore;
    const o = this.opponentScore;

    if (
      p >= RULES.maxScoreCap ||
      (p >= RULES.pointsToWin && p - o >= RULES.minWinBy)
    ) {
      return 'player';
    }
    if (
      o >= RULES.maxScoreCap ||
      (o >= RULES.pointsToWin && o - p >= RULES.minWinBy)
    ) {
      return 'opponent';
    }
    return null;
  }
}
