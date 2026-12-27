import type { ComponentProps, JSX } from 'react';

interface PreviewImageProps extends Pick<ComponentProps<'img'>, 'onError' | 'onLoad'> {
  readonly source: string;
  readonly alternativeText: string;
  readonly className: string;
}

// @FollowsBlueprint atom-plain
export function PreviewImage({
  source,
  alternativeText,
  ...image
}: PreviewImageProps): JSX.Element {
  return <img src={source} alt={alternativeText} {...image} />;
}
