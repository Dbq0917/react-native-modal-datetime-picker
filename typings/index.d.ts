// Type definitions for react-native-modal-datetime-picker
// Project: https://github.com/mmazzarolo/react-native-modal-datetime-picker
// Definitions by:
// Kyle Roach <https://github.com/iRoachie>
// Michiel De Mey <https://github.com/MichielDeMey>
// TypeScript Version: 3.5

import * as React from "react";
import { ViewStyle } from "react-native";
import {
  IOSNativeProps,
  AndroidNativeProps,
} from "@react-native-community/datetimepicker";

export interface SelectionStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem?(key: string): void | Promise<void>;
}

export type SelectionMode = "date" | "time" | "datetime";

export type SelectionStep = "idle" | "date" | "time" | "settled" | "cancelled";

export interface SelectionSequenceState {
  mode: SelectionMode;
  step: SelectionStep;
  version: number;
  date: Date | null;
  selectedDate: Date | null;
  confirmedDate: Date | null;
  settledEventId: string | null;
  processedEventIds: string[];
  isOpen: boolean;
  isSettled: boolean;
  isCancelled: boolean;
  [key: string]: any;
}

export interface SelectionSnapshot {
  key: string | number;
  ownerToken: string | null;
  version: number;
  step: SelectionStep;
  mode: SelectionMode;
  date: Date | null;
  selectedDate: Date | null;
  confirmedDate: Date | null;
  result: Date | null;
  settledEventId: string | null;
  isOpen: boolean;
  isSettled: boolean;
  isCancelled: boolean;
  restored: boolean;
}

export interface SelectionTransition {
  type: string;
  version?: number;
  eventId?: string | null;
  date?: Date | null;
  step?: SelectionStep;
  mode?: SelectionMode;
  [key: string]: any;
}

export interface SelectionEvent {
  eventId?: string | number;
  id?: string | number;
  type?: string;
  date?: Date;
  selectedDate?: Date;
  complete?: boolean;
  nativeEvent?: any;
  [key: string]: any;
}

export interface SelectionCoordinatorOptions {
  storage?: SelectionStorage;
  storageKeyPrefix?: string;
  prefix?: string;
  legacySelectionKey?: string | ((key: string | number) => string | string[]);
  now?: () => number;
  onError?: (error: any, operation: string) => void;
}

export type CancelButtonStylePropTypes = {
  button: {
    borderRadius: number;
    height: number | string;
    marginBottom: number | string;
    justifyContent: string;
  };
  buttonLight: {
    backgroundColor: string;
  };
  buttonDark: {
    backgroundColor: string;
  };
  text: {
    padding: number | string;
    textAlign: string;
    color: string;
    fontSize: number;
    fontWeight: string;
    backgroundColor: string;
  };
};

export type ConfirmButtonStylePropTypes = {
  button: {
    borderTopWidth: number;
    backgroundColor: string;
    height: number | string;
    justifyContent: string;
  };
  buttonLight: {
    borderColor: string;
  };
  buttonDark: {
    borderColor: string;
  };
  text: {
    textAlign: string;
    color: string;
    fontSize: number;
    fontWeight: string;
    backgroundColor: string;
  };
};

export type CancelButtonPropTypes = {
  isDarkModeEnabled?: boolean;
  cancelButtonTestID?: string;
  onPress: () => void;
  label: string;
  buttonTextColorIOS?: string;
  style?: CancelButtonStylePropTypes;
};

export type ConfirmButtonPropTypes = {
  isDarkModeEnabled?: boolean;
  confirmButtonTestID?: string;
  onPress: () => void;
  label: string;
  buttonTextColorIOS?: string;
  style?: ConfirmButtonStylePropTypes;
};

export type CustomCancelButtonPropTypes = {
  isDarkModeEnabled?: boolean;
  onPress: () => void;
  label: string;
};

export type CustomConfirmButtonPropTypes = {
  isDarkModeEnabled?: boolean;
  onPress: () => void;
  label: string;
};

export type HeaderComponent = React.ComponentType<{
  label: string;
}>;

export type PickerComponent = React.ComponentType<IOSNativeProps>;

export interface DateTimePickerProps {
  /**
   * iOS buttons text color
   *
   * Default is '#007ff9'
   */
  buttonTextColorIOS?: string;

  /**
   * The prop to locate cancel button for e2e testing
   */
  cancelButtonTestID?: string;

  /**
   * The prop to locate confirm button for e2e testing
   */
  confirmButtonTestID?: string;

  /**
   * The text on the cancel button on iOS
   *
   * Default is 'Cancel'
   */
  cancelTextIOS?: string;

  /**
   * The text on the confirm button on iOS
   *
   * Default is 'Confirm'
   */
  confirmTextIOS?: string;

  /**
   * A custom component for the cancel button on iOS
   */
  customCancelButtonIOS?: React.FunctionComponent<CustomCancelButtonPropTypes>;

  /**
   * A custom component for the confirm button on iOS
   */
  customConfirmButtonIOS?: React.FunctionComponent<
    CustomConfirmButtonPropTypes
  >;

  /**
   * A custom component for the title container on iOS
   */
  customHeaderIOS?: HeaderComponent;

  /**
   * A custom component that will replace the default DatePicker on iOS
   */
  customPickerIOS?: PickerComponent;

  /**
   * Style of the backgrop (iOS)
   */
  backdropStyleIOS?: ViewStyle;

  /**
   * Style of the modal content (iOS)
   */
  modalStyleIOS?: ViewStyle;

  /**
   * The style of the picker container (iOS)
   */
  pickerContainerStyleIOS?: ViewStyle;

  /**
   * The style applied to the actual picker component - this can be
   * either a native iOS picker or a custom one if `customPickerIOS` was provided
   */
  pickerComponentStyleIOS?: ViewStyle;

  /**
   * Initial selected date/time
   *
   * Default is a date object from `new Date()`
   */
  date?: Date;

  /**
   * The date picker locale.
   */
  locale?: string;

  /**
   * Toggles the dark mode style of the picker
   * If not set, the picker tries to use the color-scheme from the Appearance module, if available.
   *
   * Default is undefined
   */
  isDarkModeEnabled?: boolean;

  /**
   * Sets the visibility of the picker
   *
   * Default is false
   */
  isVisible?: boolean;

  /**
   * Stable key used to share one selection owner and one journal between
   * multiple mounted pickers (for example a list page and a detail page).
   * Pickers using the same key share the same confirmed result.
   */
  selectionKey?: string | number;

  /**
   * Alias for selectionKey.
   */
  shiftKey?: string | number;

  /**
   * Alias for selectionKey.
   */
  shiftId?: string | number;

  /**
   * Alias for selectionKey.
   */
  pickerKey?: string | number;

  /**
   * Alias for selectionKey.
   */
  pickerId?: string | number;

  /**
   * Alias for selectionKey.
   */
  selectionId?: string | number;

  /**
   * AsyncStorage-compatible storage used for the per-shift selection journal.
   * Pass the same storage instance to every picker that shares a
   * selectionKey.
   */
  selectionStorage?: SelectionStorage;

  /**
   * Alias for selectionStorage.
   */
  storage?: SelectionStorage;

  /**
   * Prefix for the journal storage key.
   */
  storageKeyPrefix?: string;

  /**
   * Alias for storageKeyPrefix.
   */
  selectionStorageKeyPrefix?: string;

  /**
   * Storage key (or key factory) used by the previous date-only persistence.
   * The date is migrated into the current journal while the picker is
   * restored on the time step.
   */
  legacySelectionKey?: string | ((key: string | number) => string | string[]);

  /**
   * Alias for legacySelectionKey.
   */
  legacyStorageKey?: string | ((key: string | number) => string | string[]);

  /**
   * Sets mode to 24 hour time
   * If false, the picker shows an AM/PM chooser on Android
   *
   * Default is true
   */
  is24Hour?: boolean;

  /**
   *  The mode of the picker
   *
   * Available modes are:
   *  date - Shows Datepicker
   *  time - Shows Timepicker
   *  datetime - Shows a combined Date and Time Picker
   *
   * Default is 'date'
   */
  mode?: "date" | "time" | "datetime";

  /**
   * Additional modal props for iOS.
   *
   * See https://reactnative.dev/docs/modal for the available props.
   */
  modalPropsIOS?: Object;

  /**
   * Toggles the time mode on Android between spinner and clock views
   *
   * Default is 'default' which shows either spinner or clock based on Android version
   */
  timePickerModeAndroid?: "spinner" | "clock" | "default";

  /**
   * Minimum date the picker can go back to
   */
  minimumDate?: Date;

  /**
   * Maximum date the picker can go forward to
   */
  maximumDate?: Date;

  /**
   *  enum(1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30)
   *  The interval at which minutes can be selected.
   *
   * @extends from DatePickerIOSProperties
   */
  minuteInterval?: 1 | 2 | 3 | 4 | 5 | 6 | 10 | 12 | 15 | 20 | 30;

  /**
   * Timezone offset in minutes.
   * By default, the date picker will use the device's timezone. With this parameter, it is possible to force a certain timezone offset.
   * For instance, to show times in Pacific Standard Time, pass -7 * 60.
   *
   * @extends from DatePickerIOSProperties
   */
  timeZoneOffsetInMinutes?: number;

  /**
   * Date change handler.
   * This is called when the user changes the date or time in the UI.
   * The first and only argument is a Date object representing the new date and time.
   */
  onChange?(newDate: Date): void;

  /**
   * Handler called when the user presses the confirm button
   * Passes the current selected date
   */
  onConfirm(date: Date): void;

  /**
   * Handler called when the user presses the cancel button
   */
  onCancel(): void;

  /**
   * Called when the underlying modal finishes its' closing animation
   * after Confirm was pressed.
   */
  onHide?(didConfirm: boolean, date?: Date): void;

  /**
   * Used to locate this view in end-to-end tests.
   */
  testID?: string;

  /**
   * The style of the picker \ (iOS)
   */
  pickerStyleIOS?: ViewStyle;
}

type NativePickerProps =
  | Omit<IOSNativeProps, "value" | "mode" | "onChange">
  | Omit<AndroidNativeProps, "value" | "mode" | "onChange">;

export type ReactNativeModalDateTimePickerProps = DateTimePickerProps &
  NativePickerProps;

export default class DateTimePicker extends React.Component<
  ReactNativeModalDateTimePickerProps,
  any
> {}

export const cancelButtonStyles: CancelButtonStylePropTypes;

export const CancelButton: React.FunctionComponent<CancelButtonPropTypes>;

export const confirmButtonStyles: ConfirmButtonStylePropTypes;

export const ConfirmButton: React.FunctionComponent<ConfirmButtonPropTypes>;

export const SELECTION_STEP: {
  IDLE: "idle";
  DATE: "date";
  TIME: "time";
  SETTLED: "settled";
  CANCELLED: "cancelled";
};

export const SELECTION_OUTCOME: {
  BEGIN: "begin";
  CHANGE: "change";
  STEP: "step";
  SETTLE: "settle";
  CANCEL: "cancel";
  MODE: "mode";
  RESTORE: "restore";
};

export function normalizeMode(mode?: string): SelectionMode;
export function cloneDate(value: any): Date | null;
export function coerceDate(value: any): Date | null;
export function getSelectionEventId(
  event?: SelectionEvent,
  fallback?: string | number
): string;
export function isTransientStep(step: SelectionStep): boolean;
export function createSelectionSequence(
  options?: Partial<SelectionSequenceState> & { date?: Date | null }
): SelectionSequenceState;
export function beginSelectionSequence(
  state: SelectionSequenceState | null,
  options?: SelectionEvent & {
    mode?: SelectionMode;
    date?: Date | null;
    sequenceId?: string | null;
    requestId?: string | null;
  }
): SelectionSequenceState;
export function restoreSelectionSequence(
  journal?: any,
  options?: { mode?: SelectionMode; date?: Date; step?: SelectionStep }
): SelectionSequenceState;
export function applySelectionEvent(
  state: SelectionSequenceState,
  event?: SelectionEvent
): SelectionSequenceState;
export function updateSelectionDate(
  state: SelectionSequenceState,
  event?: SelectionEvent
): SelectionSequenceState;
export function confirmSelectionSequence(
  state: SelectionSequenceState,
  event?: SelectionEvent
): SelectionSequenceState;
export function cancelSelectionSequence(
  state: SelectionSequenceState,
  event?: SelectionEvent
): SelectionSequenceState;
export function setSelectionMode(
  state: SelectionSequenceState,
  mode: SelectionMode
): SelectionSequenceState;
export function selectionSequenceReducer(
  state: SelectionSequenceState,
  action?: SelectionEvent & { mode?: SelectionMode; journal?: any }
): SelectionSequenceState;
export function createSelectionState(
  options?: Partial<SelectionSequenceState> & { date?: Date | null }
): SelectionSequenceState;
export const startSelectionSequence: typeof beginSelectionSequence;
export const changeSelectionMode: typeof setSelectionMode;
export const reduceSelectionSequence: typeof selectionSequenceReducer;

export class SelectionSequenceController {
  constructor(options?: Partial<SelectionSequenceState> & { date?: Date });
  readonly snapshot: SelectionSequenceState;
  begin(
    options?: SelectionEvent & { mode?: SelectionMode; date?: Date }
  ): SelectionSequenceState;
  restore(
    journal?: any,
    options?: { mode?: SelectionMode; date?: Date }
  ): SelectionSequenceState;
  apply(event?: SelectionEvent): SelectionSequenceState;
  update(event?: SelectionEvent): SelectionSequenceState;
  confirm(event?: SelectionEvent): SelectionSequenceState;
  cancel(event?: SelectionEvent): SelectionSequenceState;
  setMode(mode: SelectionMode): SelectionSequenceState;
}

export function createSelectionSequenceController(
  options?: Partial<SelectionSequenceState> & { date?: Date }
): SelectionSequenceController;

export const JOURNAL_SCHEMA_VERSION: number;
export const DEFAULT_STORAGE_KEY_PREFIX: string;
export const createMemorySelectionStorage: (
  initialValues?: Record<string, string>
) => SelectionStorage;
export const buildJournalStorageKey: (
  selectionKey: string | number,
  storageKeyPrefix?: string
) => string;
export const buildLegacyStorageKeys: (
  selectionKey: string | number,
  storageKeyPrefix?: string,
  legacySelectionKey?: string | ((key: string | number) => string | string[])
) => string[];
export const parseSelectionJournal: (
  value: any,
  options?: { mode?: SelectionMode; date?: Date }
) => any;
export const serializeSelectionJournal: (
  selectionKey: string | number,
  state: SelectionSequenceState,
  options?: { now?: number | (() => number) }
) => any;
export const resolveSelectionKey: (props?: any, fallbackDate?: Date) => string;

export class ShiftSelectionCoordinator {
  constructor(options?: SelectionCoordinatorOptions);
  subscribe(
    selectionKey: string | number,
    subscriber: (
      snapshot: SelectionSnapshot,
      transition: SelectionTransition,
      coordinator: ShiftSelectionCoordinator
    ) => void
  ): () => void;
  open(
    selectionKey: string | number,
    ownerToken: string,
    options?: { mode?: SelectionMode; date?: Date; requestId?: string }
  ): Promise<{
    owner: boolean;
    restored?: boolean;
    snapshot: SelectionSnapshot;
  }>;
  releaseOwner(selectionKey: string | number, ownerToken: string): boolean;
  isOwner(selectionKey: string | number, ownerToken: string): boolean;
  getSnapshot(selectionKey: string | number): SelectionSnapshot;
  apply(
    selectionKey: string | number,
    ownerToken: string,
    event?: SelectionEvent
  ): {
    status: string;
    changed: boolean;
    snapshot: SelectionSnapshot;
    date?: Date | null;
    version?: number;
  };
  updateCandidate(
    selectionKey: string | number,
    ownerToken: string,
    event?: SelectionEvent
  ): {
    status: string;
    changed: boolean;
    snapshot: SelectionSnapshot;
  };
  confirm(
    selectionKey: string | number,
    ownerToken: string,
    event?: SelectionEvent
  ): {
    status: string;
    changed: boolean;
    snapshot: SelectionSnapshot;
    date?: Date | null;
  };
  cancel(
    selectionKey: string | number,
    ownerToken: string,
    event?: SelectionEvent
  ): {
    status: string;
    changed: boolean;
    snapshot: SelectionSnapshot;
  };
  setMode(
    selectionKey: string | number,
    ownerToken: string,
    mode: SelectionMode
  ): {
    status: string;
    changed: boolean;
    snapshot: SelectionSnapshot;
  };
  clear(selectionKey: string | number): Promise<void[]>;
}

export function createShiftSelectionCoordinator(
  options?: SelectionCoordinatorOptions
): ShiftSelectionCoordinator;
export function getShiftSelectionCoordinator(
  options?: SelectionCoordinatorOptions
): ShiftSelectionCoordinator;
export function resetShiftSelectionCoordinators(): void;
