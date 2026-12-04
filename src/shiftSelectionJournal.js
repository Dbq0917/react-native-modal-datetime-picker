import {
  SELECTION_STEP,
  applySelectionEvent,
  beginSelectionSequence,
  cancelSelectionSequence,
  cloneDate,
  confirmSelectionSequence,
  isTransientStep,
  normalizeMode,
  restoreSelectionSequence,
  setSelectionMode,
  updateSelectionDate,
} from "./selectionSequence";

export const JOURNAL_SCHEMA_VERSION = 2;
export const DEFAULT_STORAGE_KEY_PREFIX = "react-native-modal-datetime-picker";

export function createMemorySelectionStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
    getAll() {
      const result = {};
      values.forEach((value, key) => {
        result[key] = value;
      });
      return result;
    },
  };
}

function toStorageKeyPart(selectionKey) {
  return String(selectionKey);
}

export function buildJournalStorageKey(
  selectionKey,
  storageKeyPrefix = DEFAULT_STORAGE_KEY_PREFIX
) {
  return `${storageKeyPrefix}:shift:${toStorageKeyPart(selectionKey)}:journal`;
}

export function buildLegacyStorageKeys(
  selectionKey,
  storageKeyPrefix = DEFAULT_STORAGE_KEY_PREFIX,
  legacySelectionKey
) {
  const key = toStorageKeyPart(selectionKey);
  const keys = [];

  if (typeof legacySelectionKey === "function") {
    const customKeys = legacySelectionKey(selectionKey);
    if (Array.isArray(customKeys)) {
      keys.push(...customKeys.filter(Boolean));
    } else if (customKeys) {
      keys.push(customKeys);
    }
  } else if (typeof legacySelectionKey === "string") {
    keys.push(legacySelectionKey);
  }

  keys.push(
    key,
    `date:${key}`,
    `selection-date:${key}`,
    `selection:${key}`,
    `${storageKeyPrefix}:${key}:date`,
    `${storageKeyPrefix}:date:${key}`,
    `${storageKeyPrefix}:shift:${key}:date`,
    `${storageKeyPrefix}:shift:${key}`,
    `${storageKeyPrefix}:${key}`
  );

  return [...new Set(keys)];
}

export function resolveSelectionKey(props = {}, fallbackDate) {
  const explicitKey =
    props.selectionKey ??
    props.shiftKey ??
    props.shiftId ??
    props.pickerKey ??
    props.pickerId ??
    props.selectionId ??
    props.testID ??
    props.id;

  if (explicitKey !== undefined && explicitKey !== null && explicitKey !== "") {
    return String(explicitKey);
  }

  const date =
    (fallbackDate instanceof Date &&
      !Number.isNaN(fallbackDate.getTime()) &&
      fallbackDate) ||
    (props.date instanceof Date &&
      !Number.isNaN(props.date.getTime()) &&
      props.date);

  return date ? `date:${date.toISOString()}` : "default";
}

function parseDateValue(value) {
  if (value instanceof Date) {
    return cloneDate(value);
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return cloneDate(new Date(value));
  }

  if (typeof value === "string" && value.trim() !== "") {
    return cloneDate(new Date(value));
  }

  return null;
}

function getLegacyRecord(value, options) {
  const nested =
    value &&
    (value.selection ||
      value.sequence ||
      value.state ||
      value.selectionState ||
      value);
  const mode = normalizeMode(
    (nested && nested.mode) || (value && value.mode) || options.mode
  );
  const date =
    parseDateValue(
      (nested &&
        (nested.date ||
          nested.selectedDate ||
          nested.selectionDate ||
          nested.value ||
          nested.timestamp)) ||
        (value &&
          (value.date || value.selectedDate || value.value || value.timestamp))
    ) || parseDateValue(value);
  const explicitStep =
    (nested && (nested.step || nested.phase)) ||
    (value && (value.step || value.phase));
  const step =
    explicitStep ||
    (mode === "date" ? SELECTION_STEP.DATE : SELECTION_STEP.TIME);
  const version =
    (nested && (nested.version ?? nested.sequenceVersion)) ??
    (value && (value.version ?? value.sequenceVersion)) ??
    0;

  if (!date) {
    return null;
  }

  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    version: typeof version === "number" ? version : 0,
    step,
    phase: step,
    mode,
    date: date.toISOString(),
    selectedDate: date.toISOString(),
    confirmedDate: null,
    settledEventId: null,
    sequenceId:
      (nested && nested.sequenceId) || (value && value.sequenceId) || null,
    requestId: null,
    updatedAt: Date.now(),
    migrated: true,
  };
}

function normalizeJournalRecord(value, options = {}) {
  if (value === null || value === undefined) {
    return null;
  }

  let parsed = value;

  if (typeof parsed === "string") {
    const text = parsed.trim();

    if (!text) {
      return null;
    }

    try {
      parsed = JSON.parse(text);
    } catch (error) {
      return getLegacyRecord(text, options);
    }
  }

  if (typeof parsed === "number" || parsed instanceof Date) {
    return getLegacyRecord(parsed, options);
  }

  if (typeof parsed !== "object") {
    return getLegacyRecord(parsed, options);
  }

  if (Array.isArray(parsed)) {
    return null;
  }

  const nested =
    parsed.state ||
    parsed.sequence ||
    parsed.selection ||
    parsed.selectionState ||
    parsed;
  const hasSchema =
    parsed.schemaVersion !== undefined ||
    parsed.schema !== undefined ||
    nested.schemaVersion !== undefined;
  const mode = normalizeMode(nested.mode || parsed.mode || options.mode);
  const date =
    parseDateValue(
      nested.date ||
        nested.selectedDate ||
        nested.selectionDate ||
        parsed.date ||
        parsed.selectedDate
    ) ||
    parseDateValue(
      nested.timestamp || parsed.timestamp || parsed.value || parsed.selectedAt
    );
  const confirmedDate =
    parseDateValue(
      nested.confirmedDate ||
        nested.confirmed ||
        nested.result ||
        parsed.confirmedDate ||
        parsed.confirmed ||
        parsed.result
    ) || null;
  const explicitStep =
    nested.step || nested.phase || parsed.step || parsed.phase;
  let step = explicitStep;
  const version =
    nested.version ??
    nested.sequenceVersion ??
    parsed.version ??
    parsed.sequenceVersion ??
    0;

  if (!step) {
    if (confirmedDate && (hasSchema || parsed.settledEventId)) {
      step = SELECTION_STEP.SETTLED;
    } else if (mode === "date") {
      step = SELECTION_STEP.DATE;
    } else {
      step = SELECTION_STEP.TIME;
    }
  }

  if (!date && !confirmedDate) {
    return null;
  }

  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    version: typeof version === "number" ? version : 0,
    step,
    phase: step,
    mode,
    date: (date || confirmedDate).toISOString(),
    selectedDate: (date || confirmedDate).toISOString(),
    confirmedDate: confirmedDate ? confirmedDate.toISOString() : null,
    settledEventId: nested.settledEventId || parsed.settledEventId || null,
    sequenceId: nested.sequenceId || parsed.sequenceId || null,
    requestId: nested.requestId || parsed.requestId || null,
    updatedAt: nested.updatedAt || parsed.updatedAt || Date.now(),
    migrated: !hasSchema && (!!date || !!confirmedDate),
    rawSchemaVersion:
      parsed.schemaVersion || parsed.schema || nested.schemaVersion,
  };
}

export function parseSelectionJournal(value, options = {}) {
  return normalizeJournalRecord(value, options);
}

export function serializeSelectionJournal(selectionKey, state, options = {}) {
  const now =
    typeof options.now === "function"
      ? options.now()
      : options.now || Date.now();
  const date = cloneDate(state && state.date);
  const confirmedDate = cloneDate(state && state.confirmedDate);

  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    key: selectionKey === undefined ? null : toStorageKeyPart(selectionKey),
    version: state && typeof state.version === "number" ? state.version : 0,
    step: state ? state.step : SELECTION_STEP.IDLE,
    phase: state ? state.step : SELECTION_STEP.IDLE,
    mode: state ? normalizeMode(state.mode) : "date",
    date: date ? date.toISOString() : null,
    selectedDate: date ? date.toISOString() : null,
    confirmedDate: confirmedDate ? confirmedDate.toISOString() : null,
    settledEventId: (state && state.settledEventId) || null,
    sequenceId: (state && state.sequenceId) || null,
    requestId: (state && state.requestId) || null,
    updatedAt: now,
  };
}

function normalizeStorage(storage) {
  if (
    storage &&
    typeof storage.getItem === "function" &&
    typeof storage.setItem === "function"
  ) {
    return storage;
  }

  return createMemorySelectionStorage();
}

export class ShiftSelectionCoordinator {
  constructor(options = {}) {
    this.storage = normalizeStorage(options.storage);
    this.storageKeyPrefix =
      options.storageKeyPrefix || options.prefix || DEFAULT_STORAGE_KEY_PREFIX;
    this.legacySelectionKey = options.legacySelectionKey;
    this.now = typeof options.now === "function" ? options.now : Date.now;
    this.onError =
      typeof options.onError === "function" ? options.onError : null;
    this.entries = new Map();
  }

  getOrCreateEntry(selectionKey) {
    let entry = this.entries.get(selectionKey);

    if (!entry) {
      entry = {
        key: selectionKey,
        owner: null,
        waiters: new Set(),
        openOptions: new Map(),
        subscribers: new Set(),
        sequence: null,
        journal: null,
        journalSourceKey: null,
        hydrated: false,
        hydration: null,
        writeQueue: Promise.resolve(),
        lastTransition: null,
      };
      this.entries.set(selectionKey, entry);
    }

    return entry;
  }

  getJournalKey(selectionKey) {
    return buildJournalStorageKey(selectionKey, this.storageKeyPrefix);
  }

  getLegacyKeys(selectionKey) {
    return buildLegacyStorageKeys(
      selectionKey,
      this.storageKeyPrefix,
      this.legacySelectionKey
    );
  }

  reportError(error, operation) {
    if (this.onError) {
      this.onError(error, operation);
      return;
    }

    console.warn(`[DateTimePickerModal] ${operation} failed`, error);
  }

  async readItem(storageKey) {
    try {
      const value = await Promise.resolve(this.storage.getItem(storageKey));
      return value === undefined ? null : value;
    } catch (error) {
      this.reportError(error, "read selection journal");
      return null;
    }
  }

  async readJournal(selectionKey, options = {}) {
    const journalKey = this.getJournalKey(selectionKey);
    const rawJournal = await this.readItem(journalKey);
    const journal = parseSelectionJournal(rawJournal, options);

    if (journal) {
      return {
        journal,
        sourceKey: journalKey,
        migrated: false,
      };
    }

    for (const legacyKey of this.getLegacyKeys(selectionKey)) {
      if (legacyKey === journalKey) {
        continue;
      }

      const rawLegacyJournal = await this.readItem(legacyKey);
      const legacyJournal = parseSelectionJournal(rawLegacyJournal, options);

      if (legacyJournal) {
        return {
          journal: legacyJournal,
          sourceKey: legacyKey,
          migrated: true,
        };
      }
    }

    return {
      journal: null,
      sourceKey: null,
      migrated: false,
    };
  }

  ensureHydrated(selectionKey, options = {}) {
    const entry = this.getOrCreateEntry(selectionKey);

    if (entry.hydrated) {
      return Promise.resolve(entry);
    }

    if (!entry.hydration) {
      entry.hydration = this.readJournal(selectionKey, options).then(
        ({ journal, sourceKey, migrated }) => {
          entry.journal = journal;
          entry.journalSourceKey = sourceKey;
          entry.migratedFrom = migrated ? sourceKey : null;
          entry.hydrated = true;
          entry.hydration = null;
          return entry;
        }
      );
    }

    return entry.hydration;
  }

  persist(entry) {
    if (!entry.sequence) {
      return Promise.resolve();
    }

    const journalKey = this.getJournalKey(entry.key);
    const journal = serializeSelectionJournal(entry.key, entry.sequence, {
      now: this.now,
    });
    const serialized = JSON.stringify(journal);
    const legacyKeys = [entry.migratedFrom, entry.journalSourceKey].filter(
      (key) => key && key !== journalKey
    );

    entry.writeQueue = entry.writeQueue
      .then(async () => {
        entry.journal = journal;
        await Promise.resolve(this.storage.setItem(journalKey, serialized));

        if (typeof this.storage.removeItem === "function") {
          for (const legacyKey of legacyKeys) {
            await Promise.resolve(this.storage.removeItem(legacyKey));
          }
        }

        entry.migratedFrom = null;
      })
      .catch((error) => {
        this.reportError(error, "write selection journal");
      });

    return entry.writeQueue;
  }

  notify(entry, transition) {
    entry.lastTransition = transition;
    const snapshot = this.getSnapshot(entry.key);

    for (const subscriber of entry.subscribers) {
      try {
        subscriber(snapshot, transition, this);
      } catch (error) {
        this.reportError(error, "notify selection subscriber");
      }
    }
  }

  subscribe(selectionKey, subscriber) {
    const entry = this.getOrCreateEntry(selectionKey);
    entry.subscribers.add(subscriber);

    if (entry.sequence) {
      subscriber(
        this.getSnapshot(selectionKey),
        {
          type: "subscribe",
          version: entry.sequence.version,
          step: entry.sequence.step,
          mode: entry.sequence.mode,
        },
        this
      );
    }

    return () => {
      entry.subscribers.delete(subscriber);
    };
  }

  claim(selectionKey, ownerToken, options = {}) {
    const entry = this.getOrCreateEntry(selectionKey);
    entry.openOptions.set(ownerToken, options);

    if (entry.owner === ownerToken) {
      return true;
    }

    if (!entry.owner) {
      entry.owner = ownerToken;
      return true;
    }

    entry.waiters.add(ownerToken);
    return false;
  }

  initializeOwnerSequence(entry, options = {}, restoreAllowed = true) {
    if (entry.sequence && isTransientStep(entry.sequence.step)) {
      if (options.mode !== undefined) {
        const modeState = setSelectionMode(
          entry.sequence,
          normalizeMode(options.mode)
        );
        if (modeState !== entry.sequence) {
          entry.sequence = modeState;
        }
      }
      return {
        restored: false,
        changed: false,
      };
    }

    const hasTerminalSequence =
      entry.sequence &&
      (entry.sequence.step === SELECTION_STEP.SETTLED ||
        entry.sequence.step === SELECTION_STEP.CANCELLED);

    if (hasTerminalSequence) {
      if (!restoreAllowed) {
        return {
          restored: false,
          changed: false,
        };
      }
    }

    if (
      restoreAllowed &&
      entry.journal &&
      !hasTerminalSequence &&
      isTransientStep(entry.journal.step)
    ) {
      const restored = restoreSelectionSequence(entry.journal, {
        mode: options.mode,
        date: options.date,
      });
      const modeState =
        options.mode !== undefined
          ? setSelectionMode(restored, options.mode)
          : restored;
      entry.sequence = modeState === restored ? restored : modeState;

      return {
        restored: true,
        changed: true,
      };
    }

    entry.sequence = beginSelectionSequence(entry.sequence, {
      mode: options.mode,
      date: options.date,
      requestId: options.requestId,
      eventId: options.eventId,
    });

    return {
      restored: false,
      changed: true,
    };
  }

  open(selectionKey, ownerToken, options = {}) {
    const entry = this.getOrCreateEntry(selectionKey);
    this.claim(selectionKey, ownerToken, options);

    return this.ensureHydrated(selectionKey, options).then(() => {
      if (entry.owner !== ownerToken) {
        return {
          owner: false,
          snapshot: this.getSnapshot(selectionKey),
        };
      }

      const initialization = this.initializeOwnerSequence(entry, options, true);

      if (initialization.changed) {
        this.persist(entry);
      }

      this.notify(entry, {
        type: initialization.restored ? "restore" : "open",
        ownerToken,
        restored: initialization.restored,
        version: entry.sequence && entry.sequence.version,
        step: entry.sequence && entry.sequence.step,
        mode: entry.sequence && entry.sequence.mode,
        date: entry.sequence && cloneDate(entry.sequence.date),
      });

      return {
        owner: true,
        restored: initialization.restored,
        snapshot: this.getSnapshot(selectionKey),
      };
    });
  }

  releaseOwner(selectionKey, ownerToken) {
    const entry = this.getOrCreateEntry(selectionKey);
    entry.openOptions.delete(ownerToken);

    if (entry.owner !== ownerToken) {
      entry.waiters.delete(ownerToken);
      return false;
    }

    let nextOwner = null;
    for (const waiter of entry.waiters) {
      nextOwner = waiter;
      break;
    }

    if (nextOwner !== null) {
      entry.waiters.delete(nextOwner);
    }

    entry.owner = nextOwner;

    if (
      nextOwner !== null &&
      entry.hydrated &&
      entry.openOptions.has(nextOwner)
    ) {
      this.initializeOwnerSequence(
        entry,
        entry.openOptions.get(nextOwner) || {},
        false
      );
    }

    if (nextOwner !== null) {
      this.notify(entry, {
        type: "owner-change",
        ownerToken: nextOwner,
        previousOwner: ownerToken,
        version: entry.sequence && entry.sequence.version,
        step: entry.sequence && entry.sequence.step,
        mode: entry.sequence && entry.sequence.mode,
      });
    }

    return true;
  }

  getSnapshot(selectionKey) {
    const entry = this.getOrCreateEntry(selectionKey);
    const state = entry.sequence;
    const journal = entry.journal;
    const lastConfirmed = state
      ? cloneDate(state.confirmedDate)
      : (journal && parseDateValue(journal.confirmedDate)) || null;

    return {
      key: selectionKey,
      ownerToken: entry.owner,
      owner: !!entry.owner,
      version: state ? state.version : (journal && journal.version) || 0,
      step: state ? state.step : journal ? journal.step : SELECTION_STEP.IDLE,
      mode: state ? state.mode : journal ? journal.mode : "date",
      date:
        (state && cloneDate(state.date)) ||
        (journal && parseDateValue(journal.date)) ||
        null,
      selectedDate:
        (state && cloneDate(state.selectedDate)) ||
        (journal && parseDateValue(journal.selectedDate)) ||
        null,
      confirmedDate: lastConfirmed,
      result: lastConfirmed,
      settledEventId:
        (state && state.settledEventId) ||
        (journal && journal.settledEventId) ||
        null,
      lastEventId: state ? state.lastEventId : null,
      isOpen: state ? isTransientStep(state.step) : false,
      isSettled: state
        ? state.step === SELECTION_STEP.SETTLED
        : !!(journal && journal.step === SELECTION_STEP.SETTLED),
      isCancelled: state
        ? state.step === SELECTION_STEP.CANCELLED
        : !!(journal && journal.step === SELECTION_STEP.CANCELLED),
      restored: !!entry.journal && !state,
      journal: journal || null,
    };
  }

  isOwner(selectionKey, ownerToken) {
    return this.getOrCreateEntry(selectionKey).owner === ownerToken;
  }

  getSelection(selectionKey) {
    return this.getSnapshot(selectionKey);
  }

  updateState(entry, nextState, eventId) {
    if (!nextState || nextState === entry.sequence) {
      return {
        status: "ignored",
        changed: false,
        snapshot: this.getSnapshot(entry.key),
      };
    }

    entry.sequence = nextState;
    this.persist(entry);

    const outcome = nextState.lastOutcome || {};
    const transition = {
      ...outcome,
      eventId: outcome.eventId !== undefined ? outcome.eventId : eventId,
      date:
        outcome.date ||
        cloneDate(nextState.confirmedDate) ||
        cloneDate(nextState.date),
    };

    this.notify(entry, transition);

    return {
      status: outcome.type || "change",
      changed: true,
      outcome,
      transition,
      date: transition.date,
      version: nextState.version,
      eventId: transition.eventId,
      snapshot: this.getSnapshot(entry.key),
    };
  }

  apply(selectionKey, ownerToken, event = {}) {
    const entry = this.getOrCreateEntry(selectionKey);

    if (
      entry.owner !== ownerToken ||
      !entry.sequence ||
      !isTransientStep(entry.sequence.step)
    ) {
      return {
        status: "ignored",
        changed: false,
        snapshot: this.getSnapshot(selectionKey),
      };
    }

    return this.updateState(
      entry,
      applySelectionEvent(entry.sequence, event),
      event.eventId
    );
  }

  updateCandidate(selectionKey, ownerToken, event = {}) {
    const entry = this.getOrCreateEntry(selectionKey);

    if (
      entry.owner !== ownerToken ||
      !entry.sequence ||
      !isTransientStep(entry.sequence.step)
    ) {
      return {
        status: "ignored",
        changed: false,
        snapshot: this.getSnapshot(selectionKey),
      };
    }

    return this.updateState(
      entry,
      updateSelectionDate(entry.sequence, event),
      event.eventId
    );
  }

  confirm(selectionKey, ownerToken, event = {}) {
    const entry = this.getOrCreateEntry(selectionKey);

    if (
      entry.owner !== ownerToken ||
      !entry.sequence ||
      !isTransientStep(entry.sequence.step)
    ) {
      return {
        status: "ignored",
        changed: false,
        snapshot: this.getSnapshot(selectionKey),
      };
    }

    return this.updateState(
      entry,
      confirmSelectionSequence(entry.sequence, event),
      event.eventId
    );
  }

  cancel(selectionKey, ownerToken, event = {}) {
    const entry = this.getOrCreateEntry(selectionKey);

    if (
      entry.owner !== ownerToken ||
      !entry.sequence ||
      !isTransientStep(entry.sequence.step)
    ) {
      return {
        status: "ignored",
        changed: false,
        snapshot: this.getSnapshot(selectionKey),
      };
    }

    return this.updateState(
      entry,
      cancelSelectionSequence(entry.sequence, event),
      event.eventId
    );
  }

  setMode(selectionKey, ownerToken, mode) {
    const entry = this.getOrCreateEntry(selectionKey);

    if (entry.owner !== ownerToken || !entry.sequence) {
      return {
        status: "ignored",
        changed: false,
        snapshot: this.getSnapshot(selectionKey),
      };
    }

    return this.updateState(entry, setSelectionMode(entry.sequence, mode));
  }

  clear(selectionKey) {
    const entry = this.getOrCreateEntry(selectionKey);
    entry.sequence = null;
    entry.journal = null;
    entry.owner = null;
    entry.waiters.clear();
    entry.openOptions.clear();

    const journalKey = this.getJournalKey(selectionKey);
    const legacyKeys = this.getLegacyKeys(selectionKey);

    return Promise.all(
      [journalKey, ...legacyKeys].map(async (key) => {
        if (typeof this.storage.removeItem !== "function") {
          return;
        }

        try {
          await Promise.resolve(this.storage.removeItem(key));
        } catch (error) {
          this.reportError(error, "clear selection journal");
        }
      })
    );
  }
}

export function createShiftSelectionCoordinator(options = {}) {
  return new ShiftSelectionCoordinator(options);
}

let coordinatorRegistry = new WeakMap();
let defaultCoordinator = null;

export function getShiftSelectionCoordinator(options = {}) {
  const storage = options.storage;
  const prefix =
    options.storageKeyPrefix || options.prefix || DEFAULT_STORAGE_KEY_PREFIX;

  if (!storage) {
    if (!defaultCoordinator) {
      defaultCoordinator = createShiftSelectionCoordinator(options);
    }
    return defaultCoordinator;
  }

  let storageCoordinators = coordinatorRegistry.get(storage);

  if (!storageCoordinators) {
    storageCoordinators = new Map();
    coordinatorRegistry.set(storage, storageCoordinators);
  }

  if (!storageCoordinators.has(prefix)) {
    storageCoordinators.set(prefix, createShiftSelectionCoordinator(options));
  }

  return storageCoordinators.get(prefix);
}

export function resetShiftSelectionCoordinators() {
  defaultCoordinator = null;
  coordinatorRegistry = new WeakMap();
}
