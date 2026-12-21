import * as secure from 'expo-secure-store';
// Write the manifest last so interrupted writes cannot mix generations.
async function removeItem(key: string) {
  const manifest = await secure.getItemAsync(key);
  await secure.deleteItemAsync(key);
  if (manifest) {
    const [generation, count] = manifest.split('.');
    for (let i = 0; i < Number(count); i++) {
      await secure.deleteItemAsync(key + '.' + generation + '.' + i);
    }
  }
}
export default {
  removeItem,
  async setItem(key: string, value: string) {
    const chunks = encodeURIComponent(value).match(/.{1,1800}/g) ?? [];
    const generation = String(Date.now());
    await removeItem(key);
    for (const [i, chunk] of chunks.entries()) {
      await secure.setItemAsync(
        key + '.' + generation + '.' + i,
        chunk,
      );
    }
    await secure.setItemAsync(key, generation + '.' + chunks.length);
  },
  async getItem(key: string) {
    const manifest = await secure.getItemAsync(key);
    if (!manifest) return null;
    const [generation, count] = manifest.split('.');
    let result = '';
    for (let i = 0; i < Number(count); i++) {
      const part = await secure.getItemAsync(key + '.' + generation + '.' + i);
      if (!part) return null;
      result += part;
    }
    return decodeURIComponent(result);
  },
};
