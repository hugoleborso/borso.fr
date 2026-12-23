type PreviewReference = (image: HTMLImageElement | null) => (() => void) | undefined;

// @FollowsBlueprint ref-callback-browser-api
export function previewPhoto(photo: File): PreviewReference {
  return (image) => {
    if (image === null) return undefined;
    const address = URL.createObjectURL(photo);
    image.setAttribute('src', address);
    return () => {
      URL.revokeObjectURL(address);
    };
  };
}
