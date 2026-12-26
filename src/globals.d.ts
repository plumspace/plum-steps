declare module '*.webp' {
  const url: string;
  export default url;
}
declare module '*.svg' {
  const url: string;
  export default url;
}
declare module 'gifenc' {
  export function GIFEncoder(): {
    writeFrame(
      data: Uint8Array,
      w: number,
      h: number,
      opts: { palette: number[][]; delay: number; repeat?: number },
    ): void;
    finish(): void;
    bytes(): Uint8Array<ArrayBuffer>;
  };
  export function quantize(bytes: Uint8ClampedArray, colors: number): number[][];
  export function applyPalette(bytes: Uint8ClampedArray, palette: number[][]): Uint8Array;
}
declare const __PLAYER__: string;
declare const __PLAYER_CSS__: string;
declare const __VERSION__: string;
declare const __LATIN_CSS__: string;
declare const __HANGUL_CSS__: string;
