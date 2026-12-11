import { NOC_NOTIFICATION_SOUND_URL } from '../config.js';

let cachedAudio = null;
let cachedSrc = '';

function getAudioInstance(src = NOC_NOTIFICATION_SOUND_URL) {
  if (typeof Audio !== 'function') return null;
  if (!cachedAudio || cachedSrc !== src) {
    cachedAudio = new Audio(src);
    cachedAudio.preload = 'auto';
    cachedSrc = src;
  }
  return cachedAudio;
}

/**
 * Plays the notification chime, silently ignoring browser autoplay restrictions.
 */
export async function playNotificationSound(src = NOC_NOTIFICATION_SOUND_URL) {
  const audio = getAudioInstance(src);
  if (!audio) return false;

  try {
    audio.currentTime = 0;
  } catch {
    // Some browsers throw if metadata is not yet loaded
  }

  try {
    const result = audio.play();
    if (result && typeof result.then === 'function') {
      await result.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Preloads the notification sound buffer without playing audible output.
 */
export function primeNotificationAudio(src = NOC_NOTIFICATION_SOUND_URL) {
  const audio = getAudioInstance(src);
  if (!audio || typeof audio.load !== 'function') return;
  try {
    audio.load();
  } catch {
    // Ignore preload failures
  }
}

/**
 * Resets cached Audio instance (used in unit tests).
 */
export function resetNotificationAudio() {
  cachedAudio = null;
  cachedSrc = '';
}
