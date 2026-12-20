// Settings that belong to this device, not to a save slot: speech voice, sound, calm mode.
// They are shared by every slot and are never synced to the cloud (a voice that exists on
// one tablet may not exist on another).

export interface Settings {
  voice: string; // preferred speech voice name ('' = automatic)
  muted: boolean;
  calm: boolean; // parents: no big sea creatures (shark, kraken) in the random events
}

const KEY = 'pearl-divers-settings';
const defaults = (): Settings => ({ voice: '', muted: false, calm: false });

let stored = false;

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      stored = true;
      const p = JSON.parse(raw) as Partial<Settings>;
      return {
        voice: typeof p.voice === 'string' ? p.voice : '',
        muted: p.muted === true,
        calm: p.calm === true,
      };
    }
  } catch {
    /* storage unavailable or unreadable: use defaults */
  }
  return defaults();
}

export const settings: Settings = load();

export function saveSettings(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    stored = true;
  } catch {
    /* ignore */
  }
}

/**
 * Saves from before settings were split out kept voice, sound and calm inside each slot.
 * The first time this runs, adopt those values (once; after that the settings key rules).
 */
export function adoptLegacySettings(old: Partial<Settings>): void {
  if (stored) return;
  if (typeof old.voice === 'string') settings.voice = old.voice;
  if (old.muted === true) settings.muted = true;
  if (old.calm === true) settings.calm = true;
  saveSettings();
}
