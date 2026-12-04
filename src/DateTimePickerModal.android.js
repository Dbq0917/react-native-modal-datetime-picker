import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  SELECTION_OUTCOME,
  getSelectionEventId,
  normalizeMode,
} from "./selectionSequence";
import {
  getShiftSelectionCoordinator,
  resolveSelectionKey,
} from "./shiftSelectionJournal";

let ownerTokenSeed = 0;

function createOwnerToken() {
  ownerTokenSeed += 1;
  return `datetime-picker-owner-${ownerTokenSeed}`;
}

function getDateValue(date) {
  return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
}

function resolveEventId(event, step) {
  return getSelectionEventId(event, step);
}

function DateTimePickerModal(props) {
  const {
    date: dateProp,
    mode: modeProp,
    isVisible = false,
    onCancel,
    onConfirm,
    onHide,
    onChange,
    selectionKey,
    shiftKey,
    shiftId,
    pickerKey,
    pickerId,
    selectionId,
    selectionStorage,
    storage: storageProp,
    storageKeyPrefix,
    selectionStorageKeyPrefix,
    legacySelectionKey,
    legacyStorageKey,
    ...otherProps
  } = props;
  const mode = normalizeMode(modeProp);
  const journalStorageKeyPrefix = storageKeyPrefix || selectionStorageKeyPrefix;
  const journalLegacyKey = legacySelectionKey || legacyStorageKey;
  const initialDateRef = useRef(dateProp || new Date());
  const ownerTokenRef = useRef(null);

  if (ownerTokenRef.current === null) {
    ownerTokenRef.current = createOwnerToken();
  }

  const resolvedSelectionKey = useMemo(
    () =>
      resolveSelectionKey(
        {
          selectionKey,
          shiftKey,
          shiftId,
          pickerKey,
          pickerId,
          selectionId,
          testID: props.testID,
          id: props.id,
        },
        initialDateRef.current
      ),
    [
      selectionKey,
      shiftKey,
      shiftId,
      pickerKey,
      pickerId,
      selectionId,
      props.testID,
      props.id,
    ]
  );
  const coordinator = useMemo(
    () =>
      getShiftSelectionCoordinator({
        storage: selectionStorage || storageProp,
        storageKeyPrefix: journalStorageKeyPrefix,
        legacySelectionKey: journalLegacyKey,
      }),
    [selectionStorage, storageProp, journalStorageKeyPrefix, journalLegacyKey]
  );

  const [selection, setSelection] = useState(null);
  const selectionRef = useRef(null);
  const ownerRef = useRef(false);
  const visibleRef = useRef(isVisible);
  const modeRef = useRef(mode);
  const deliveredResultVersionRef = useRef(null);

  visibleRef.current = isVisible;
  modeRef.current = mode;

  const adoptSelection = useCallback((snapshot, isOwner) => {
    ownerRef.current = isOwner;
    selectionRef.current = snapshot;
    setSelection(snapshot);
  }, []);

  useEffect(() => {
    const ownerToken = ownerTokenRef.current;

    if (!isVisible) {
      adoptSelection(null, false);
      coordinator.releaseOwner(resolvedSelectionKey, ownerToken);
      return undefined;
    }

    let cancelled = false;

    coordinator
      .open(resolvedSelectionKey, ownerToken, {
        mode: modeRef.current,
        date: initialDateRef.current,
      })
      .then(({ owner, snapshot }) => {
        if (cancelled) {
          return;
        }

        const isOwner = coordinator.isOwner(resolvedSelectionKey, ownerToken);
        let nextSnapshot = snapshot;

        if (isOwner) {
          const modeResult = coordinator.setMode(
            resolvedSelectionKey,
            ownerToken,
            modeRef.current
          );

          if (modeResult.changed) {
            nextSnapshot = modeResult.snapshot;
          }
        }

        adoptSelection(nextSnapshot, isOwner || owner);
      })
      .catch(() => {
        if (!cancelled) {
          adoptSelection(null, false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [adoptSelection, coordinator, isVisible, resolvedSelectionKey]);

  useEffect(() => {
    const ownerToken = ownerTokenRef.current;

    return () => {
      coordinator.releaseOwner(resolvedSelectionKey, ownerToken);
    };
  }, [coordinator, resolvedSelectionKey]);

  useEffect(() => {
    const ownerToken = ownerTokenRef.current;

    return coordinator.subscribe(
      resolvedSelectionKey,
      (snapshot, transition) => {
        const isOwner = coordinator.isOwner(resolvedSelectionKey, ownerToken);
        const previousOwner = ownerRef.current;
        const confirmedDate =
          getDateValue(snapshot && snapshot.confirmedDate) ||
          getDateValue(transition && transition.date);
        const isSettlement =
          transition &&
          (transition.type === SELECTION_OUTCOME.SETTLE ||
            transition.type === "settle");
        const shouldFollowSettlement =
          !isOwner &&
          isSettlement &&
          confirmedDate &&
          deliveredResultVersionRef.current !== transition.version;
        const shouldFollowRestoredSettlement =
          !isOwner &&
          !isSettlement &&
          confirmedDate &&
          snapshot &&
          snapshot.isSettled &&
          deliveredResultVersionRef.current !== snapshot.version;
        const shouldFollow =
          shouldFollowSettlement || shouldFollowRestoredSettlement;
        const isVisibleNow = visibleRef.current;

        if (!isVisibleNow && !shouldFollow) {
          return;
        }

        adoptSelection(snapshot, isOwner);

        if (shouldFollow) {
          deliveredResultVersionRef.current =
            transition && transition.version !== undefined
              ? transition.version
              : snapshot.version;
          onChange && onChange(confirmedDate);
          if (isVisibleNow) {
            onHide && onHide(true, confirmedDate);
          }
          return;
        }

        if (isOwner && !previousOwner) {
          const modeResult = coordinator.setMode(
            resolvedSelectionKey,
            ownerToken,
            modeRef.current
          );

          if (modeResult.changed) {
            adoptSelection(modeResult.snapshot, true);
          }
        }

        if (previousOwner && !isOwner && isSettlement) {
          deliveredResultVersionRef.current = transition.version;
        }
      }
    );
  }, [adoptSelection, coordinator, onChange, onHide, resolvedSelectionKey]);

  useEffect(() => {
    if (!isVisible || !ownerRef.current || !selectionRef.current) {
      return;
    }

    const result = coordinator.setMode(
      resolvedSelectionKey,
      ownerTokenRef.current,
      mode
    );

    if (result.changed) {
      adoptSelection(result.snapshot, true);
    }
  }, [adoptSelection, coordinator, isVisible, mode, resolvedSelectionKey]);

  const handleNativeChange = useCallback(
    (event, selectedDate) => {
      const currentSelection = selectionRef.current;

      if (!ownerRef.current || !currentSelection) {
        return;
      }

      const result = coordinator.apply(
        resolvedSelectionKey,
        ownerTokenRef.current,
        {
          ...event,
          eventId: resolveEventId(event, currentSelection.step),
          date: selectedDate,
          type: event && event.type,
        }
      );

      if (!result.changed) {
        return;
      }

      adoptSelection(result.snapshot, true);

      if (
        onChange &&
        result.status !== SELECTION_OUTCOME.CANCEL &&
        getDateValue(selectedDate)
      ) {
        onChange(selectedDate);
      }

      if (result.status === SELECTION_OUTCOME.SETTLE) {
        const confirmedDate =
          getDateValue(result.date) ||
          getDateValue(result.snapshot.confirmedDate);

        onConfirm && onConfirm(confirmedDate);
        onHide && onHide(true, confirmedDate);
      } else if (result.status === SELECTION_OUTCOME.CANCEL) {
        onCancel && onCancel();
        onHide && onHide(false);
      }
    },
    [
      adoptSelection,
      coordinator,
      onChange,
      onCancel,
      onConfirm,
      onHide,
      resolvedSelectionKey,
    ]
  );

  const snapshot = selection;

  if (!isVisible || !ownerRef.current || !snapshot || !snapshot.isOpen) {
    return null;
  }

  const value =
    getDateValue(snapshot.date) ||
    getDateValue(initialDateRef.current) ||
    new Date();

  return (
    <DateTimePicker
      {...otherProps}
      mode={snapshot.step}
      value={value}
      onChange={handleNativeChange}
    />
  );
}

DateTimePickerModal.propTypes = {
  date: PropTypes.instanceOf(Date),
  isVisible: PropTypes.bool,
  mode: PropTypes.oneOf(["date", "time", "datetime"]),
  onChange: PropTypes.func,
  onCancel: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  onHide: PropTypes.func,
  selectionKey: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  shiftKey: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  shiftId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  pickerKey: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  pickerId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  selectionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  selectionStorage: PropTypes.shape({
    getItem: PropTypes.func,
    setItem: PropTypes.func,
    removeItem: PropTypes.func,
  }),
  storage: PropTypes.shape({
    getItem: PropTypes.func,
    setItem: PropTypes.func,
    removeItem: PropTypes.func,
  }),
  storageKeyPrefix: PropTypes.string,
  selectionStorageKeyPrefix: PropTypes.string,
  legacySelectionKey: PropTypes.oneOfType([PropTypes.string, PropTypes.func]),
  legacyStorageKey: PropTypes.oneOfType([PropTypes.string, PropTypes.func]),
  maximumDate: PropTypes.instanceOf(Date),
  minimumDate: PropTypes.instanceOf(Date),
};

export { DateTimePickerModal };
export default DateTimePickerModal;
