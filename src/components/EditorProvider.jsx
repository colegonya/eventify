"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { computeSemesterBudget } from "@/lib/budget";
import { buildCalendarHref } from "@/lib/calendarUrl";
import { shiftEvent } from "@/lib/calendarEvents";
import { duplicateDraft } from "@/lib/duplicateEvent";
import { daysBetween } from "@/lib/dates";
import { moveEventAction } from "@/lib/actions";
import { useModalDialog } from "@/components/useModalDialog";
import { primaryButton, secondaryButton } from "@/components/ui";
import { QuickAdd } from "@/components/calendar/QuickAdd";

// Long enough that opening the calendar and leaving, or paging through it,
// doesn't fetch the editor's data each time.
const WARM_DELAY_MS = 500;
// Data loaded ahead of time is dropped after this, and fetched on opening.
const WARM_LIFETIME_MS = 5 * 60 * 1000;

async function fetchEditorData(semesterId) {
  const response = await fetch(`/calendar/editor-data?${new URLSearchParams({ semester: semesterId })}`);
  // Signed out, the proxy answers with the login page instead.
  if (!response.ok || response.redirected) throw new Error("Couldn't load the editor's data.");
  return response.json();
}

function EventFormSkeleton() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 rounded-2xl bg-background p-5 shadow-[var(--shadow-overlay)] md:p-7">
      <div className="h-6 w-40 animate-pulse rounded-lg bg-brand-ink/10" />
      <div className="h-24 w-full animate-pulse rounded-lg bg-brand-ink/10" />
      <div className="h-40 w-full animate-pulse rounded-lg bg-brand-ink/10" />
    </div>
  );
}

// EventForm (and the DrinkCalculator it pulls in) is only ever rendered
// behind `open &&` below, but a static import would still ship its JS to
// every /calendar visit whether the dialog opens or not. Loaded on demand
// instead. Keep `ssr: true` (the default) rather than reaching for
// `ssr: false` to trim it further — a Budget-page alert can deep-link to
// `/calendar?...&event=X` with the dialog already open on first load, and
// that still needs to render inline in the server HTML, not flash in after
// hydration.
const EventForm = dynamic(
  () => import("@/components/EventForm").then((mod) => mod.EventForm),
  { loading: EventFormSkeleton },
);

function EditorLoadError({ onRetry, onClose }) {
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-2xl flex-col items-center gap-3 rounded-lg border border-paper-line bg-background p-7 text-center shadow-[var(--shadow-overlay)]"
    >
      <h2 id="event-editor-title" className="text-base font-semibold text-brand-ink">
        Couldn&apos;t load the editor
      </h2>
      <p className="max-w-sm text-sm text-brand-ink/75">Check your connection, then try again.</p>
      <div className="mt-1 flex items-center gap-3">
        <button
          type="button"
          onClick={onRetry}
          className={primaryButton}
        >
          Try again
        </button>
        <button
          type="button"
          onClick={onClose}
          className={secondaryButton}
        >
          Close
        </button>
      </div>
    </div>
  );
}

const EditorContext = createContext(null);

export function useEditor() {
  const ctx = useContext(EditorContext);
  if (!ctx) {
    throw new Error("useEditor must be used within an EditorProvider");
  }
  return ctx;
}

export function EditorProvider({
  events,
  chapterName,
  semesterId,
  semesters,
  maxBudgetCents,
  month,
  categories,
  // Only set when the page loaded with the editor already open (a deep-linked
  // ?event=/?new= URL) — the server fetched the editor's supporting data
  // up front for that case, so the form is in the first HTML.
  initialEditorData = null,
  children,
}) {
  const searchParams = useSearchParams();
  const categoriesById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const writeParams = useCallback(
    (patch, push) => {
      // The address bar, not searchParams, which can trail just after a move.
      const url = buildCalendarHref(new URLSearchParams(window.location.search), patch);
      // Opening pushes a history entry so the browser Back button closes the
      // editor (via popstate → useSearchParams). Closing replaces in place so
      // we always land on a clean calendar URL, even for a cold-loaded
      // ?event= link that has no prior entry to go back to.
      if (push) {
        window.history.pushState(null, "", url);
      } else {
        window.history.replaceState(null, "", url);
      }
    },
    [],
  );

  const openEvent = useCallback(
    (id) => {
      writeParams({ event: id, new: null, date: null }, true);
    },
    [writeParams],
  );

  // What the quick-add box is holding, and what "More options" or "Duplicate"
  // hands on to the full editor. Neither belongs in the URL.
  const [quick, setQuick] = useState(null);
  const [draft, setDraft] = useState(null);
  const openQuick = useCallback((next) => setQuick(next), []);

  const openNew = useCallback(
    (date) => {
      setDraft(null);
      writeParams({ event: null, new: "1", date }, true);
    },
    [writeParams],
  );

  const moreOptions = useCallback(
    (values) => {
      setQuick(null);
      // Next frame, so the quick box has handed focus back before the editor
      // notes where to return it.
      requestAnimationFrame(() => {
        setDraft(values);
        writeParams({ event: null, new: "1", date: values.startDate }, true);
      });
    },
    [writeParams],
  );

  // Takes the original's place in the history, so Back still closes the editor.
  const duplicate = useCallback(
    (event) => {
      setDraft(duplicateDraft(event));
      writeParams({ event: null, new: "1", date: null }, false);
    },
    [writeParams],
  );

  const close = useCallback(() => {
    setDraft(null);
    writeParams({ event: null, new: null, date: null }, false);
  }, [writeParams]);

  const eventId = searchParams.get("event");
  const isNew = searchParams.get("new") !== null;
  const date = searchParams.get("date");

  const editingEvent = eventId
    ? events.find((e) => e.id === eventId) ?? null
    : null;
  const open = eventId ? editingEvent !== null : isNew;

  // The open form can hold the dialog open to ask before throwing away an
  // edit. It registers a function that returns true when it did that.
  // Saving and deleting call `close` directly, since nothing is lost there.
  const closeGuard = useRef(null);
  const setCloseGuard = useCallback((guard) => {
    closeGuard.current = guard;
  }, []);
  const requestClose = useCallback(() => {
    if (closeGuard.current?.()) return;
    close();
  }, [close]);

  const dialogRef = useModalDialog(open, requestClose);

  // Drink presets/groups, categorySpendStats, and equipmentExpectedCents are
  // only used inside the dialog below, so they aren't part of the page. They
  // load just after it instead, along with the EventForm chunk, so the editor
  // opens at once. The form's mount waits on `editorData`, since
  // DrinkCalculator seeds its row state from `drinkItemGroups` only once.
  const [loaded, setLoaded] = useState(initialEditorData && { semesterId, data: initialEditorData });
  const editorData = loaded?.semesterId === semesterId ? loaded.data : null;
  const [loadFailed, setLoadFailed] = useState(false);
  // Bumped by "Try again" to run the fetch below once more.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [, startTransition] = useTransition();

  // Closed: load it ahead, and again whenever the calendar's events change. A
  // failure is left for opening to report.
  useEffect(() => {
    if (open) return;
    let cancelled = false;
    let expiry;
    const timer = setTimeout(async () => {
      import("@/components/EventForm");
      const data = await fetchEditorData(semesterId).catch(() => null);
      if (cancelled || !data) return;
      setLoaded({ semesterId, data });
      expiry = setTimeout(() => setLoaded(null), WARM_LIFETIME_MS);
    }, WARM_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(expiry);
    };
  }, [open, semesterId, events]);

  // Opened before that finished, or on a link that already had the data (see
  // initialEditorData).
  const ready = editorData !== null;
  useEffect(() => {
    if (!open || ready) return;
    let cancelled = false;
    import("@/components/EventForm");
    startTransition(async () => {
      setLoadFailed(false);
      try {
        const data = await fetchEditorData(semesterId);
        if (!cancelled) setLoaded({ semesterId, data });
      } catch {
        // Without this the skeleton would stay up forever.
        if (!cancelled) setLoadFailed(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, ready, semesterId, loadAttempt]);

  // Whatever happened in the editor can have changed it (a new drink, a
  // purchase), so the next opening gets a new copy.
  useEffect(() => {
    if (!open) return;
    return () => setLoaded(null);
  }, [open]);

  // Drag-to-move shows the event on its new day as soon as it's dropped.
  // The optimistic copy lasts until the move's transition ends: by then the
  // server has sent the calendar with the event really moved, or refused,
  // and the event is back where it was.
  const [, startMoveTransition] = useTransition();
  const [pendingMoves, addPendingMove] = useOptimistic([], (moves, move) => [...moves, move]);
  const movedEvents = useMemo(() => {
    const moved = new Map();
    for (const { eventId, deltaDays } of pendingMoves) {
      const event = moved.get(eventId) ?? events.find((e) => e.id === eventId);
      if (event) moved.set(eventId, shiftEvent(event, deltaDays));
    }
    return moved;
  }, [pendingMoves, events]);

  const moveEvent = useCallback(
    (eventId, fromIso, toIso) => {
      startMoveTransition(async () => {
        addPendingMove({ eventId, deltaDays: daysBetween(fromIso, toIso) });
        let result = null;
        try {
          const owner = events.find((e) => e.id === eventId)?.semesterId ?? semesterId;
          result = await moveEventAction(owner, eventId, fromIso, toIso);
        } catch {
          // Reported below, same as a refusal.
        }
        if (!result?.ok) {
          toast.error(
            result?.error
              ? `Couldn't move the event. ${result.error}`
              : "Couldn't move the event. Check your connection and try again.",
          );
        }
      });
    },
    [events, semesterId, addPendingMove],
  );

  // An event that runs over from the semester before or after is saved back to
  // its own semester, and doesn't count toward this one's budget.
  const editorSemesterId = editingEvent?.semesterId ?? semesterId;
  const visiting = editorSemesterId !== semesterId;

  // Budget for the form's live headroom preview, excluding the event being
  // edited so its own spend isn't double-counted.
  const otherEventsExpectedCents = useMemo(() => {
    const budget = computeSemesterBudget(events.filter((e) => e.semesterId === semesterId), categoriesById);
    const thisContribution = editingEvent
      ? budget.perEvent.get(editingEvent.id)?.expectedContributionCents ?? 0
      : 0;
    return budget.expectedSpendCents - thisContribution + (editorData?.equipmentExpectedCents ?? 0);
  }, [events, categoriesById, editingEvent, editorData, semesterId]);

  const value = useMemo(
    () => ({ openEvent, openNew, openQuick, close, moveEvent, movedEvents }),
    [openEvent, openNew, openQuick, close, moveEvent, movedEvents],
  );

  return (
    <EditorContext.Provider value={value}>
      {children}
      {quick && (
        <QuickAdd
          semesterId={semesterId}
          chapterName={chapterName}
          categories={categories}
          draft={quick}
          onClose={() => setQuick(null)}
          onMore={moreOptions}
        />
      )}
      {open && (
        <div
          className="animate-scrim-in fixed inset-0 z-50 scroll-pt-28 overflow-y-auto bg-brand-ink/40 pt-3 md:p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) requestClose();
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-editor-title"
            tabIndex={-1}
            className="animate-panel-in mx-auto min-h-full w-full max-w-4xl outline-none md:my-6 md:min-h-0"
          >
            {editorData ? (
              <EventForm
                key={eventId ?? "new"}
                semesterId={editorSemesterId}
                semesters={semesters}
                chapterName={chapterName}
                event={editingEvent}
                draft={editingEvent ? null : draft}
                defaultDate={date ?? `${month}-01`}
                maxBudgetCents={maxBudgetCents}
                otherEventsExpectedCents={otherEventsExpectedCents}
                showBudgetTotal={!visiting}
                categories={categories}
                categorySpendStats={editorData.categorySpendStats}
                drinkPresets={editorData.drinkPresets}
                drinkItemGroups={editorData.drinkItemGroups}
                onClose={close}
                onDuplicate={duplicate}
                onRequestClose={requestClose}
                setCloseGuard={setCloseGuard}
              />
            ) : loadFailed ? (
              <EditorLoadError onRetry={() => setLoadAttempt((n) => n + 1)} onClose={close} />
            ) : (
              <EventFormSkeleton />
            )}
          </div>
        </div>
      )}
    </EditorContext.Provider>
  );
}
