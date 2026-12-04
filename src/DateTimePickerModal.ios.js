import React from "react";
import PropTypes from "prop-types";
import {
  StyleSheet,
  Text,
  TouchableHighlight,
  View,
  Appearance,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import Modal from "./Modal";
import { isIphoneX } from "./utils";
import { getSelectionEventId, normalizeMode } from "./selectionSequence";
import {
  getShiftSelectionCoordinator,
  resolveSelectionKey,
} from "./shiftSelectionJournal";

export const BACKGROUND_COLOR_LIGHT = "white";
export const BACKGROUND_COLOR_DARK = "#0E0E0E";
export const BORDER_COLOR = "#d5d5d5";
export const BORDER_COLOR_DARK = "#272729";
export const BORDER_RADIUS = 13;
export const BUTTON_FONT_WEIGHT = "normal";
export const BUTTON_FONT_COLOR = "#007ff9";
export const BUTTON_FONT_SIZE = 20;
export const HIGHLIGHT_COLOR_DARK = "#444444";
export const HIGHLIGHT_COLOR_LIGHT = "#ebebeb";

let ownerTokenSeed = 0;

function createOwnerToken() {
  ownerTokenSeed += 1;
  return `datetime-picker-owner-${ownerTokenSeed}`;
}

function getDateValue(date) {
  return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
}

export class DateTimePickerModal extends React.PureComponent {
  static propTypes = {
    buttonTextColorIOS: PropTypes.string,
    cancelButtonTestID: PropTypes.string,
    confirmButtonTestID: PropTypes.string,
    cancelTextIOS: PropTypes.string,
    confirmTextIOS: PropTypes.string,
    customCancelButtonIOS: PropTypes.elementType,
    customConfirmButtonIOS: PropTypes.elementType,
    customHeaderIOS: PropTypes.elementType,
    customPickerIOS: PropTypes.elementType,
    date: PropTypes.instanceOf(Date),
    modalPropsIOS: PropTypes.any,
    modalStyleIOS: PropTypes.any,
    isDarkModeEnabled: PropTypes.bool,
    isVisible: PropTypes.bool,
    pickerContainerStyleIOS: PropTypes.any,
    pickerStyleIOS: PropTypes.any,
    backdropStyleIOS: PropTypes.any,
    pickerComponentStyleIOS: PropTypes.any,
    onCancel: PropTypes.func.isRequired,
    onConfirm: PropTypes.func.isRequired,
    onChange: PropTypes.func,
    onHide: PropTypes.func,
    maximumDate: PropTypes.instanceOf(Date),
    minimumDate: PropTypes.instanceOf(Date),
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
  };

  static defaultProps = {
    cancelTextIOS: "Cancel",
    confirmTextIOS: "Confirm",
    modalPropsIOS: {},
    date: new Date(),
    isDarkModeEnabled: undefined,
    isVisible: false,
    pickerContainerStyleIOS: {},
    pickerStyleIOS: {},
    backdropStyleIOS: {},
    pickerComponentStyleIOS: {},
  };

  state = {
    selection: null,
    isOwner: false,
  };

  didPressConfirm = false;
  ownerToken = createOwnerToken();
  coordinator = null;
  selectionKey = null;
  selectionRequestId = 0;
  deliveredResultVersion = null;
  unsubscribe = null;

  componentDidMount() {
    this.initialDate = this.props.date;
    this.configureSelectionCoordinator();
    this.syncSelection();
  }

  componentDidUpdate(prevProps) {
    const previousKey = this.selectionKey;
    const nextKey = resolveSelectionKey(this.props, this.initialDate);
    const storageChanged =
      prevProps.selectionStorage !== this.props.selectionStorage ||
      prevProps.storage !== this.props.storage ||
      prevProps.storageKeyPrefix !== this.props.storageKeyPrefix ||
      prevProps.selectionStorageKeyPrefix !==
        this.props.selectionStorageKeyPrefix ||
      prevProps.legacySelectionKey !== this.props.legacySelectionKey ||
      prevProps.legacyStorageKey !== this.props.legacyStorageKey;

    if (previousKey !== nextKey || storageChanged) {
      this.releaseOwner();
      this.unsubscribeSelection();
      this.initialDate = this.props.date;
      this.configureSelectionCoordinator();
      this.syncSelection();
      return;
    }

    if (this.props.isVisible !== prevProps.isVisible) {
      if (this.props.isVisible) {
        this.initialDate = this.props.date;
      }
      this.syncSelection();
      return;
    }

    if (
      this.props.isVisible &&
      this.props.mode !== prevProps.mode &&
      this.state.isOwner
    ) {
      const result = this.coordinator.setMode(
        this.selectionKey,
        this.ownerToken,
        normalizeMode(this.props.mode)
      );

      if (result.changed) {
        this.adoptSnapshot(result.snapshot, true);
      }
    }
  }

  componentWillUnmount() {
    this.releaseOwner();
    this.unsubscribeSelection();
  }

  configureSelectionCoordinator() {
    this.coordinator = getShiftSelectionCoordinator({
      storage: this.props.selectionStorage || this.props.storage,
      storageKeyPrefix:
        this.props.storageKeyPrefix || this.props.selectionStorageKeyPrefix,
      legacySelectionKey:
        this.props.legacySelectionKey || this.props.legacyStorageKey,
    });
    this.selectionKey = resolveSelectionKey(this.props, this.initialDate);
    this.unsubscribe = this.coordinator.subscribe(
      this.selectionKey,
      this.handleCoordinatorUpdate
    );
  }

  unsubscribeSelection() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  releaseOwner() {
    if (this.coordinator && this.selectionKey) {
      this.coordinator.releaseOwner(this.selectionKey, this.ownerToken);
    }
  }

  syncSelection() {
    if (!this.props.isVisible) {
      this.selectionRequestId += 1;
      this.didPressConfirm = false;
      this.releaseOwner();
      this.adoptSnapshot(null, false);
      return;
    }

    const requestId = this.selectionRequestId + 1;
    this.selectionRequestId = requestId;

    this.coordinator
      .open(this.selectionKey, this.ownerToken, {
        mode: normalizeMode(this.props.mode),
        date: this.initialDate,
      })
      .then(({ owner, snapshot }) => {
        if (requestId !== this.selectionRequestId || !this.props.isVisible) {
          return;
        }

        const isOwner = this.coordinator.isOwner(
          this.selectionKey,
          this.ownerToken
        );
        let nextSnapshot = snapshot;

        if (isOwner) {
          const modeResult = this.coordinator.setMode(
            this.selectionKey,
            this.ownerToken,
            normalizeMode(this.props.mode)
          );

          if (modeResult.changed) {
            nextSnapshot = modeResult.snapshot;
          }
        }

        if (isOwner) {
          this.didPressConfirm = false;
        }

        this.adoptSnapshot(nextSnapshot, isOwner || owner);
      })
      .catch(() => {
        if (requestId === this.selectionRequestId && this.props.isVisible) {
          this.adoptSnapshot(null, false);
        }
      });
  }

  adoptSnapshot = (selection, isOwner) => {
    this.setState({
      selection,
      isOwner: !!isOwner,
    });
  };

  handleCoordinatorUpdate = (snapshot, transition) => {
    const isOwner = this.coordinator.isOwner(
      this.selectionKey,
      this.ownerToken
    );
    const previousOwner = this.state.isOwner;
    const confirmedDate =
      getDateValue(snapshot && snapshot.confirmedDate) ||
      getDateValue(transition && transition.date);
    const isSettlement = transition && transition.type === "settle";
    const isVisibleNow = this.props.isVisible;
    const shouldFollow =
      !isOwner &&
      confirmedDate &&
      (isSettlement || (snapshot && snapshot.isSettled)) &&
      this.deliveredResultVersion !==
        (transition && transition.version !== undefined
          ? transition.version
          : snapshot && snapshot.version);

    if (!isVisibleNow && !shouldFollow) {
      return;
    }

    this.adoptSnapshot(snapshot, isOwner);

    if (shouldFollow) {
      this.deliveredResultVersion =
        transition && transition.version !== undefined
          ? transition.version
          : snapshot && snapshot.version;
      this.props.onChange && this.props.onChange(confirmedDate);
      if (isVisibleNow && this.props.onHide) {
        this.props.onHide(true, confirmedDate);
      }
      return;
    }

    if (isOwner && !previousOwner) {
      const modeResult = this.coordinator.setMode(
        this.selectionKey,
        this.ownerToken,
        normalizeMode(this.props.mode)
      );

      if (modeResult.changed) {
        this.adoptSnapshot(modeResult.snapshot, true);
      }
    }

    if (previousOwner && !isOwner && isSettlement) {
      this.deliveredResultVersion = transition.version;
    }
  };

  handleCancel = () => {
    if (!this.state.isOwner) {
      return;
    }

    const currentDate =
      getDateValue(this.state.selection && this.state.selection.date) ||
      this.props.date;
    const selectionVersion = this.state.selection
      ? this.state.selection.version
      : 0;
    const result = this.coordinator.cancel(this.selectionKey, this.ownerToken, {
      type: "cancel",
      eventId: `cancel:${selectionVersion}:${
        currentDate ? currentDate.getTime() : ""
      }`,
      date: currentDate,
    });

    if (!result.changed) {
      return;
    }

    this.didPressConfirm = false;
    this.adoptSnapshot(result.snapshot, true);
    this.props.onCancel();
  };

  handleConfirm = () => {
    if (!this.state.isOwner) {
      return;
    }

    const currentDate =
      getDateValue(this.state.selection && this.state.selection.date) ||
      getDateValue(this.props.date) ||
      new Date();
    const eventId = getSelectionEventId(
      {
        type: "confirm",
        date: currentDate,
      },
      this.state.selection && this.state.selection.version
    );
    const result = this.coordinator.confirm(
      this.selectionKey,
      this.ownerToken,
      {
        eventId,
        date: currentDate,
        type: "confirm",
      }
    );

    if (!result.changed) {
      return;
    }

    this.didPressConfirm = true;
    this.adoptSnapshot(result.snapshot, true);
    this.props.onConfirm(
      result.date || result.snapshot.confirmedDate || currentDate
    );
  };

  handleHide = () => {
    const currentDate =
      getDateValue(
        this.state.selection && this.state.selection.confirmedDate
      ) ||
      getDateValue(this.state.selection && this.state.selection.date) ||
      this.props.date;

    if (this.props.onHide) {
      this.props.onHide(this.didPressConfirm, currentDate);
    }

    this.didPressConfirm = false;
  };

  handleChange = (event, date) => {
    if (!this.state.isOwner || !this.state.selection) {
      return;
    }

    const result = this.coordinator.updateCandidate(
      this.selectionKey,
      this.ownerToken,
      {
        ...event,
        eventId: getSelectionEventId(event, this.state.selection.step),
        date,
        type: event && event.type,
      }
    );

    if (!result.changed) {
      return;
    }

    this.adoptSnapshot(result.snapshot, true);

    if (this.props.onChange && getDateValue(date)) {
      this.props.onChange(date);
    }
  };

  render() {
    const {
      cancelButtonTestID,
      confirmButtonTestID,
      cancelTextIOS,
      confirmTextIOS,
      customCancelButtonIOS,
      customConfirmButtonIOS,
      customHeaderIOS,
      customPickerIOS,
      date,
      display,
      isDarkModeEnabled,
      isVisible,
      modalStyleIOS,
      modalPropsIOS,
      pickerContainerStyleIOS,
      pickerStyleIOS,
      pickerComponentStyleIOS,
      onCancel,
      onConfirm,
      onChange,
      onHide,
      backdropStyleIOS,
      buttonTextColorIOS,
      selectionKey,
      shiftKey,
      shiftId,
      pickerKey,
      pickerId,
      selectionId,
      selectionStorage,
      storage,
      storageKeyPrefix,
      selectionStorageKeyPrefix,
      legacySelectionKey,
      legacyStorageKey,
      ...otherProps
    } = this.props;
    const { selection, isOwner } = this.state;
    const isAppearanceModuleAvailable = !!(
      Appearance && Appearance.getColorScheme
    );
    const _isDarkModeEnabled =
      isDarkModeEnabled === undefined && isAppearanceModuleAvailable
        ? Appearance.getColorScheme() === "dark"
        : isDarkModeEnabled || false;
    const canRenderPicker =
      isVisible &&
      isOwner &&
      (this.didPressConfirm || (selection && selection.isOpen));

    const ConfirmButtonComponent = customConfirmButtonIOS || ConfirmButton;
    const CancelButtonComponent = customCancelButtonIOS || CancelButton;
    const PickerComponent = customPickerIOS || DateTimePicker;
    const HeaderComponent = customHeaderIOS;
    const currentDate =
      getDateValue(selection && selection.date) ||
      getDateValue(date) ||
      new Date();

    const themedContainerStyle = _isDarkModeEnabled
      ? pickerStyles.containerDark
      : pickerStyles.containerLight;

    return (
      <Modal
        isVisible={canRenderPicker}
        contentStyle={[pickerStyles.modal, modalStyleIOS]}
        onBackdropPress={this.handleCancel}
        onHide={this.handleHide}
        backdropStyle={backdropStyleIOS}
        {...modalPropsIOS}
      >
        <View
          style={[
            pickerStyles.container,
            themedContainerStyle,
            pickerContainerStyleIOS,
          ]}
        >
          {HeaderComponent && <HeaderComponent />}
          {!HeaderComponent && display === "inline" && (
            <View style={pickerStyles.headerFiller} />
          )}
          <View
            style={[
              display === "inline"
                ? pickerStyles.pickerInline
                : pickerStyles.pickerSpinner,
              pickerStyleIOS,
            ]}
          >
            <PickerComponent
              display={display || "spinner"}
              {...otherProps}
              value={currentDate}
              onChange={this.handleChange}
              style={[
                {
                  height:
                    !customPickerIOS &&
                    otherProps.mode === "datetime" &&
                    display === "inline"
                      ? 370
                      : undefined,
                },
                pickerComponentStyleIOS,
              ]}
            />
          </View>
          <ConfirmButtonComponent
            confirmButtonTestID={confirmButtonTestID}
            isDarkModeEnabled={_isDarkModeEnabled}
            onPress={this.handleConfirm}
            label={confirmTextIOS}
            buttonTextColorIOS={buttonTextColorIOS}
          />
        </View>
        <CancelButtonComponent
          cancelButtonTestID={cancelButtonTestID}
          isDarkModeEnabled={_isDarkModeEnabled}
          onPress={this.handleCancel}
          label={cancelTextIOS}
          buttonTextColorIOS={buttonTextColorIOS}
        />
      </Modal>
    );
  }
}

const pickerStyles = StyleSheet.create({
  modal: {
    justifyContent: "flex-end",
    margin: 10,
    marginBottom: isIphoneX() ? 34 : 10,
  },
  container: {
    borderRadius: BORDER_RADIUS,
    marginBottom: 8,
    overflow: "hidden",
  },
  pickerSpinner: {
    marginBottom: 8,
  },
  pickerInline: {
    paddingHorizontal: 12,
    paddingTop: 14,
  },
  containerLight: {
    backgroundColor: BACKGROUND_COLOR_LIGHT,
  },
  containerDark: {
    backgroundColor: BACKGROUND_COLOR_DARK,
  },
  headerFiller: {
    height: 0,
  },
});

export const ConfirmButton = ({
  isDarkModeEnabled,
  confirmButtonTestID,
  onPress,
  label,
  buttonTextColorIOS,
  style = confirmButtonStyles,
}) => {
  const themedButtonStyle = isDarkModeEnabled
    ? confirmButtonStyles.buttonDark
    : confirmButtonStyles.buttonLight;

  const underlayColor = isDarkModeEnabled
    ? HIGHLIGHT_COLOR_DARK
    : HIGHLIGHT_COLOR_LIGHT;
  return (
    <TouchableHighlight
      testID={confirmButtonTestID}
      style={[themedButtonStyle, style.button]}
      underlayColor={underlayColor}
      onPress={onPress}
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text
        style={[
          style.text,
          buttonTextColorIOS && { color: buttonTextColorIOS },
        ]}
      >
        {label}
      </Text>
    </TouchableHighlight>
  );
};

export const confirmButtonStyles = StyleSheet.create({
  button: {
    borderTopWidth: StyleSheet.hairlineWidth,
    backgroundColor: "transparent",
    height: 57,
    justifyContent: "center",
  },
  buttonLight: {
    borderColor: BORDER_COLOR,
  },
  buttonDark: {
    borderColor: BORDER_COLOR_DARK,
  },
  text: {
    textAlign: "center",
    color: BUTTON_FONT_COLOR,
    fontSize: BUTTON_FONT_SIZE,
    fontWeight: BUTTON_FONT_WEIGHT,
    backgroundColor: "transparent",
  },
});

export const CancelButton = ({
  cancelButtonTestID,
  isDarkModeEnabled,
  onPress,
  label,
  buttonTextColorIOS,
  style = cancelButtonStyles,
}) => {
  const themedButtonStyle = isDarkModeEnabled
    ? cancelButtonStyles.buttonDark
    : cancelButtonStyles.buttonLight;
  const underlayColor = isDarkModeEnabled
    ? HIGHLIGHT_COLOR_DARK
    : HIGHLIGHT_COLOR_LIGHT;
  return (
    <TouchableHighlight
      testID={cancelButtonTestID}
      style={[themedButtonStyle, style.button]}
      underlayColor={underlayColor}
      onPress={onPress}
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text
        style={[
          style.text,
          buttonTextColorIOS && { color: buttonTextColorIOS },
        ]}
      >
        {label}
      </Text>
    </TouchableHighlight>
  );
};

export const cancelButtonStyles = StyleSheet.create({
  button: {
    borderRadius: BORDER_RADIUS,
    height: 57,
    justifyContent: "center",
  },
  buttonLight: {
    backgroundColor: BACKGROUND_COLOR_LIGHT,
  },
  buttonDark: {
    backgroundColor: BACKGROUND_COLOR_DARK,
  },
  text: {
    padding: 10,
    textAlign: "center",
    color: BUTTON_FONT_COLOR,
    fontSize: BUTTON_FONT_SIZE,
    fontWeight: "600",
    backgroundColor: "transparent",
  },
});
