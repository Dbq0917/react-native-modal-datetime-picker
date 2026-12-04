const VALID_MODES = ["date", "time", "datetime"];
const TRANSIENT_STEPS = ["date", "time"];
const MAX_PROCESSED_EVENT_IDS = 50;

export const SELECTION_STEP = Object.freeze({
  IDLE: "idle",
  DATE: "date",
  TIME: "time",
  SETTLED: "settled",
  CANCELLED: "cancelled",
});

export const SELECTION_OUTCOME = Object.freeze({
  BEGIN: "begin",
  CHANGE: "change",
  STEP: "step",
  SETTLE: "settle",
  CANCEL: "cancel",
  MODE: "mode",
  RESTORE: "restore",
});

export function normalizeMode(mode) {
  return VALID_MODES.includes(mode) ? mode : "date";
}

export function isValidDate(value) {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

export function cloneDate(value) {
  return isValidDate(value) ? new Date(value.getTime()) : null;
}

export function coerceDate(value) {
  if (isValidDate(value)) {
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

export function isTransientStep(step) {
  return TRANSIENT_STEPS.includes(step);
}

export function getSelectionEventId(event, fallback) {
  const nativeEvent = (event && event.nativeEvent) || {};
  const id =
    (event && (event.eventId ?? event.id)) ??
    nativeEvent.eventId ??
    nativeEvent.id ??
    nativeEvent.timestamp;

  if (id !== undefined && id !== null && id !== "") {
    return String(id);
  }

  const date =
    cloneDate(event && event.date) ||
    cloneDate(nativeEvent && nativeEvent.date) ||
    cloneDate(event && event.selectedDate);
  const type = (event && (event.type || event.eventType)) || "change";
  const datePart = date ? date.getTime() : "no-date";

  return `${type}:${datePart}:${fallback || ""}`;
}

function initialStepForMode(mode) {
  return mode === "time" ? SELECTION_STEP.TIME : SELECTION_STEP.DATE;
}

function normalizeStep(step, mode) {
  if (
    step === SELECTION_STEP.DATE ||
    step === SELECTION_STEP.TIME ||
    step === SELECTION_STEP.SETTLED ||
    step === SELECTION_STEP.CANCELLED ||
    step === SELECTION_STEP.IDLE
  ) {
    return step;
  }

  return initialStepForMode(mode);
}

function markEventProcessed(state, eventId) {
  if (!eventId) {
    return state.processedEventIds;
  }

  return [...state.processedEventIds, eventId].slice(-MAX_PROCESSED_EVENT_IDS);
}

function hasProcessedEvent(state, eventId) {
  return !!eventId && state.processedEventIds.includes(eventId);
}

function createOutcome(type, state, extra = {}) {
  return {
    type,
    version: state.version,
    eventId: state.lastEventId,
    date: state.confirmedDate || state.date,
    step: state.step,
    mode: state.mode,
    ...extra,
  };
}

function combineDateAndTime(datePart, timePart) {
  const date = cloneDate(datePart) || cloneDate(timePart);
  const time = cloneDate(timePart);

  if (!date || !time) {
    return cloneDate(timePart) || cloneDate(datePart);
  }

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    time.getHours(),
    time.getMinutes(),
    time.getSeconds(),
    time.getMilliseconds()
  );
}

export function createSelectionSequence(options = {}) {
  const mode = normalizeMode(options.mode);
  const date = cloneDate(options.date);
  const version =
    typeof options.version === "number" && options.version >= 0
      ? options.version
      : 0;
  const step = normalizeStep(options.step, mode);
  const confirmedDate = cloneDate(options.confirmedDate);

  return {
    mode,
    step,
    version,
    sequenceId: options.sequenceId ?? null,
    requestId: options.requestId ?? null,
    date,
    selectedDate: cloneDate(date),
    confirmedDate,
    settledEventId: options.settledEventId ?? null,
    lastEventId: options.lastEventId ?? null,
    processedEventIds: [],
    lastOutcome: options.lastOutcome ?? null,
    isSettled: step === SELECTION_STEP.SETTLED,
    isCancelled: step === SELECTION_STEP.CANCELLED,
    isOpen: isTransientStep(step),
  };
}

export function createSelectionState(options = {}) {
  return createSelectionSequence(options);
}

export function beginSelectionSequence(state, options = {}) {
  const previousVersion =
    state && typeof state.version === "number" ? state.version : 0;
  const version =
    typeof options.version === "number" ? options.version : previousVersion + 1;
  const mode = normalizeMode(
    options.mode !== undefined ? options.mode : state && state.mode
  );
  const date =
    cloneDate(options.date) ||
    cloneDate(state && state.date) ||
    cloneDate(state && state.selectedDate);
  const result = createSelectionSequence({
    mode,
    date,
    version,
    step: initialStepForMode(mode),
    sequenceId:
      options.sequenceId !== undefined
        ? options.sequenceId
        : state && state.sequenceId,
    requestId:
      options.requestId !== undefined
        ? options.requestId
        : state && state.requestId,
  });

  return {
    ...result,
    selectedDate: cloneDate(result.date),
    lastOutcome: createOutcome(SELECTION_OUTCOME.BEGIN, result, {
      date: cloneDate(result.date),
      eventId: options.eventId ?? null,
    }),
  };
}

export function restoreSelectionSequence(journal = {}, options = {}) {
  const mode = normalizeMode(
    options.mode !== undefined ? options.mode : journal.mode
  );
  const date =
    coerceDate(journal.date) ||
    coerceDate(journal.selectedDate) ||
    coerceDate(options.date);
  const confirmedDate =
    coerceDate(journal.confirmedDate) || coerceDate(journal.result);
  const version =
    typeof journal.version === "number" && journal.version >= 0
      ? journal.version
      : 0;
  let step = normalizeStep(journal.step || journal.phase || options.step, mode);

  if (step === SELECTION_STEP.SETTLED && !confirmedDate) {
    step = initialStepForMode(mode);
  }

  const result = createSelectionSequence({
    mode,
    date,
    version,
    step,
    sequenceId: journal.sequenceId,
    requestId: options.requestId ?? journal.requestId,
    confirmedDate,
    settledEventId:
      journal.settledEventId ||
      (step === SELECTION_STEP.SETTLED ? "restored" : null),
    lastEventId: journal.lastEventId,
  });

  return {
    ...result,
    selectedDate: cloneDate(date),
    lastOutcome: createOutcome(SELECTION_OUTCOME.RESTORE, result, {
      date: cloneDate(date),
    }),
  };
}

function settleSelection(state, date, eventId) {
  const confirmedDate = cloneDate(date) || cloneDate(state.date);

  if (!confirmedDate) {
    return state;
  }

  const result = {
    ...state,
    step: SELECTION_STEP.SETTLED,
    date: cloneDate(confirmedDate),
    selectedDate: cloneDate(confirmedDate),
    confirmedDate: cloneDate(confirmedDate),
    settledEventId: eventId || null,
    lastEventId: eventId || null,
    version: state.version + 1,
    isSettled: true,
    isCancelled: false,
    isOpen: false,
    processedEventIds: markEventProcessed(state, eventId),
  };

  return {
    ...result,
    lastOutcome: createOutcome(SELECTION_OUTCOME.SETTLE, result),
  };
}

function cancelSelection(state, eventId) {
  const result = {
    ...state,
    step: SELECTION_STEP.CANCELLED,
    confirmedDate: null,
    settledEventId: null,
    lastEventId: eventId || null,
    version: state.version + 1,
    isSettled: false,
    isCancelled: true,
    isOpen: false,
    processedEventIds: markEventProcessed(state, eventId),
  };

  return {
    ...result,
    lastOutcome: createOutcome(SELECTION_OUTCOME.CANCEL, result),
  };
}

function getIncomingEvent(event = {}) {
  const eventId =
    event.eventId !== undefined
      ? String(event.eventId)
      : getSelectionEventId(event);
  const type = event.type || event.eventType || "change";
  const date =
    cloneDate(event.date) ||
    cloneDate(event.selectedDate) ||
    cloneDate(event.nativeEvent && event.nativeEvent.date);

  return {
    eventId,
    type,
    date,
    complete: !!event.complete,
  };
}

export function applySelectionEvent(state, event = {}) {
  if (!state) {
    return state;
  }

  if (hasProcessedEvent(state, getIncomingEvent(event).eventId)) {
    return state;
  }

  if (
    state.step === SELECTION_STEP.SETTLED ||
    state.step === SELECTION_STEP.CANCELLED
  ) {
    return state;
  }

  const incoming = getIncomingEvent(event);
  const isDismiss =
    incoming.type === "dismissed" ||
    incoming.type === "dismiss" ||
    incoming.type === "cancel";

  if (isDismiss) {
    return cancelSelection(state, incoming.eventId);
  }

  if (!incoming.date) {
    return state;
  }

  if (incoming.complete) {
    return settleSelection(state, incoming.date, incoming.eventId);
  }

  if (state.step === SELECTION_STEP.DATE) {
    const candidate = cloneDate(incoming.date);

    if (state.mode === "datetime") {
      const result = {
        ...state,
        step: SELECTION_STEP.TIME,
        date: candidate,
        selectedDate: cloneDate(candidate),
        lastEventId: incoming.eventId,
        version: state.version + 1,
        isOpen: true,
        processedEventIds: markEventProcessed(state, incoming.eventId),
      };

      return {
        ...result,
        lastOutcome: createOutcome(SELECTION_OUTCOME.STEP, result),
      };
    }

    return settleSelection(state, candidate, incoming.eventId);
  }

  if (state.step === SELECTION_STEP.TIME) {
    const candidate =
      state.mode === "datetime"
        ? combineDateAndTime(state.date, incoming.date)
        : cloneDate(incoming.date);

    return settleSelection(state, candidate, incoming.eventId);
  }

  return state;
}

export function updateSelectionDate(state, event = {}) {
  if (!state) {
    return state;
  }

  if (
    state.step === SELECTION_STEP.SETTLED ||
    state.step === SELECTION_STEP.CANCELLED
  ) {
    return state;
  }

  const incoming = getIncomingEvent(event);

  if (hasProcessedEvent(state, incoming.eventId) || !incoming.date) {
    return state;
  }

  const result = {
    ...state,
    date: cloneDate(incoming.date),
    selectedDate: cloneDate(incoming.date),
    lastEventId: incoming.eventId,
    version: state.version + 1,
    processedEventIds: markEventProcessed(state, incoming.eventId),
  };

  return {
    ...result,
    lastOutcome: createOutcome(SELECTION_OUTCOME.CHANGE, result),
  };
}

export function confirmSelectionSequence(state, event = {}) {
  if (!state) {
    return state;
  }

  if (
    state.step === SELECTION_STEP.SETTLED ||
    state.step === SELECTION_STEP.CANCELLED
  ) {
    return state;
  }

  const incoming = getIncomingEvent(event);

  if (hasProcessedEvent(state, incoming.eventId)) {
    return state;
  }

  return settleSelection(
    state,
    incoming.date || state.date || state.selectedDate,
    incoming.eventId
  );
}

export function cancelSelectionSequence(state, event = {}) {
  if (!state) {
    return state;
  }

  if (
    state.step === SELECTION_STEP.SETTLED ||
    state.step === SELECTION_STEP.CANCELLED
  ) {
    return state;
  }

  const incoming = getIncomingEvent({
    ...event,
    type: event.type || "cancel",
  });

  if (hasProcessedEvent(state, incoming.eventId)) {
    return state;
  }

  return cancelSelection(state, incoming.eventId);
}

export function setSelectionMode(state, mode) {
  if (!state) {
    return state;
  }

  const nextMode = normalizeMode(mode);

  if (state.mode === nextMode) {
    return state;
  }

  let step = state.step;

  if (isTransientStep(step) || step === SELECTION_STEP.IDLE) {
    if (nextMode === "time") {
      step = SELECTION_STEP.TIME;
    } else if (nextMode === "date") {
      step = SELECTION_STEP.DATE;
    } else {
      step =
        step === SELECTION_STEP.TIME
          ? SELECTION_STEP.TIME
          : SELECTION_STEP.DATE;
    }
  }

  const result = {
    ...state,
    mode: nextMode,
    step,
    version: state.version + 1,
    isOpen: isTransientStep(step),
    lastEventId: null,
  };

  return {
    ...result,
    lastOutcome: createOutcome(SELECTION_OUTCOME.MODE, result, {
      date: cloneDate(state.date),
      previousMode: state.mode,
      mode: nextMode,
    }),
  };
}

export const startSelectionSequence = beginSelectionSequence;
export const changeSelectionMode = setSelectionMode;

export function selectionSequenceReducer(state, action = {}) {
  switch (action.type) {
    case "begin":
    case "start":
      return beginSelectionSequence(state, action);
    case "restore":
      return restoreSelectionSequence(action.journal || action, action);
    case "change":
    case "set":
      return applySelectionEvent(state, action);
    case "update":
      return updateSelectionDate(state, action);
    case "dismiss":
    case "cancel":
      return cancelSelectionSequence(state, action);
    case "confirm":
    case "settle":
      return confirmSelectionSequence(state, action);
    case "mode":
    case "setMode":
      return setSelectionMode(state, action.mode);
    default:
      return state;
  }
}

export const reduceSelectionSequence = selectionSequenceReducer;

export class SelectionSequenceController {
  constructor(options = {}) {
    this.state = createSelectionSequence(options);
  }

  get snapshot() {
    return this.state;
  }

  begin(options = {}) {
    this.state = beginSelectionSequence(this.state, options);
    return this.state;
  }

  restore(journal = {}, options = {}) {
    this.state = restoreSelectionSequence(journal, options);
    return this.state;
  }

  apply(event) {
    this.state = applySelectionEvent(this.state, event);
    return this.state;
  }

  update(event) {
    this.state = updateSelectionDate(this.state, event);
    return this.state;
  }

  confirm(event) {
    this.state = confirmSelectionSequence(this.state, event);
    return this.state;
  }

  cancel(event) {
    this.state = cancelSelectionSequence(this.state, event);
    return this.state;
  }

  setMode(mode) {
    this.state = setSelectionMode(this.state, mode);
    return this.state;
  }
}

export function createSelectionSequenceController(options = {}) {
  return new SelectionSequenceController(options);
}
