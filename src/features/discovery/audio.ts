import { File } from 'expo-file-system';
export const canRecord = true;
export async function readRecording(uri: string) {
  const source = new File(uri);
  try {
    if (!source.size || source.size > 2000000) throw Error();
    return { data: await source.base64(), mime: 'audio/mp4' };
  } finally {
    if (source.exists) source.delete();
  }
}
