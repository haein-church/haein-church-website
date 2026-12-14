export type MediaMetadata = {
  name?: string | null;
  mime?: string | null;
  url?: string | null;
};

const imageExtension = /\.(jpe?g|png|gif|webp)(?:[?#].*)?$/i;

export function isImageMedia(file: MediaMetadata) {
  return /^image\//i.test(file.mime ?? '')
    || imageExtension.test(file.name ?? '')
    || imageExtension.test(file.url ?? '');
}
