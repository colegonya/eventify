import { FreshOnArrival } from "@/components/FreshOnArrival";
import { renderStamp } from "@/lib/renderStamp";

/**
 * A page's outer spacing and its title row, laid out like the calendar's
 * toolbar: name on the left, controls on the right. The app title in the
 * header is the <h1>, so this is an <h2>.
 */
export function Page({ title, actions, narrow = false, children }) {
  return (
    <div className={`flex min-w-0 flex-col gap-5 px-3 pt-2 pb-8 md:px-4 ${narrow ? "max-w-5xl" : ""}`}>
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-lg font-semibold text-brand-ink md:text-xl">{title}</h2>
        {actions && <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:w-full">{actions}</div>}
      </div>
      <FreshOnArrival stamp={renderStamp()}>{children}</FreshOnArrival>
    </div>
  );
}
