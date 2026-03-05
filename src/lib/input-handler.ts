export interface KeyboardEvent {
  type: 'keydown' | 'keyup';
  key: string;
  code: string;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

export interface MouseEvent {
  type: 'mousemove' | 'mousedown' | 'mouseup' | 'wheel';
  x: number;
  y: number;
  button?: number;
  deltaY?: number;
}

export class InputHandler {
  private ws: WebSocket | null = null;

  constructor(ws: WebSocket) {
    this.ws = ws;
  }

  attachKeyboardListener(target: HTMLElement) {
    target.addEventListener('keydown', (e) => {
      this.sendKeyboardEvent('keydown', e);
    });

    target.addEventListener('keyup', (e) => {
      this.sendKeyboardEvent('keyup', e);
    });
  }

  attachMouseListener(target: HTMLElement) {
    target.addEventListener('mousemove', (e) => {
      this.sendMouseEvent('mousemove', e);
    });

    target.addEventListener('mousedown', (e) => {
      this.sendMouseEvent('mousedown', e);
    });

    target.addEventListener('mouseup', (e) => {
      this.sendMouseEvent('mouseup', e);
    });

    target.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.sendMouseEvent('wheel', e as WheelEvent);
    });
  }

  private sendKeyboardEvent(type: 'keydown' | 'keyup', e: globalThis.KeyboardEvent) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const event: KeyboardEvent = {
      type,
      key: e.key,
      code: e.code,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      metaKey: e.metaKey,
    };

    this.ws.send(JSON.stringify({
      action: 'keyboard',
      payload: event,
    }));
  }

  private sendMouseEvent(type: string, e: globalThis.MouseEvent | WheelEvent) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const event: MouseEvent = {
      type: type as 'mousemove' | 'mousedown' | 'mouseup' | 'wheel',
      x: e.clientX,
      y: e.clientY,
      button: (e as globalThis.MouseEvent).button,
    };

    if (e instanceof WheelEvent) {
      event.deltaY = e.deltaY;
    }

    this.ws.send(JSON.stringify({
      action: 'mouse',
      payload: event,
    }));
  }
}
