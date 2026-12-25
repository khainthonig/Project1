export function optimizeCloudinaryUrl(url: string, width = 700): string {
  if (!url || !url.includes('res.cloudinary.com')) return url;
  const marker = '/image/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;

  const afterUpload = url.slice(idx + marker.length);
  const firstSegment = afterUpload.split('/')[0] || '';
  if (/\bw_\d+/.test(firstSegment)) {
    return url;
  }

  return `${url.slice(0, idx + marker.length)}w_${width},c_limit,q_auto,f_auto/${afterUpload}`;
}
