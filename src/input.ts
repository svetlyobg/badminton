export interface MoveAxes {
  x: number;
  z: number;
}

export interface MouseDelta {
  dx: number;
  dy: number;
}

export function isTouchDevice(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches
  );
}

export class InputManager {
  private readonly targetElement: HTMLElement;
  private readonly keysDown = new Set<string>();
  private mouseDx = 0;
  private mouseDy = 0;
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private leftMouseDown = false;
  private leftClickQueued = false;
  private rightClickQueued = false;
  private pointerLocked = false;
  private lockChangeCallback: ((locked: boolean) => void) | null = null;

  constructor(targetElement: HTMLElement) {
    this.targetElement = targetElement;
    this.bindEvents();
  }

  public get isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public onLockChange(cb: (locked: boolean) => void): void {
    this.lockChangeCallback = cb;
  }

  public requestPointerLock(): void {
    if (!this.pointerLocked) {
      this.targetElement.requestPointerLock();
    }
  }

  public consumeMouseDelta(): MouseDelta {
    const dx = this.mouseDx;
    const dy = this.mouseDy;
    this.mouseDx = 0;
    this.mouseDy = 0;
    return { dx, dy };
  }

  public setVirtualMoveAxes(x: number, z: number): void {
    this.virtualMoveX = x;
    this.virtualMoveZ = z;
  }

  public getMoveAxes(): MoveAxes {
    let x = this.virtualMoveX;
    let z = this.virtualMoveZ;

    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) x -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) x += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) z -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) z += 1;

    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }

    return { x, z };
  }

  public isShiftDown(): boolean {
    return this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');
  }

  public isSmashHeld(): boolean {
    return this.leftMouseDown;
  }

  public consumeLeftClick(): boolean {
    const clicked = this.leftClickQueued;
    this.leftClickQueued = false;
    return clicked;
  }

  public consumeRightClick(): boolean {
    const clicked = this.rightClickQueued;
    this.rightClickQueued = false;
    return clicked;
  }

  private clearHeldInputs(): void {
    this.keysDown.clear();
    this.leftMouseDown = false;
    this.leftClickQueued = false;
    this.rightClickQueued = false;
    this.mouseDx = 0;
    this.mouseDy = 0;
  }

  private bindEvents(): void {
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.targetElement;
      if (!this.pointerLocked) {
        this.clearHeldInputs();
      }
      this.lockChangeCallback?.(this.pointerLocked);
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked) return;
      this.mouseDx += e.movementX;
      this.mouseDy += e.movementY;
    });

    window.addEventListener('mousedown', (e) => {
      if (!this.pointerLocked) return;
      if (e.button === 0) {
        this.leftMouseDown = true;
        this.leftClickQueued = true;
      } else if (e.button === 2) {
        this.rightClickQueued = true;
      }
    });

    this.targetElement.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.leftMouseDown = false;
      }
    });

    window.addEventListener('keydown', (e) => {
      this.keysDown.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.clearHeldInputs();
    });
  }
}
