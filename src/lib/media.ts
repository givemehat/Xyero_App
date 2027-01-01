const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

/**
 * Safely extract an 11-character YouTube video ID from standard watch, share,
 * shorts, or embed URLs. Returns null for non-YouTube or malformed URLs.
 */
export function extractYouTubeId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const u = new URL(candidate);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const host = u.hostname.toLowerCase();
    if (!YT_HOSTS.has(host)) return null;

    if (host === 'youtu.be') {
      const seg = u.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
      return YT_ID_RE.test(seg) ? seg : null;
    }

    const vParam = u.searchParams.get('v');
    if (vParam && YT_ID_RE.test(vParam)) return vParam;

    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')) {
      return YT_ID_RE.test(parts[1]) ? parts[1] : null;
    }

    return null;
  } catch {
    return null;
  }
}

export function getYouTubeEmbedUrl(videoId: string): string {
  const safeId = YT_ID_RE.test(videoId) ? videoId : '';
  return safeId ? `https://www.youtube-nocookie.com/embed/${safeId}?autoplay=1&rel=0&modestbranding=1` : '';
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  const safeId = YT_ID_RE.test(videoId) ? videoId : '';
  return safeId ? `https://img.youtube.com/vi/${safeId}/hqdefault.jpg` : '';
}

export function isValidImageSrc(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Downscale and compress a user-selected image file in the browser so project
 * screenshots stay sharp while remaining safe to persist inside localStorage.
 */
export function compressImageToDataUrl(
  file: File,
  maxDim = 1080,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose an image file (PNG, JPG, WebP, or GIF).'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image must be smaller than 10 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const src = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          const out = canvas.toDataURL('image/webp', quality);
          resolve(out.startsWith('data:image/webp') ? out : canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(canvas.toDataURL('image/jpeg', quality));
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
