export interface VehCmd {
  fwd?: boolean;
  bwd?: boolean;
  left?: boolean;
  right?: boolean;
  stick?: { x: number; y: number };
  brake?: boolean;
  handbrake?: boolean;
  boost?: boolean;
}

export interface WheelCfg {
  pos: [number, number, number];
  radius?: number;
  width?: number;
  suspensionMax?: number;
  suspensionK?: number;
  suspensionD?: number;
  steer?: boolean;
  drive?: boolean;
  friction?: number;
}

export interface PropellerCfg {
  pos: [number, number, number];
  dir: [number, number, number];
  maxThrust?: number;
}
