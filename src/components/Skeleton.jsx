import { Page } from "@/components/Page";
import { panel } from "@/components/ui";

/** A gray stand-in for one piece of content. Size it with `className`. */
export function Bone({ className }) {
  return <div className={`animate-pulse rounded-md bg-brand-ink/10 ${className}`} />;
}

/** A text field's stand-in, the same height as the real one. */
export const FieldBone = ({ className = "" }) => <Bone className={`h-[42px] rounded-lg sm:h-[38px] ${className}`} />;

/** The semester list in a page's title row. */
export const SwitcherBone = () => <Bone className="h-9 w-full rounded-lg sm:w-56" />;

/** A loading page, announced once instead of as a pile of empty boxes. */
export function PageSkeleton({ title, actions, narrow, children }) {
  return (
    <div role="status" data-skeleton={title}>
      <span className="sr-only">Loading {title}</span>
      <Page title={title} actions={actions} narrow={narrow}>
        {children}
      </Page>
    </div>
  );
}

/** Gray bars exactly where `children`, the words that will be there, wrap. */
export const TextBone = ({ className = "", children }) => (
  <p aria-hidden className={`text-sm ${className}`}>
    <span className="animate-pulse rounded-md bg-brand-ink/10 box-decoration-clone text-transparent select-none">
      {children}
    </span>
  </p>
);

/** A section's title and the sentence under it. */
export const SectionTitleBone = ({ intro, className = "max-w-3xl" }) => (
  <div>
    <Bone className="h-6 w-36" />
    <TextBone className={`mt-0.5 ${className}`}>{intro}</TextBone>
  </div>
);

export const PanelBone = ({ className = "", children }) => (
  <div data-skeleton-panel="" className={`${panel} ${className}`}>
    {children}
  </div>
);

export const times = (count, render) => Array.from({ length: count }, (_, i) => render(i));
