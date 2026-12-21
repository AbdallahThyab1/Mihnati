export const canRecord = typeof MediaRecorder !== 'undefined' &&
  MediaRecorder.isTypeSupported('audio/webm');
export async function readRecording(uri: string) {
  if (!uri.startsWith('blob:')) throw Error();
  try {
    const audio = await (await fetch(uri)).blob();
    if (!audio.type.startsWith('audio/webm') || !audio.size || audio.size > 2000000) throw Error();
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(Error());
      reader.readAsDataURL(audio);
    });
    return { data, mime: 'audio/webm' };
  } finally {
    URL.revokeObjectURL(uri);
  }
}
