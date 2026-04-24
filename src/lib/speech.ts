// Browser Web Speech API wrapper
type SR = any;

declare global {
  interface Window {
    SpeechRecognition?: SR;
    webkitSpeechRecognition?: SR;
  }
}

export const isSpeechSupported = () =>
  typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);

// Request microphone permission explicitly. Must be called from a user gesture.
// Some browsers (esp. inside iframes) won't grant SpeechRecognition access
// unless getUserMedia has been resolved at least once.
export const requestMicPermission = async (): Promise<{ ok: boolean; message?: string }> => {
  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      return { ok: false, message: 'This browser cannot access the microphone.' };
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(t => t.stop());
    return { ok: true };
  } catch (e: any) {
    const name = e?.name;
    const message =
      name === 'NotAllowedError' || name === 'PermissionDeniedError'
        ? 'Microphone access was blocked. Allow it in your browser and try again.'
        : name === 'NotFoundError'
          ? 'No microphone was found on this device.'
          : name === 'NotReadableError'
            ? 'Your microphone is busy in another app or browser tab.'
            : 'Microphone access failed. Check permissions and try again.';

    console.error('Microphone permission denied', e);
    return { ok: false, message };
  }
};

export const createRecognition = (onResult: (text: string, isFinal: boolean) => void, onError?: (e: any) => void) => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  const rec = new SR();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = 'en-IN';

  rec.onresult = (event: any) => {
    let interim = '';
    let final = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const r = event.results[i];
      if (r.isFinal) final += r[0].transcript + ' ';
      else interim += r[0].transcript;
    }
    if (final) onResult(final.trim(), true);
    else if (interim) onResult(interim.trim(), false);
  };
  rec.onerror = (e: any) => onError?.(e);
  return rec;
};
