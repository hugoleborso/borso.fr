// @AssetSource https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg google-sign-in-branding-guidelines
const BLUE_ARC_PATH =
  'M117.6 61.36c0-4.25-.38-8.34-1.09-12.27H60v23.21h32.29c-1.39 7.5-5.62 13.85-11.97 18.11v15.06h19.39c11.35-10.45 17.89-25.83 17.89-44.1Z';
const GREEN_ARC_PATH =
  'M60 120c16.2 0 29.78-5.37 39.71-14.54L80.32 90.41c-5.37 3.6-12.25 5.73-20.32 5.73-15.63 0-28.85-10.56-33.57-24.74H6.38v15.55C16.25 106.55 36.55 120 60 120Z';
const YELLOW_ARC_PATH =
  'M26.43 71.4c-1.2-3.6-1.88-7.45-1.88-11.4s.68-7.8 1.88-11.4V33.05H6.38C2.32 41.15 0 50.32 0 60s2.32 18.85 6.38 26.95L26.43 71.4Z';
const RED_ARC_PATH =
  'M60 23.86c8.81 0 16.72 3.03 22.94 8.98l17.21-17.21C89.75 5.95 76.17 0 60 0 36.55 0 16.25 13.45 6.38 33.05L26.43 48.6C31.15 34.42 44.37 23.86 60 23.86Z';

// @FollowsBlueprint atom-plain
export function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 120" className="size-5 shrink-0">
      <path fill="#4285F4" d={BLUE_ARC_PATH} />
      <path fill="#34A853" d={GREEN_ARC_PATH} />
      <path fill="#FBBC05" d={YELLOW_ARC_PATH} />
      <path fill="#EA4335" d={RED_ARC_PATH} />
    </svg>
  );
}
