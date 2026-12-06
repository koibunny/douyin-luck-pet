// Keep client validation free of Unicode-property regular expressions: some
// Douyin runtimes reject those literals while loading the entire page module.
// These Han ranges preserve the existing server rule, including rare characters.
const HAN_RANGES = [
  [11904, 11929], [11931, 12019], [12032, 12245], [12293, 12293],
  [12295, 12295], [12321, 12329], [12344, 12347], [13312, 19903],
  [19968, 40959], [63744, 64109], [64112, 64217], [94178, 94179],
  [94192, 94198], [131072, 173791], [173824, 178205], [178208, 183981],
  [183984, 191456], [191472, 192093], [194560, 195101],
  [196608, 201546], [201552, 210041],
];

export function normalizePetNameInput(value: string): string {
  return value.normalize('NFKC').trim();
}

export function isValidPetName(value: string): boolean {
  const name = normalizePetNameInput(value);
  let count = 0;
  for (let index = 0; index < name.length; index++) {
    let code = name.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff && index + 1 < name.length) {
      const low = name.charCodeAt(index + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = (code - 0xd800) * 1024 + low - 0xdc00 + 0x10000;
        index++;
      }
    }
    const ascii = (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
    if (++count > 8 || (!ascii && !HAN_RANGES.some(range => code >= range[0] && code <= range[1]))) return false;
  }
  return count > 0;
}
