export type CommandType = "mouse-move" | "mouse-click" | "mouse-scroll" | "key-press" | "key-release" | "screenshot-request";

export interface MouseMoveCommand {
  type: "mouse-move";
  x: number;
  y: number;
}

export interface MouseClickCommand {
  type: "mouse-click";
  x: number;
  y: number;
  button: "left" | "right" | "middle";
}

export interface MouseScrollCommand {
  type: "mouse-scroll";
  x: number;
  y: number;
  deltaX: number;
  deltaY: number;
}

export interface KeyPressCommand {
  type: "key-press";
  key: string;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
}

export interface KeyReleaseCommand {
  type: "key-release";
  key: string;
}

export interface ScreenshotRequestCommand {
  type: "screenshot-request";
}

export type RemoteCommand = 
  | MouseMoveCommand 
  | MouseClickCommand 
  | MouseScrollCommand 
  | KeyPressCommand 
  | KeyReleaseCommand 
  | ScreenshotRequestCommand;
