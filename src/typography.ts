// Reuse the same embedded typefaces in the local editor and its offline player.
// English-only guides can leave the larger Korean faces out.
export function typography(hangul: boolean) {
  return __LATIN_CSS__ + (hangul ? __HANGUL_CSS__ : '');
}
