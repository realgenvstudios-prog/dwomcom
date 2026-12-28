// Product photos live on Cloudinary, which can resize and pick the best
// format on the fly. A card asks for the size it shows, so a phone on mobile
// data downloads a small file instead of the original photo.
//
// Some photos were saved with a size already in their address (for example
// w_1200). Our size is added after it, so Cloudinary shrinks the result
// rather than sending the large one.
//
// Small images (cards, thumbnails) use the lighter quality setting: the
// difference is not visible at that size and the file is about a third smaller.
export function sized(url: string | null, width: number): string | null {
  if (!url) return null;
  const marker = '/image/upload/';
  const at = url.indexOf(marker);
  if (at === -1 || !url.includes('res.cloudinary.com')) return url;
  const head = url.slice(0, at + marker.length);
  const parts = url.slice(at + marker.length).split('/');
  const quality = width <= 400 ? 'q_auto:eco' : 'q_auto';
  const ours = `f_auto,${quality},c_limit,w_${width}`;

  // Leading transformation segments look like "w_1200" or "f_auto,q_auto,c_limit,w_1200";
  // the version ("v1783468813") or the file name comes after them.
  let i = 0;
  while (i < parts.length - 1 && !/^v\d+$/.test(parts[i]) && /^[a-z]{1,3}_[^,/]+(,[a-z]{1,3}_[^,/]+)*$/.test(parts[i])) i++;
  if (parts.slice(0, i).includes(ours)) return url;
  return head + [...parts.slice(0, i), ours, ...parts.slice(i)].join('/');
}
