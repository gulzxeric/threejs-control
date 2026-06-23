export interface CharCmd {
  fwd?: boolean;
  bwd?: boolean;
  left?: boolean;
  right?: boolean;
  stick?: { x: number; y: number };
  run?: boolean;
  jump?: boolean;
}

type RoStick = Readonly<{ x: number; y: number }>;
export type RoCharCmd = Readonly<Omit<CharCmd, "stick">> & {
  readonly stick?: RoStick;
};
