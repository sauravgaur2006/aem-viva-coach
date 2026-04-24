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
export const requestMicPermission = async (): Promise<boolean> => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // We don't actually need to keep the stream open for SpeechRecognition.
    stream.getTracks().forEach(t => t.stop());
    return true;
  } catch (e) {
    console.error('Microphone permission denied', e);
    return false;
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
