import { QRCodeSVG } from 'qrcode.react';

interface InviteQrCodeProps {
  readonly link: string;
  readonly label: string;
  readonly caption: string;
}

const QR_QUIET_ZONE_MODULES = 2;
const QR_DARK_MODULE = '#33210f';
const QR_LIGHT_MODULE = '#fffbf0';

// @FollowsBlueprint atom-plain
export function InviteQrCode({ link, label, caption }: InviteQrCodeProps) {
  return (
    <figure className="flex flex-col items-center gap-2">
      <QRCodeSVG
        value={link}
        level="M"
        marginSize={QR_QUIET_ZONE_MODULES}
        fgColor={QR_DARK_MODULE}
        bgColor={QR_LIGHT_MODULE}
        role="img"
        aria-label={label}
        className="rounded-panel block h-auto w-full max-w-64"
      />
      <figcaption className="font-display text-center text-2xl font-semibold tracking-wider">
        {caption}
      </figcaption>
    </figure>
  );
}
