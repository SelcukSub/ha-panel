import { useHome } from '../data/store';
import { copy } from '../i18n';

export const useControlsEnabled = () => useHome((s) => s.status === 'connected');

export function ConnectionBanner() {
  const status = useHome((s) => s.status);
  if (status === 'connected') return null;
  const text = status === 'connecting' ? copy.connection.connecting : status === 'error' ? copy.connection.error : copy.connection.lost;
  return (
    <div role="status"
      className="absolute left-1/2 top-4 z-50 -translate-x-1/2 rounded-2xl border border-caution-line bg-caution-bg px-5 py-3 text-[15px] font-semibold text-[#F6D7AE]">
      {text}
    </div>
  );
}
