/* Editor icons: inline 16px stroked SVGs, as in the design (no icon library). */

type P = { size?: number };
const svg = (size: number, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    {children}
  </svg>
);

export const BackIcon = ({ size = 16 }: P) => svg(size, <path d="M10 3.5L5.5 8 10 12.5" />);
export const UndoIcon = ({ size = 16 }: P) => svg(size, <path d="M5.5 4L2.5 7l3 3M2.8 7h7a3.5 3.5 0 010 7H8" />);
export const RedoIcon = ({ size = 16 }: P) => svg(size, <path d="M10.5 4l3 3-3 3M13.2 7h-7a3.5 3.5 0 000 7H8" />);
export const PlusIcon = ({ size = 16 }: P) => svg(size, <path d="M8 3v10M3 8h10" />);
export const DragIcon = ({ size = 14 }: P) => (
  <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
    {[3, 7, 11].flatMap((y) => [4.5, 9.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" />))}
  </svg>
);
export const CopyIcon = ({ size = 16 }: P) => svg(size, <><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 3.5v-.5A1.5 1.5 0 009 1.5H3A1.5 1.5 0 001.5 3v6A1.5 1.5 0 003 10.5h.5" /></>);
export const TrashIcon = ({ size = 16 }: P) => svg(size, <path d="M2.5 4.5h11M6 4.5V3h4v1.5M4 4.5l.7 9h6.6l.7-9" />);
export const MoreIcon = ({ size = 16 }: P) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <circle cx="3.5" cy="8" r="1.3" />
    <circle cx="8" cy="8" r="1.3" />
    <circle cx="12.5" cy="8" r="1.3" />
  </svg>
);
export const CloseIcon = ({ size = 16 }: P) => svg(size, <path d="M4 4l8 8M12 4l-8 8" />);
export const EyeIcon = ({ size = 16 }: P) => svg(size, <><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" /><circle cx="8" cy="8" r="2" /></>);
export const GearIcon = ({ size = 16 }: P) => svg(size, <><circle cx="8" cy="8" r="2.2" /><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" /></>);
export const DesktopIcon = ({ size = 16 }: P) => svg(size, <><rect x="1.5" y="2.5" width="13" height="8.5" rx="1" /><path d="M5.5 13.5h5M8 11v2.5" /></>);
export const PhoneIcon = ({ size = 16 }: P) => svg(size, <><rect x="4.5" y="1.5" width="7" height="13" rx="1.5" /><path d="M7 12.5h2" /></>);
export const LogicIcon = ({ size = 12 }: P) => svg(size, <path d="M3 2.5v5a2 2 0 002 2h7M9.5 7l2.5 2.5L9.5 12" />);
export const CheckIcon = ({ size = 14 }: P) => svg(size, <path d="M3 8.5l3 3 7-7.5" />);
export const WarningIcon = ({ size = 14 }: P) => svg(size, <><path d="M8 2l6.5 11.5h-13z" /><path d="M8 6.5v3.2M8 11.5v.2" /></>);
