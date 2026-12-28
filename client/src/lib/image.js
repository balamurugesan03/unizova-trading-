// Turns a picked photo / screenshot into a small JPEG data URL that fits the server's 1 MB request limit.
const MAX_CHARS = 900_000;

export async function fileToImage(file) {
  if (!file?.type.startsWith('image/')) throw new Error('Choose an image (PNG or JPG)');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('This image could not be opened - use a PNG or JPG'); });
    for (const [side, quality] of [[1800, 0.88], [1500, 0.8], [1200, 0.7], [900, 0.6]]) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; // transparent PNGs would turn black in a JPEG
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/jpeg', quality);
      if (out.length <= MAX_CHARS) return out;
    }
    throw new Error('Image is too large');
  } finally {
    URL.revokeObjectURL(url);
  }
}
