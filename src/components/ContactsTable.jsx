"use client";

import { useState } from "react";
import { CONTACT_STATUSES } from "@/types/contact";
import { saveContactsAction } from "@/lib/actions";
import { ContactStatusPicker } from "@/components/ContactStatusPicker";
import { pastDueMeetingDays, summarizeContacts } from "@/lib/contacts";
import { useDebouncedAutosave } from "@/components/useDebouncedAutosave";
import { contactRows } from "@/lib/forms/rowKeys";
import { AutosaveStatus } from "@/components/AutosaveStatus";
import { field, panel, removeButton, secondaryButton, sectionTitle } from "@/components/ui";

let nextRowKey = 0;

const UNGROUPED = "Ungrouped";

// Highlighter Gold at a real fill weight, per the accent's "one thing on the
// view that most needs a second signal" role. A meeting whose date has come
// and gone while the contact still reads "Meeting Set" is the one piece of
// going-quiet the status pill cannot show on its own.
function PastDueMeetingFlag({ contact, todayISO }) {
  const days = pastDueMeetingDays(contact, todayISO);
  if (days === null) return null;

  return (
    <span className="tabular-figures w-fit rounded-md bg-brand-accent/35 px-1.5 py-0.5 text-[11px] font-semibold text-brand-accent-deep">
      Meeting was {days} {days === 1 ? "day" : "days"} ago
    </span>
  );
}

function formatPhoneInput(raw) {
  const digits = raw.replace(/\D/g, "").slice(0, 10);
  if (digits.length < 4) return digits;
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function ContactsTable({
  semesterId,
  contacts,
  // Stamped once on the server so the overdue math can't drift between the
  // server render and the client's own clock.
  todayISO,
}) {
  const [rows, setRows] = useState(() =>
    contacts.map((c) => ({
      key: `existing-${c.id}`,
      ...c,
      orgGroup: c.org,
      status: c.status ?? CONTACT_STATUSES[0],
    })),
  );

  const { formRef, scheduleSave, status } = useDebouncedAutosave(
    saveContactsAction,
    { rowKey: contactRows },
  );

  const input = `w-full ${field}`;

  const autoResizeNotes = (el) => {
    if (!el) return;
    el.style.height = "auto";
    // The 2px is the border, which scrollHeight leaves out.
    el.style.height = `${el.scrollHeight + 2}px`;
  };

  const addRow = () =>
    setRows((rs) => [
      ...rs,
      {
        key: `new-${nextRowKey++}`,
        id: crypto.randomUUID(),
        isNew: true,
        semesterId,
        org: "",
        orgGroup: "",
        position: "",
        status: "Not Reached Out",
        phone: "",
        meetingDate: null,
        notes: "",
      },
    ]);

  // Typed values also go into the row's state, though the inputs stay
  // uncontrolled: typing an org moves the row into that org's card on blur,
  // which rebuilds its inputs from state. Without this they came back with
  // the values from page load, blanking a new contact's name.
  const remember = (key, field) => (e) => {
    const value = e.target.value;
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  };

  const removeRow = (key) => {
    setRows((rs) => rs.filter((r) => r.key !== key));
    scheduleSave();
  };

  // Contacts are grouped by their own free-text org name — nobody is limited
  // to a fixed list of orgs, they name their own groups just by typing one in. Order follows first appearance so cards don't
  // jump around while someone is mid-edit. Grouping uses orgGroup (committed
  // on blur) rather than the live org value, otherwise every keystroke moves
  // the row into a new group card and unmounts the input mid-type.
  const groupOrder = [];
  const groups = new Map();
  for (const row of rows) {
    const org = row.orgGroup.trim() || UNGROUPED;
    if (!groups.has(org)) {
      groupOrder.push(org);
      groups.set(org, []);
    }
    groups.get(org).push(row);
  }

  // Recomputed from live rows, not from the server's copy, so the line tracks
  // the edit an officer just made instead of the page they loaded.
  const summary = summarizeContacts(rows, todayISO);
  const summaryParts = [
    summary.notReachedOut && `${summary.notReachedOut} not reached out`,
    summary.awaitingReply && `${summary.awaitingReply} awaiting reply`,
    summary.meetingPassed && `${summary.meetingPassed} meeting date passed`,
  ].filter(Boolean);

  return (
    <form
      ref={formRef}
      onSubmit={(e) => e.preventDefault()}
      onChange={scheduleSave}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="semesterId" value={semesterId} />

      {summaryParts.length > 0 && (
        <p className="tabular-figures text-sm text-brand-ink/75">
          {summaryParts.join(" · ")}
        </p>
      )}

      {rows.length === 0 && (
        <p className={`p-5 text-sm text-brand-ink/75 ${panel}`}>
          No contacts yet. Add the people you plan with at other orgs, and track who you&apos;ve heard back from.
        </p>
      )}

      {/* items-start: a card is as tall as its own contacts, not its neighbor's. */}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groupOrder.map((org) => (
          <section key={org} className={`p-4 ${panel}`}>
            <h3 className={`wrap-anywhere ${sectionTitle}`}>{org}</h3>
            <div className="mt-3 flex flex-col divide-y divide-paper-line">
              {groups.get(org).map((row) => (
                <div key={row.key} className="flex min-w-0 flex-col gap-2 py-4 first:pt-0 last:pb-0">
                  <input type="hidden" name="contactId" value={row.id} />

                  {/* The person leads each block. Every block in a card shares
                      the same org, so leading with that made them all look alike. */}
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      name="contactPosition"
                      defaultValue={row.position}
                      onChange={remember(row.key, "position")}
                      autoFocus={row.isNew && row.orgGroup === ""}
                      aria-label="Contact name or role"
                      placeholder="Name or role, e.g. Social Chair"
                      className={`flex-1 font-semibold placeholder:font-normal ${field}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeRow(row.key)}
                      aria-label={`Remove ${row.position || "contact"}`}
                      title="Remove"
                      className={removeButton}
                    >
                      ✕
                    </button>
                  </div>
                  <ContactStatusPicker
                    name="contactStatus"
                    value={row.status}
                    onChange={(status) => {
                      setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, status } : r)));
                      scheduleSave();
                    }}
                  />
                  <PastDueMeetingFlag contact={row} todayISO={todayISO} />
                  <input
                    type="text"
                    name="contactOrg"
                    value={row.org}
                    onChange={remember(row.key, "org")}
                    onBlur={remember(row.key, "orgGroup")}
                    aria-label="Organization"
                    placeholder="Org, e.g. a partner club or chapter"
                    className={input}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      name="contactPhone"
                      defaultValue={row.phone}
                      onChange={(e) => {
                        e.target.value = formatPhoneInput(e.target.value);
                        remember(row.key, "phone")(e);
                      }}
                      aria-label="Phone number"
                      placeholder="(555) 555-5555"
                      className={input}
                    />
                    <input
                      type="date"
                      name="contactMeetingDate"
                      // Controlled, unlike the other text fields: the overdue
                      // flag above reads this value, so it has to update as
                      // soon as the date changes.
                      value={row.meetingDate ?? ""}
                      onChange={(e) => {
                        const meetingDate = e.target.value || null;
                        setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, meetingDate } : r)));
                      }}
                      aria-label="Meeting date"
                      title="Meeting date"
                      className={input}
                    />
                  </div>
                  <textarea
                    name="contactNotes"
                    defaultValue={row.notes}
                    aria-label="Notes"
                    placeholder="Notes"
                    rows={1}
                    ref={autoResizeNotes}
                    onInput={(e) => autoResizeNotes(e.currentTarget)}
                    onChange={remember(row.key, "notes")}
                    className={`${input} max-h-64 resize-none`}
                  />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <button type="button" onClick={addRow} className={`self-start ${secondaryButton}`}>
        + Add contact
      </button>
      <AutosaveStatus {...status} />
    </form>
  );
}
