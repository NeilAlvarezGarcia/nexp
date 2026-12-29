// 20px stroke icons. Decorative: the text next to them carries the meaning.
// They grow with the device's text size: `--u` is in globals.css.
function Icon({ size = 20, children }: { size?: number; children: React.ReactNode }) {
  const scaled = `calc(${size} * var(--u))`;
  return (
    <svg
      width={size}
      height={size}
      style={{ width: scaled, height: scaled, flex: "none" }}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

type Props = { size?: number };

export const HomeIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />
  </Icon>
);
export const CalendarIcon = (p: Props) => (
  <Icon {...p}>
    <rect x="4" y="5" width="16" height="15" rx="3" />
    <path d="M4 10h16M8.5 3v4M15.5 3v4" />
  </Icon>
);
export const TagIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M4 5a1 1 0 0 1 1-1h6.2a1 1 0 0 1 .7.3l7.8 7.8a1 1 0 0 1 0 1.4l-6.2 6.2a1 1 0 0 1-1.4 0L4.3 11.9a1 1 0 0 1-.3-.7z" />
    <circle cx="8.5" cy="8.5" r="1.2" />
  </Icon>
);
export const PlusIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
export const ChevronIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m9 6 6 6-6 6" />
  </Icon>
);
export const BackIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m14 6-6 6 6 6" />
  </Icon>
);
export const TrashIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M5 7h14M10 7V5h4v2M7 7l.8 11.1a1 1 0 0 0 1 .9h6.4a1 1 0 0 0 1-.9L17 7" />
  </Icon>
);
export const PencilIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M5 19h3.5L19 8.5 15.5 5 5 15.5z" />
  </Icon>
);
export const UserIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 19.5a7 7 0 0 1 14 0" />
  </Icon>
);
export const EyeIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);
export const EyeOffIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M9.9 5.8A8.6 8.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.3 7.7A16.5 16.5 0 0 0 2.5 12S6 18.5 12 18.5a8.7 8.7 0 0 0 4.3-1.2" />
    <path d="M10 10a3 3 0 0 0 4.1 4.1M4 4l16 16" />
  </Icon>
);
export const DownloadIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
  </Icon>
);
/** The Share button as iOS draws it. */
export const ShareIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 15V3.5M8 7l4-4 4 4M8.5 10H7a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 17 10h-1.5" />
  </Icon>
);
export const MoreIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="12" cy="5.5" r="1" fill="currentColor" />
    <circle cx="12" cy="12" r="1" fill="currentColor" />
    <circle cx="12" cy="18.5" r="1" fill="currentColor" />
  </Icon>
);
