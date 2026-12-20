// Picks the friendliest-sounding speech voice from whatever the device offers.
// Pure (no browser APIs) so it can be unit tested.

export interface VoiceInfo {
  name: string;
  lang: string;
  localService?: boolean;
}

// Novelty / very robotic voices (mostly macOS extras) we never want for a toddler.
const BAD = /zarvox|bad news|bells|boing|bubbles|cellos|deranged|good news|hysterical|organ|trinoids|whisper|wobble|superstar|bahh|albert|fred|ralph|kathy|junior|jester|princess|espeak|robot/i;
// Voices that tend to sound warm and natural on their platform.
const NATURAL = /natural|neural|online|multilingual/i;
const PREMIUM = /premium|enhanced|siri/i;
const FRIENDLY = /\b(samantha|ava|allison|susan|serena|karen|moira|tessa|aria|jenny|ana|michelle|emma|joanna|salli|kendra|ivy|nicky|zoe)\b/i;

export function scoreVoice(v: VoiceInfo): number {
  const lang = v.lang.toLowerCase().replace('_', '-');
  if (!lang.startsWith('en')) return -Infinity;
  if (BAD.test(v.name)) return -Infinity;
  let s = 0;
  if (lang === 'en-us') s += 30;
  else if (/^en-(gb|au|ca|ie|nz|za)/.test(lang)) s += 15;
  else s += 5;
  if (NATURAL.test(v.name)) s += 50;
  if (PREMIUM.test(v.name)) s += 40;
  if (FRIENDLY.test(v.name)) s += 25;
  if (/google/i.test(v.name)) s += 20;
  if (v.localService) s += 3; // works offline
  return s;
}

/** English voices worth using, best first. */
export function rankVoices<T extends VoiceInfo>(voices: T[]): T[] {
  return voices
    .map((v) => ({ v, s: scoreVoice(v) }))
    .filter((x) => x.s > -Infinity)
    .sort((a, b) => b.s - a.s || a.v.name.localeCompare(b.v.name))
    .map((x) => x.v);
}
