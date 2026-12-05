import { LoaderCircle, type LucideIcon } from 'lucide-react';

/** The spinning "working" icon. */
export function Spinner({ size = 18 }: { size?: number }) {
  return <LoaderCircle size={size} aria-hidden="true" className="animate-spin" />;
}

/** A button's icon that turns into the spinner while its action runs. */
export function BusyIcon({
  icon: Icon,
  busy,
  size = 18,
}: {
  icon: LucideIcon;
  busy: boolean;
  size?: number;
}) {
  return busy ? <Spinner size={size} /> : <Icon size={size} aria-hidden="true" />;
}
