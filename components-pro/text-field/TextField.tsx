import React, {
  Children,
  cloneElement,
  createElement,
  CSSProperties,
  DetailedHTMLProps,
  HTMLAttributes,
  isValidElement,
  Key,
  ReactElement,
  ReactNode,
} from 'react';
import { DebouncedFunc, DebounceSettings, isFunction } from 'lodash';
import omit from 'lodash/omit';
import defer from 'lodash/defer';
import isArray from 'lodash/isArray';
import isNumber from 'lodash/isNumber';
import isString from 'lodash/isString';
import isRegExp from 'lodash/isRegExp';
import isNil from 'lodash/isNil';
import noop from 'lodash/noop';
import defaultTo from 'lodash/defaultTo';
import debounce from 'lodash/debounce';
import ResizeObserver from 'resize-observer-polyfill';
import classNames from 'classnames';
import { action, computed, observable, runInAction, toJS, isArrayLike } from 'mobx';
import { observer } from 'mobx-react';
import { global } from 'choerodon-ui/shared';
import Progress from 'choerodon-ui/lib/progress';
import { ProgressType } from 'choerodon-ui/lib/progress/enum';
import Notification from 'choerodon-ui/lib/notification';
import KeyCode from 'choerodon-ui/lib/_util/KeyCode';
import { pxToRem, toPx } from 'choerodon-ui/lib/_util/UnitConvertor';
import { Tooltip as TextTooltip, WaitType, FieldFocusMode, Size } from '../core/enum';
import { FormField, FormFieldProps } from '../field/FormField';
import autobind from '../_util/autobind';
import isEmpty from '../_util/isEmpty';
import isIE from '../_util/isIE';
import isMobile from '../_util/isMobile';
import Icon from '../icon';
import { preventDefault, stopPropagation } from '../_util/EventManager';
import measureTextWidth from '../_util/measureTextWidth';
import Animate from '../animate';
import { GroupItemCategory, ValueChangeAction } from './enum';
import { ShowHelp } from '../field/enum';
import Record from '../data-set/Record';
import { FieldFormat } from '../data-set/enum';
import { LabelLayout } from '../form/interface';
import { getProperty } from '../form/utils';
import RenderedText, { RenderedTextProps } from './RenderedText';
import isReactChildren from '../_util/isReactChildren';
import TextFieldGroup from './TextFieldGroup';
import { findFirstFocusableElement } from '../_util/focusable';
import { show } from '../tooltip/singleton';
import isOverflow from '../overflow-tip/util';
import { toRangeValue } from '../field/utils';
import { TooltipProps } from '../tooltip/Tooltip';
import { copyToClipboard } from '../_util/clipboardUtils';
import { $l } from '../locale-context';
import LengthInfo from './LengthInfo';

const defaultWrap: (node: ReactElement) => ReactElement = node => node;

export function isPlaceHolderSupport(): boolean {
  if (global.PLACEHOLDER_SUPPORT !== undefined) {
    return global.PLACEHOLDER_SUPPORT;
  }
  if (typeof window !== 'undefined') {
    const support = 'placeholder' in document.createElement('input');
    global.PLACEHOLDER_SUPPORT = support;
    return support;
  }
  return true;
}

export interface TagSeparatorRendererProps {
  /** 后一个标签在原始多值数组中的索引 */
  index: number;
  previousValue: any;
  nextValue: any;
  disabled: boolean;
  readOnly: boolean;
}

export interface TextFieldProps<V = any> extends FormFieldProps<V> {
  /**
   * 渲染相邻可见标签之间的内容，省略占位项前不渲染。
   * 间隔节点的鼠标和键盘事件不会冒泡到输入框，鼠标按下时保留输入框焦点。
   * 业务交互应遵循 disabled 和 readOnly 状态。
   */
  tagSeparatorRenderer?: (props: TagSeparatorRendererProps) => ReactNode;
  /**
   * 占位词
   */
  placeholder?: string | string[];
  /**
   * 最小长度
   */
  minLength?: number;
  /**
   * 最大长度
   */
  maxLength?: number;
  /**
   * 正则校验
   */
  pattern?: string | RegExp;
  /**
   * 自动完成
   */
  autoComplete?: string;
  /**
   * 前缀
   */
  prefix?: ReactNode;
  /**
   * 后缀
   */
  suffix?: ReactNode;
  /**
   * 是否显示清除按钮
   */
  clearButton?: boolean;
  /**
   * 前置标签
   */
  addonBefore?: ReactNode;
  /**
   * 前置标签样式
   */
  addonBeforeStyle?: CSSProperties;
  /**
   * 后置标签
   */
  addonAfter?: ReactNode;
  /**
   * 后置标签样式
   */
  addonAfterStyle?: CSSProperties;
  /**
   * 限制可输入的字符
   */
  restrict?: string | RegExp;
  /**
   * 是否是筛选条 flat 模式
   */
  isFlat?: boolean;
  /**
   * 触发值变更的动作， default: blur
   */
  valueChangeAction?: ValueChangeAction;
  /**
   * 值变更间隔时间，只有在valueChangeAction为input时起作用
   */
  wait?: number;
  /**
   * 值变更间隔类型，可选值：throttle | debounce
   * @default throttle
   */
  waitType?: WaitType;
  groupClassName?: string;
  /**
   * 是否显示长度信息
   */
  showLengthInfo?: boolean | 'auto';
  /**
   * 是否显示边框
   * @default true
   */
  border?: boolean;
  /**
   * 用tooltip显示输入框内容（禁用模式下生效）
   * 可选值：`none` `always` `overflow` 或自定义 tooltip
   * 配置自定义tooltip属性：tooltip={['always', { theme: 'light', ... }]}
   */
  tooltip?: TextTooltip | [TextTooltip, TooltipProps];
  placeholderTooltip?: TextTooltip | [TextTooltip, TooltipProps];
  /**
   * range 字段是否强制显示分隔符, isFlat 模式下默认有 placeholder 或有值时才显示
   */
  forceShowRangeSeparator?: boolean;
  /**
   * 输入框聚焦模式: checked 默认聚焦选中文本，focus 聚焦显示光标
   */
  fieldFocusMode?: FieldFocusMode;
}

export class TextField<T extends TextFieldProps> extends FormField<T> {
  static displayName = 'TextField';

  static defaultProps = {
    ...FormField.defaultProps,
    suffixCls: 'input',
    clearButton: false,
    multiple: false,
    border: true,
    waitType: WaitType.debounce,
  };

  @observable text?: string;

  type = 'text';

  renderedValue: ReactNode;

  tagContainer: HTMLUListElement | null;

  responsiveMeasurement: HTMLDivElement | null = null;

  responsiveResizeObserver?: ResizeObserver;

  responsiveObservedElements: Set<Element> = new Set();

  @observable responsiveTagCount?: number;

  get responsiveTags(): boolean {
    const { maxTagCount = this.getContextConfig('fieldMaxTagCount') } = this.props;
    return !!this.multiple && maxTagCount === 'responsive';
  }

  handleChangeWait: DebouncedFunc<(...value: any[]) => void>;

  showLengthExceedWarningDeb: DebouncedFunc<(...value: any[]) => void>;

  addonAfterRef?: HTMLDivElement | null;

  addonBeforeRef?: HTMLDivElement | null;

  @observable suffixRef?: HTMLDivElement | null;

  @observable renderedText?: {
    text: string;
    width: number;
  } | undefined;

  @observable renderedStartText?: {
    text: string;
    width: number;
  } | undefined;

  @observable renderedEndText?: {
    text: string;
    width: number;
  } | undefined;

  prefixWidth?: number;

  lengthElement?: ReactNode;

  @observable lengthInfoWidth?: number;

  suffixWidth?: number;

  isSuffixClick?: boolean;

  lastAnimationRecord?: Record;

  selectionInfo?: { selectionStart?: number; selectionEnd?: number };

  preCompositionValue?: string;

  @observable showMaxLengthWarningFlag?: 'input' | 'paste';

  get clearButton(): boolean {
    const { clearButton } = this.props;
    return !!clearButton && !this.readOnly && !this.disabled;
  }

  get innerButtonWidth(): number {
    if (this.clearButton) {
      return toPx('0.18rem')!;
    }
    return 0;
  }

  /**
   * 是否显示长度信息
   */
  @computed
  get valueChangeAction(): ValueChangeAction | undefined {
    if ('valueChangeAction' in this.props) {
      return this.props.valueChangeAction;
    }
    return this.getContextConfig('valueChangeAction');
  }

  @computed
  get showLengthInfo(): boolean | 'auto' | undefined {
    if ('showLengthInfo' in this.props) {
      return this.props.showLengthInfo;
    }
    return this.getContextConfig('showLengthInfo');
  }

  @computed
  get showHelp(): ShowHelp {
    const { showHelp } = this.observableProps;
    if (isString(showHelp)) {
      return showHelp as ShowHelp;
    }
    return this.context.showHelp || this.getContextConfig('showHelp') || ShowHelp.newLine;
  }

  get border(): boolean | undefined {
    return this.props.border;
  }

  get tooltip(): TextTooltip | [TextTooltip, TooltipProps] | undefined {
    const { getTooltip } = this.context;
    const { tooltip: inputTooltip } = this.props;
    const disabledTooltip = getTooltip('text-field-disabled');
    const configTooltip = getTooltip('text-field');
    const tooltip = this.disabled ? (inputTooltip || disabledTooltip) : (inputTooltip || configTooltip);
    return tooltip;
  }

  get placeholderTooltip(): TextTooltip | [TextTooltip, TooltipProps] | undefined {
    const { getTooltip } = this.context;
    const { placeholderTooltip } = this.props;
    const configPlaceholderTooltip = getTooltip('text-field-placeholder');
    const tooltip = placeholderTooltip || configPlaceholderTooltip;
    return tooltip;
  }

  get showSelectLoading(): boolean | undefined {
    return false;
  }

  get showSuffix(): boolean {
    const { disabled } = this;
    if (disabled) {
      const inputDisabledShowSuffix = this.getContextConfig('inputDisabledShowSuffix');
      if (!inputDisabledShowSuffix) {
        return false;
      }
      if (typeof inputDisabledShowSuffix === 'function') {
        const { displayName } = this.constructor as any;
        if (!inputDisabledShowSuffix(displayName)) {
          return false;
        }
      }
    }
    return true;
  }

  get fieldFocusMode(): FieldFocusMode | undefined {
    if ('fieldFocusMode' in this.props) {
      return this.props.fieldFocusMode;
    }
    return this.getContextConfig('fieldFocusMode');
  }

  constructor(props, context) {
    super(props, context);
    this.handleChangeWait = this.getHandleChange(props);
    this.showLengthExceedWarningDeb = debounce(this.showLengthExceedWarning, 1000, { leading: true, trailing: false });
  }

  @autobind
  getInputLengthExceedWarning(type?: 'input' | 'paste') {
    const inputLengthExceedWarning = this.getContextConfig('inputLengthExceedWarning');
    if (type === 'paste') {
      const textFieldPasteMaxLengthWarning = this.getContextConfig('textFieldPasteMaxLengthWarning');
      return !isNil(textFieldPasteMaxLengthWarning) ? textFieldPasteMaxLengthWarning : inputLengthExceedWarning;
    }
    return inputLengthExceedWarning;
  }

  @autobind
  @action
  showLengthExceedWarning(type?: 'input' | 'paste') {
    const inputLengthExceedWarning = this.getInputLengthExceedWarning(type);
    const maxLength = this.getProp('maxLength');
    if (isFunction(inputLengthExceedWarning)) {
      inputLengthExceedWarning({
        dataSet: this.dataSet,
        field: this.field,
        name: this.name,
        record: this.record,
        maxLength,
      });
    } else {
      if (type === 'paste') {
        const message = $l('TextField', 'pasted_exceeding_max_length', { maxLength });
        Notification.warning({
          message,
          description: null,
        });
      }
      this.showMaxLengthWarningFlag = type;
    }
  }

  @autobind
  @action
  handleRenderedValueChange(text: string, width: number, rangeTarget?: 0 | 1) {
    if (this.showSelectLoading) {
      return;
    }
    switch (rangeTarget) {
      case 0: {
        this.renderedStartText = {
          text,
          width,
        };
        break;
      }
      case 1: {
        this.renderedEndText = {
          text,
          width,
        };
        break;
      }
      default: {
        this.renderedText = {
          text,
          width,
        };
      }
    }
  }

  clearRenderedText(rangeTarget?: 0 | 1) {
    switch (rangeTarget) {
      case 0: {
        if (this.renderedStartText) {
          runInAction(() => {
            this.renderedStartText = undefined;
          });
        }
        break;
      }
      case 1: {
        if (this.renderedEndText) {
          runInAction(() => {
            this.renderedEndText = undefined;
          });
        }
        break;
      }
      default: {
        if (this.renderedText) {
          runInAction(() => {
            this.renderedText = undefined;
          });
        }
      }
    }
  }

  componentWillReceiveProps(nextProps, nextContext) {
    super.componentWillReceiveProps(nextProps, nextContext);
    const { wait, waitType } = this.props;
    if (wait !== nextProps.wait || waitType !== nextProps.waitType) {
      this.handleChangeWait = this.getHandleChange(nextProps);
    }
    if (this.isFocus && !this.multiple && !this.range && !this.record &&
      this.text && this.props.value !== nextProps.value) {
      this.setText(undefined);
    }
  }

  componentDidMount() {
    super.componentDidMount();
    this.observeResponsiveTags();
    this.measureResponsiveTags();
  }

  componentDidUpdate(prevProps, prevState, snapshot) {
    super.componentDidUpdate?.(prevProps, prevState, snapshot);
    this.observeResponsiveTags();
    this.measureResponsiveTags();
  }

  componentWillUnmount() {
    this.responsiveResizeObserver?.disconnect();
    super.componentWillUnmount();
    this.handleChangeWait.cancel();
    this.showLengthExceedWarningDeb.cancel();
  }

  @autobind
  observeResponsiveTags() {
    const elements: Set<Element> = new Set();
    if (this.responsiveTags && this.tagContainer) {
      elements.add(this.tagContainer);
      if (this.responsiveMeasurement) {
        Array.from(this.responsiveMeasurement.children).forEach(list => {
          elements.add(list);
          Array.from(list.children).forEach(element => elements.add(element));
        });
      }
    }
    if (elements.size && !this.responsiveResizeObserver) {
      this.responsiveResizeObserver = new ResizeObserver(this.measureResponsiveTags);
    }
    this.responsiveObservedElements.forEach(element => {
      if (!elements.has(element)) {
        this.responsiveResizeObserver?.unobserve(element);
      }
    });
    elements.forEach(element => {
      if (!this.responsiveObservedElements.has(element)) {
        this.responsiveResizeObserver!.observe(element);
      }
    });
    this.responsiveObservedElements = elements;
  }

  @autobind
  @action
  measureResponsiveTags() {
    const container = this.tagContainer;
    const measurement = this.responsiveMeasurement;
    if (!this.responsiveTags || !container || !measurement) {
      return;
    }
    const tags = measurement.querySelectorAll(`.${this.prefixCls}-responsive-tag-measure > :not(.${this.prefixCls}-tag-separator)`) as NodeListOf<HTMLElement>;
    const placeholders = measurement.querySelectorAll(`.${this.prefixCls}-responsive-placeholder-measure > *`) as NodeListOf<HTMLElement>;
    const editor = container.lastElementChild as HTMLElement | null;
    const style = window.getComputedStyle(container);
    const measureWidth = (element?: HTMLElement) => {
      if (!element) {
        return 0;
      }
      const computed = window.getComputedStyle(element);
      return element.getBoundingClientRect().width + parseFloat(computed.marginLeft) + parseFloat(computed.marginRight);
    };
    const width = container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - (editor ? measureWidth(editor) : 0);
    let used = 0;
    let count = 0;
    for (let i = 0; i < tags.length; i++) {
      const separator = tags[i].previousElementSibling as HTMLElement | null;
      if (separator && separator.classList.contains(`${this.prefixCls}-tag-separator`)) {
        used += measureWidth(separator);
      }
      used += measureWidth(tags[i]);
      if (used > width) {
        break;
      }
      if (i === tags.length - 1 || used + measureWidth(placeholders[i + 1]) <= width) {
        count = i + 1;
      }
    }
    if (this.responsiveTagCount !== count) {
      this.responsiveTagCount = count;
    }
  }

  @autobind
  saveTagContainer(node) {
    this.tagContainer = node;
  }

  @autobind
  saveResponsiveMeasurement(node) {
    this.responsiveMeasurement = node;
  }

  @autobind
  saveAddonAfterRef(node) {
    this.addonAfterRef = node;
  }

  @autobind
  saveAddonBeforeRef(node) {
    this.addonBeforeRef = node;
  }

  @autobind
  @action
  saveSuffixRef(node) {
    const { suffix = this.getDefaultSuffix() } = this.props;
    if (suffix && isValidElement<any>(suffix) &&
      (!suffix.props || !suffix.props.style || !suffix.props.style.width || !toPx(suffix.props.style.width))) {
      this.suffixRef = node;
    }
    return node;
  }

  measureTextWidth(text: string): number {
    const element = this.element && this.element.element ?
      this.element.element : this.element;
    const computedStyle: CSSStyleDeclaration | undefined =
      element ?
        getComputedStyle(element) :
        undefined;
    return measureTextWidth(text, computedStyle);
  }

  getEditorTextInfo(rangeTarget?: 0 | 1): { text: string; width: number; placeholder?: string } {
    const { isFlat } = this.props;
    const [startPlaceHolder, endPlaceHolder = startPlaceHolder] = this.hasFloatLabel && !this.isFocused ? [] : this.getPlaceholders();
    const { text } = this;
    if (rangeTarget === undefined) {
      if (text !== undefined) {
        return {
          text,
          width: isFlat ? this.measureTextWidth(text) : 0,
        };
      }
      const { renderedText } = this;
      if (renderedText) {
        if (renderedText.text) {
          return renderedText;
        }
      } else {
        const unRenderedText = this.getTextNode(this.getValue());
        const processedText = isNumber(unRenderedText) ? String(unRenderedText) : unRenderedText;
        if (isString(processedText) && processedText.length) {
          return {
            text: processedText,
            width: isFlat ? this.measureTextWidth(processedText) : 0,
          };
        }
      }
      if (startPlaceHolder) {
        return {
          text: '',
          width: isFlat ? this.measureTextWidth(startPlaceHolder) : 0,
          placeholder: startPlaceHolder,
        };
      }
      return {
        text: '',
        width: 0,
      };
    }
    const [startValue, endValue] = this.processRangeValue(this.isEditableLike() ? undefined : this.rangeValue);
    if (rangeTarget === 0) {
      const { renderedStartText } = this;
      if (renderedStartText) {
        if (renderedStartText.text) {
          return renderedStartText;
        }
      } else {
        const unRenderedStartText = this.getTextByValue(startValue);
        const startText = isNumber(unRenderedStartText) ? String(unRenderedStartText) : unRenderedStartText;
        if (isString(startText) && startText.length) {
          return {
            text: startText,
            width: isFlat ? this.measureTextWidth(startText) : 0,
          };
        }
      }
      if (!isNil(startPlaceHolder) || !isNil(text)) {
        const width = !isNil(text) ? this.measureTextWidth(text) : !isNil(startPlaceHolder) ? this.measureTextWidth(startPlaceHolder) : 0;
        return {
          text: '',
          width: isFlat ? width : 0,
          placeholder: isNil(text) ? startPlaceHolder : undefined,
        };
      }
    }
    if (rangeTarget === 1) {
      const { renderedEndText } = this;
      if (renderedEndText) {
        if (renderedEndText.text) {
          return renderedEndText;
        }
      } else {
        const unRenderedEndText = this.getTextByValue(endValue);
        const endText = isNumber(unRenderedEndText) ? String(unRenderedEndText) : unRenderedEndText;
        if (isString(endText) && endText.length) {
          return {
            text: endText,
            width: isFlat ? this.measureTextWidth(endText) : 0,
          };
        }
      }
      if (!isNil(endPlaceHolder) || !isNil(text)) {
        const width = !isNil(text) ? this.measureTextWidth(text) : !isNil(endPlaceHolder) ? this.measureTextWidth(endPlaceHolder) : 0;
        return {
          text: '',
          width: isFlat ? width : 0,
          placeholder: isNil(text) ? endPlaceHolder : undefined,
        };
      }
    }
    return {
      text: '',
      width: 0,
    };
  }

  isRenderEmpty() {
    if (!this.multiple) {
      return this.range ? isEmpty(this.getEditorTextInfo(0).text) && isEmpty(this.getEditorTextInfo(1).text) : isEmpty(this.getEditorTextInfo().text);
    }
    return true;
  }

  isEmpty() {
    return (this.isEditableLike() || isEmpty(this.text)) && super.isEmpty() && this.isRenderEmpty();
  }

  getOmitPropsKeys(): string[] {
    return super.getOmitPropsKeys().concat([
      'prefix',
      'suffix',
      'clearButton',
      'addonBefore',
      'addonAfter',
      'addonBeforeStyle',
      'addonAfterStyle',
      'restrict',
      'placeholder',
      'placeHolder',
      'maxLengths',
      'autoComplete',
      'valueChangeAction',
      'wait',
      'waitType',
      'groupClassName',
      'showLengthInfo',
      'border',
      'forceShowRangeSeparator',
      'placeholderTooltip',
      'fieldFocusMode',
      'tagSeparatorRenderer',
    ]);
  }

  getOtherProps() {
    const otherProps = super.getOtherProps();
    otherProps.type = this.type;
    otherProps.maxLength = this.getProp('maxLength');
    otherProps.onKeyDown = this.handleKeyDown;
    otherProps.onPaste = this.handlePaste;
    otherProps.autoComplete = this.props.autoComplete || this.getContextConfig('textFieldAutoComplete') || 'off';
    return otherProps;
  }

  forceBlur(e) {
    const { addonBefore, addonAfter, _inTable } = this.props;
    if (!_inTable || (!addonBefore && !addonAfter)) {
      super.forceBlur(e);
    }
  }

  @autobind
  handleAddonBeforeKeyDown(e) {
    const { _inTable, onKeyDown } = this.props;
    if (_inTable && onKeyDown && e.keyCode === KeyCode.TAB && e.shiftKey) {
      onKeyDown(e);
    }
  }

  @autobind
  handleAddonAfterKeyDown(e) {
    const { _inTable, onKeyDown } = this.props;
    if (_inTable && onKeyDown && e.keyCode === KeyCode.TAB && !e.shiftKey) {
      onKeyDown(e);
    }
  }

  @autobind
  handleMultipleMouseEnter(e) {
    const { onMouseEnter } = this.getOtherProps();
    const { overMaxTagCountTooltip, isFlat } = this.props;
    // 禁用时 ViewComponent 会在 wrapper 层触发 mouseEnter
    if (!this.disabled && onMouseEnter) {
      onMouseEnter(e);
    }
    // 仅在非加载状态且存在溢出时显示 Tooltip：超出 maxTagCount、超出 maxTagTextLength、flat 模式、或标签文本被 CSS 截断
    if (overMaxTagCountTooltip && !this.showSelectLoading && (this.isOverflowMaxTagCount || isFlat || this.isOverflowMaxTagTextLength || this.isMultipleTagOverflow())) {
      const title = isFunction(overMaxTagCountTooltip) ? overMaxTagCountTooltip({ title: this.getMultipleText(), record: this.record }) : this.getMultipleText();
      show(e.currentTarget, {
        title,
      });
      this.tooltipShown = true;
    }
  }

  @autobind
  handleMultipleMouseLeave() {
    const { onMouseLeave } = this.getOtherProps();
    // 禁用时 ViewComponent 会在 wrapper 层触发 mouseLeave
    if (!this.disabled && onMouseLeave) {
      onMouseLeave();
    }
    this.handleHelpMouseLeave();
  }

  @autobind
  handleHelpMouseEnter(e) {
    const { getTooltipTheme, getTooltipPlacement } = this.context;
    const { helpTooltipProps } = this;
    let helpTooltipCls = `${this.getContextConfig('proPrefixCls')}-tooltip-popup-help`;
    if (helpTooltipProps && helpTooltipProps.popupClassName) {
      helpTooltipCls = helpTooltipCls.concat(' ', helpTooltipProps.popupClassName)
    }
    show(e.currentTarget, {
      theme: getTooltipTheme('help'),
      placement: getTooltipPlacement('help'),
      title: this.getDisplayProp('help'),
      ...helpTooltipProps,
      popupClassName: helpTooltipCls,
    });
    this.tooltipShown = true;
  }

  @autobind
  handleHelpMouseLeave() {
    this.hideTooltip();
  }

  getWrapperClassNames(...args): string {
    const { prefixCls, multiple, range, border, showMaxLengthWarningFlag, isFocus, props: { isFlat } } = this;
    const suffix = this.getSuffix();
    const prefix = this.getPrefix();
    return super.getWrapperClassNames(
      {
        [`${prefixCls}-suffix-button`]: isValidElement<{ onClick }>(suffix),
        [`${prefixCls}-multiple`]: multiple,
        [`${prefixCls}-range`]: range,
        [`${prefixCls}-border`]: border,
        [`${prefixCls}-prefix-button`]: isValidElement<{ onClick }>(prefix),
        [`${prefixCls}-flat`]: isFlat,
        [`${prefixCls}-maxlength-warning`]: showMaxLengthWarningFlag && isFocus,
      },
      ...args,
    );
  }

  renderWrapper(): ReactNode {
    return this.renderGroup();
  }

  getRenderedValue(): ReactNode {
    if (this.range) {
      return this.renderRangeValue(toRangeValue(this.getValue(), this.range));
    }
    return this.processRenderer(this.getValue());
  }

  getRenderedPlaceholder(): ReactNode {
    const placeholders = this.getPlaceholders() || [];
    if (this.range && placeholders.length > 1) {
      return this.renderRangeValue(toRangeValue(placeholders, this.range));
    }
    return placeholders[0];
  }

  isTooltipOverflow(element: HTMLElement): boolean {
    return isOverflow(element);
  }

  showTooltip(e): boolean {
    if (super.showTooltip(e)) {
      return true;
    }
    const { getTooltipTheme, getTooltipPlacement } = this.context;
    const { element, renderedValue, tooltip } = this;
    const title = this.getRenderedValue();
    const judgeOverflowElement = renderedValue ? element.parentNode.previousElementSibling : element;
    const tooltipPlacement = this.disabled ? getTooltipPlacement('text-field-disabled') : getTooltipPlacement('text-field');
    const tooltipTheme = this.disabled ? getTooltipTheme('text-field-disabled') : getTooltipTheme('text-field');
    if (judgeOverflowElement && !this.multiple && title) {
      if (tooltip === TextTooltip.always || (tooltip === TextTooltip.overflow && this.isTooltipOverflow(judgeOverflowElement))) {
        show(judgeOverflowElement, {
          title,
          placement: tooltipPlacement || 'right',
          theme: tooltipTheme,
        });
        return true;
      }
      if (isArrayLike(tooltip)) {
        const tooltipType = tooltip[0];
        const TextTooltipProps = tooltip[1] || {};
        const { mouseEnterDelay } = TextTooltipProps;
        if (tooltipType === TextTooltip.always || (tooltipType === TextTooltip.overflow && this.isTooltipOverflow(judgeOverflowElement))) {
          show(judgeOverflowElement, {
            title: TextTooltipProps.title ? TextTooltipProps.title : title,
            placement: tooltipPlacement || 'right',
            theme: tooltipTheme,
            ...TextTooltipProps,
          }, mouseEnterDelay);
          return true;
        }
      }
    }
    const placeholderTooltip = this.showPlaceholderTooltip(e);
    if (placeholderTooltip) return placeholderTooltip;
    return false;
  }

  isPlaceholderTooltipOverflow(element: HTMLElement): boolean {
    return isOverflow(element, undefined, true);
  }

  showPlaceholderTooltip(_): boolean {
    if (this.isEmpty() && !this.disabled && !this.readOnly && (this.getPlaceholders() || []).some(holder => holder)) {
      const { getTooltipTheme, getTooltipPlacement } = this.context;
      const { wrapper, element, prefixCls, placeholderTooltip: tooltip } = this;
      const title = this.getRenderedPlaceholder();
      const tooltipPlacement = getTooltipPlacement('text-field-placeholder') || getTooltipPlacement('text-field');
      const tooltipTheme = getTooltipTheme('text-field-placeholder') || getTooltipTheme('text-field');
      const isPlaceholderOverflow = () => {
        const holderNode = this.multiple && wrapper && typeof wrapper.querySelector === 'function' &&
          wrapper.querySelector(`.${prefixCls}-placeholder-inner`);
        if (holderNode && holderNode.scrollWidth > holderNode.clientWidth) return true;
        return false;
      };
      if (element && title) {
        if (tooltip === TextTooltip.always ||
          (tooltip === TextTooltip.overflow && (isPlaceholderOverflow() || (!this.multiple && this.isPlaceholderTooltipOverflow(element))))) {
          show(this.multiple || this.range ? wrapper : element, {
            title,
            placement: tooltipPlacement || 'right',
            theme: tooltipTheme,
          });
          return true;
        }
        if (isArrayLike(tooltip)) {
          const tooltipType = tooltip[0];
          const TextTooltipProps = tooltip[1] || {};
          const { mouseEnterDelay } = TextTooltipProps;
          if (tooltipType === TextTooltip.always ||
            (tooltipType === TextTooltip.overflow && (isPlaceholderOverflow() || (!this.multiple && this.isPlaceholderTooltipOverflow(element))))) {
            show(this.multiple || this.range ? wrapper : element, {
              title: TextTooltipProps.title ? TextTooltipProps.title : title,
              placement: tooltipPlacement || 'right',
              theme: tooltipTheme,
              ...TextTooltipProps,
            }, mouseEnterDelay);
            return true;
          }
        }
      }
    }
    return false;
  }

  renderInputElement(): ReactNode {
    const { addonBefore, addonAfter, isFlat } = this.props;
    const renderedValue = this.renderRenderedValue(undefined, { isFlat });
    this.renderedValue = renderedValue;
    // 先计算lengthElement,然后计算suffix,再计算clearButton,设置right和输入框paddingRight,避免重叠
    this.renderLengthElement();
    const suffix = this.getSuffix();
    const button = this.getInnerSpanButton();
    const prefix = this.getPrefix();

    const input = this.getWrappedEditor(renderedValue);
    const otherPrevNode = this.getOtherPrevNode();
    const otherNextNode = this.getOtherNextNode();
    const placeholderDiv = renderedValue ? undefined : this.renderPlaceHolder();
    const floatLabel = this.renderFloatLabel();
    const multipleHolder = this.renderMultipleHolder();
    const wrapperProps = this.getWrapperProps();

    // 修复设置宽度导致拥有addon出现宽度超出
    if (addonAfter || addonBefore) {
      wrapperProps.style = omit(wrapperProps.style, 'width');
    }

    // Select isFlat loading
    if (isFlat && this.showSelectLoading) {
      wrapperProps.style = {
        ...wrapperProps.style,
        minWidth: '0.45rem',
      };
    }

    // 修复ie下出现多层model导致的输入框遮盖问题
    // fixed the input would shadow each other in ie brower
    const ZIndexOfIEProps: { style: CSSProperties } | {} = isIE() ? { style: { zIndex: 'auto' } } : {};
    const { onMouseEnter, onMouseLeave } = this.getOtherProps();
    const events = this.disabled ? { onMouseEnter, onMouseLeave } : undefined

    const element = (
      <span key="element" {...wrapperProps}>
        {multipleHolder}
        {otherPrevNode}
        {placeholderDiv}
        {renderedValue}
        <label
          {...ZIndexOfIEProps}
          onMouseDown={this.handleMouseDown}
          onClick={this.handleClick}
          {...events}
        >
          {prefix}
          {input}
          {floatLabel}
          {suffix}
          {button}
        </label>
      </span>
    );

    if (otherNextNode) {
      return (
        <>
          {element}
          {otherNextNode}
        </>
      );
    }

    return element;
  }

  renderGroup(): ReactNode {
    const {
      showHelp,
      prefixCls,
      props: { addonBefore, addonAfter, addonBeforeStyle, addonAfterStyle, groupClassName, _inTable, onBlur, tabIndex },
    } = this;
    const inputElement = this.renderInputElement();
    const help = showHelp === ShowHelp.tooltip ? this.renderTooltipHelp() : null;

    if (!addonBefore && !addonAfter && !help) {
      return inputElement;
    }

    const classString = classNames(`${prefixCls}-group`, groupClassName, {
      [`${prefixCls}-float-label-group`]: this.hasFloatLabel,
    });

    return (
      <TextFieldGroup key="wrapper" prefixCls={prefixCls} onBlur={_inTable && (addonBefore || addonAfter) ? onBlur : undefined}>
        <div className={classString}>
          {
            this.wrapGroupItem(addonBefore, GroupItemCategory.before, {
              style: addonBeforeStyle,
              ref: this.saveAddonBeforeRef,
              onKeyDown: this.handleAddonBeforeKeyDown,
            }, { tabIndex })
          }
          {this.wrapGroupItem(inputElement, GroupItemCategory.input)}
          {this.wrapGroupItem(help, GroupItemCategory.help)}
          {this.wrapGroupItem(addonAfter, GroupItemCategory.after, {
            style: addonAfterStyle,
            ref: this.saveAddonAfterRef,
            onKeyDown: this.handleAddonAfterKeyDown,
          }, { tabIndex })}
        </div>
      </TextFieldGroup>
    );
  }

  renderTooltipHelp(): ReactNode {
    const help = this.getDisplayProp('help');
    if (help) {
      return (
        <Icon
          type="help"
          onMouseEnter={this.handleHelpMouseEnter}
          onMouseLeave={this.handleHelpMouseLeave}
        />
      );
    }
  }

  @autobind
  @action
  handleLengthInfoWidthChange(width?: number) {
    if (this.lengthInfoWidth !== width) {
      this.lengthInfoWidth = width;
    }
  }

  renderMeasuredLengthInfo(children: ReactNode): ReactNode {
    return (
      <LengthInfo key="length-info" className={`${this.prefixCls}-length-info`} onWidthChange={this.handleLengthInfoWidthChange}>
        {children}
      </LengthInfo>
    );
  }

  renderLengthInfo(maxLength?: number, inputLength?: number): ReactNode {
    const { showLengthInfo } = this;
    let children: string | undefined;
    if (showLengthInfo === true) {
      children = isNil(maxLength)
        ? `${inputLength}`
        : maxLength > 0 ? `${inputLength}/${maxLength}` : undefined;
    } else if (showLengthInfo === 'auto' && !isNil(maxLength) && maxLength > 0 && inputLength && (inputLength / maxLength >= 0.8)) {
      children = `${inputLength}/${maxLength}`;
    }
    return children ? this.renderMeasuredLengthInfo(children) : null;
  }

  // 处理 form 中的 labelLayout 为 placeholder 情况避免以前 placeholder 和 label 无法区分彼此。
  getPlaceholders(): string[] {
    const { dataSet, record, props, labelLayout } = this;
    const placeholderOrigin = this.getProp('placeholder');
    let placeholder = placeholderOrigin;
    if (labelLayout === LabelLayout.placeholder) {
      const label = getProperty(props, 'label', dataSet, record);
      placeholder = label && !this.isFocused ? label : placeholderOrigin || label;
    }
    const holders: string[] = [];
    return placeholder ? holders.concat(toJS(placeholder)) : holders;
  }

  wrapGroupItem(node: ReactNode, category: GroupItemCategory, props?: DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>, childrenProps?: any): ReactNode {
    if (!node) {
      return null;
    }
    const { prefixCls } = this;
    const children = childrenProps ? Children.map(node, (child) => {
      if (isValidElement<any>(child) && !isString(child.type)) {
        return cloneElement<any>(child, childrenProps);
      }
      return child;
    }) : node;
    return <div className={`${prefixCls}-group-${category}`} {...props}>{children}</div>;
  }

  setRangeTarget(target) {
    if (this.text !== undefined) {
      this.prepareSetValue(this.text || this.emptyValue);
      this.setText();
    }
    super.setRangeTarget(target);
    defer(() => this.isFocused && this.select());
  }

  renderRangeEditor(props) {
    const { isFlat, forceShowRangeSeparator } = this.props;
    const { prefixCls, rangeTarget, isFocused, editable } = this;
    const [startValue = '', endValue = ''] = this.processRangeValue(this.isEditableLike() ? undefined : this.rangeValue);
    const startRenderedValue = this.renderRenderedValue(startValue, {
      key: 'startRenderedText',
      className: `${prefixCls}-range-start-rendered-value`,
      rangeTarget: 0,
      isFlat,
    });
    const startStyle: CSSProperties = {};
    const endStyle: CSSProperties = {};
    const endRenderedValue = this.renderRenderedValue(endValue, {
      key: 'endRenderedText',
      className: `${prefixCls}-range-end-rendered-value`,
      rangeTarget: 1,
      isFlat,
    });
    const { text: startText, placeholder: startPlaceholder, width: startWidth } = this.getEditorTextInfo(0);
    const { text: endText, placeholder: endPlaceholder, width: endWidth } = this.getEditorTextInfo(1);
    const editorStyle = {} as CSSProperties;
    if (rangeTarget === 1) {
      editorStyle.right = 0;
    } else {
      editorStyle.left = 0;
    }
    if (!editable) {
      editorStyle.textIndent = -100000;
      editorStyle.color = 'transparent';
    }
    // 筛选条默认宽度处理
    const addWidth = 4 + (this.isFocused && ((rangeTarget === 0 && startText) || (rangeTarget === 1 && endText)) ? 4 : 0);
    if (isFlat) {
      startStyle.width = startWidth + addWidth;
      startStyle.boxSizing = 'content-box';
      endStyle.width = endWidth + addWidth;
      endStyle.boxSizing = 'content-box';
      editorStyle.width = (
        !isNil(rangeTarget)
          ? rangeTarget === 0 ? startWidth + addWidth : endWidth + addWidth
          : undefined);
      editorStyle.boxSizing = !isNil(rangeTarget) ? 'content-box' : undefined;
    }
    if (startRenderedValue && (!editable || !isFocused)) {
      startStyle.textIndent = -100000;
      startStyle.color = 'transparent';
    }
    if (endRenderedValue && (!editable || !isFocused)) {
      endStyle.textIndent = -100000;
      endStyle.color = 'transparent';
    }
    const splitClassNames = classNames(`${prefixCls}-range-split`, {
      [`${prefixCls}-range-split-custom`]: this.rangeSeparator !== '~',
    });
    return (
      <span key="text" className={`${prefixCls}-range-text`}>
        {startRenderedValue}
        {endRenderedValue}
        {
          !this.disabled && (
            <input
              {...props}
              className={this.getInputClassString(`${prefixCls}-range-input`)}
              key="text"
              value={this.getRangeInputValue(startText, endText)}
              placeholder={
                !editable || rangeTarget === undefined || !this.isFocused
                  ? '' : rangeTarget === 0 ? startPlaceholder : endPlaceholder
              }
              readOnly={!editable}
              style={editorStyle}
            />
          )
        }
        <input
          tabIndex={-1}
          className={`${prefixCls}-range-start`}
          onChange={noop}
          onMouseDown={this.handleRangeStart}
          value={editable && rangeTarget === 0 && isFocused ? '' : startText}
          placeholder={editable && rangeTarget === 0 && isFocused ? '' : startPlaceholder}
          disabled={props.disabled === undefined ? false : props.disabled}
          style={startStyle}
          readOnly
        />
        <span className={splitClassNames}>
          {(!isFlat || startPlaceholder || endPlaceholder || !this.isEmpty() || this.isFocus || forceShowRangeSeparator) && this.rangeSeparator}
        </span>
        <input
          tabIndex={-1}
          className={`${prefixCls}-range-end`}
          onChange={noop}
          onMouseDown={this.handleRangeEnd}
          value={editable && rangeTarget === 1 && isFocused ? '' : endText}
          placeholder={editable && rangeTarget === 1 && isFocused ? '' : endPlaceholder}
          disabled={props.disabled === undefined ? false : props.disabled}
          style={endStyle}
          readOnly
        />
      </span>
    );
  }

  getRangeInputValue(startText: string, endText: string): string {
    const { rangeTarget, text } = this;
    return (
      rangeTarget === undefined || !this.isFocused
        ? '' : text === undefined ? rangeTarget === 0 ? startText : endText : text
    );
  }

  getInputClassString(className: string): string {
    return className;
  }

  handlePaste = e => {
    const { onPaste = noop } = this.props;
    onPaste(e);
    if (!e.isDefaultPrevented()) {
      const pastedText = e.clipboardData.getData('text');
      if (this.multiple) {
        if (pastedText && (pastedText.includes('\n') || pastedText.includes('\t'))) {
          e.preventDefault();
          const pastedValues = pastedText.split(/[\n\t]+/).map(v => v.trim()).filter(v => v);
          if (pastedValues.length > 0) {
            this.addValue(...pastedValues);
          }
        }
      } else {
        const inputLengthExceedWarning = this.getInputLengthExceedWarning('paste');
        if (inputLengthExceedWarning) {
          const maxLength = this.getProp('maxLength');
          if (maxLength > 0 && pastedText) {
            const { value } = e.target;
            const { selectionStart, selectionEnd } = e.target;
            const currentLength = value.length - (selectionEnd - selectionStart);
            if (currentLength + pastedText.length > maxLength) {
              this.showLengthExceedWarningDeb('paste');
            }
          }
        }
      }
    }
  };

  getMultipleInputValue(text?: string): string | undefined {
    return text;
  }

  renderMultipleEditor(props: T) {
    const text = this.getMultipleInputValue(this.text);
    const editorStyle = {} as CSSProperties;
    if (!this.editable) {
      editorStyle.position = 'absolute';
      editorStyle.left = 0;
      editorStyle.top = 0;
      editorStyle.zIndex = -1;
      if (this.getValues().length > 0) {
        editorStyle.caretColor = 'transparent';
      }
      props.readOnly = true;
    } else if (text) {
      editorStyle.width = pxToRem(this.measureTextWidth(text), true)!;
    }
    return (
      <li key="text" className={`${props?.className}-wrap`}>
        <input
          {...(props as object)}
          value={text || ''}
          style={editorStyle}
        />
      </li>
    );
  }

  getWrappedEditor(renderedValue?: ReactNode): ReactNode {
    return this.getEditor(defaultWrap, renderedValue);
  }

  getClassName(...props): string | undefined {
    const { prefixCls, format } = this;
    return super.getClassName(
      {
        [`${prefixCls}-${format}`]: [
          FieldFormat.uppercase,
          FieldFormat.lowercase,
          FieldFormat.capitalize,
        ].includes(format as FieldFormat),
      },
      ...props,
    );
  }

  /**
   * 处理 flat 多选tooltip text
   */
  getMultipleText() {
    const values = this.getValues();
    const repeats: Map<any, number> = new Map<any, number>();
    const texts = values.map((v) => {
      const key = this.getValueKey(v);
      const repeat = repeats.get(key) || 0;
      const text = this.processText(this.processValue(v));
      repeats.set(key, repeat + 1);
      if (!isNil(text)) {
        return text;
      }
      return undefined;
    });
    return texts.join('、');
  }

  @autobind
  handleTagSeparatorMouseDown(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  renderTagSeparators(tags: ReactNode[], overflow: boolean): ReactNode[] {
    const { tagSeparatorRenderer } = this.props;
    if (!tagSeparatorRenderer) {
      return [];
    }
    const values = this.getValues();
    let previousIndex: number | undefined;
    return tags.map((tag, index) => {
      if ((index === tags.length - 1 && overflow) || tag === null || tag === undefined || typeof tag === 'boolean' || tag === '') {
        return null;
      }
      const previous = previousIndex;
      previousIndex = index;
      if (previous === undefined) {
        return null;
      }
      const nextValue = values[index];
      const disabled = this.disabled || this.isMultipleBlockDisabled(values[previous]) || this.isMultipleBlockDisabled(nextValue);
      const content = tagSeparatorRenderer({
        index,
        previousValue: values[previous],
        nextValue,
        disabled,
        readOnly: this.readOnly,
      });
      if (content === null || content === undefined || typeof content === 'boolean' || content === '') {
        return null;
      }
      return (
        <li
          key={`separator-${isValidElement(tag) ? tag.key : this.getValueKey(nextValue)}`}
          className={`${this.prefixCls}-tag-separator`}
          data-disabled={disabled || this.readOnly || undefined}
          onMouseDown={this.handleTagSeparatorMouseDown}
          onMouseUp={stopPropagation}
          onClick={stopPropagation}
          onDoubleClick={stopPropagation}
          onContextMenu={stopPropagation}
          onKeyDown={stopPropagation}
          onKeyUp={stopPropagation}
          onMouseEnter={stopPropagation}
          onMouseLeave={stopPropagation}
          onClickCapture={disabled || this.readOnly ? this.handleTagSeparatorMouseDown : undefined}
          onKeyDownCapture={disabled || this.readOnly ? this.handleTagSeparatorMouseDown : undefined}
        >
          {content}
        </li>
      );
    });
  }

  @autobind
  getMultipleWrap(wrap: (node: ReactNode) => ReactNode): ReactNode {
    const {
      prefixCls,
      range,
      showSelectLoading,
    } = this;
    const {
      onFocus,
      onBlur,
      onMouseDown,
      onMouseUp,
      onClick,
      onDoubleClick,
      onContextMenu,
      ...otherProps
    } = this.getOtherProps();
    // handleMultipleMouseEnter/handleMultipleMouseLeave 已内部处理 mouse 事件
    // 从 otherProps 中移除以避免传递到 input 元素
    delete otherProps.onMouseEnter;
    delete otherProps.onMouseLeave;
    const { record } = this;
    const responsive = this.responsiveTags && !showSelectLoading;
    const valuesLength = responsive ? this.getValues().length : 0;
    const fullTags = responsive ? this.renderMultipleValues(false, valuesLength, {}).tags as ReactNode[] : [];
    const placeholders = responsive ? fullTags.map((_, index) => {
      const { tags: limitedTags } = this.renderMultipleValues(false, index, { placeholderOnly: true });
      const placeholder = (limitedTags as ReactNode[])[0];
      return isValidElement(placeholder) ? cloneElement(placeholder, { key: String(index) }) : placeholder;
    }) : [];
    const fullSeparators = responsive ? this.renderTagSeparators(fullTags, false) : [];
    const { tags: multipleTags, isOverflowMaxTagCount } = this.renderMultipleValues(false, responsive ? this.responsiveTagCount : undefined);
    const separators = this.renderTagSeparators(multipleTags as ReactNode[], isOverflowMaxTagCount);
    const eventsProps = !this.disabled ? {
      onMouseDown,
      onMouseUp,
      onClick,
      onDoubleClick,
      onContextMenu,
    } : undefined;
    const renderTags = showSelectLoading ? null : separators.length
      ? (multipleTags as ReactNode[]).reduce<ReactNode[]>((nodes, tag, index) => nodes.concat(separators[index], tag), [])
      : multipleTags;
    const tags = (
      <Animate
        component="ul"
        componentProps={{
          ref: this.saveTagContainer,
          onScroll: stopPropagation,
          className: responsive ? `${prefixCls}-responsive-tags` : undefined,
        }}
        transitionName={!responsive && (!record || record === this.lastAnimationRecord) ? 'zoom' : ''}
        exclusive
        onEnd={this.handleTagAnimateEnd}
        onEnter={this.handleTagAnimateEnter}
      >
        {renderTags}
        {
          range
            ? this.renderRangeEditor(otherProps)
            : this.renderMultipleEditor({
              ...otherProps,
              className: `${prefixCls}-multiple-input`,
            } as T)
        }
      </Animate>
    );
    this.lastAnimationRecord = record;
    this.setInputStylePadding(otherProps);
    return wrap(
      <div
        key="text"
        className={otherProps.className}
        style={otherProps.style}
        onFocus={onFocus}
        onBlur={onBlur}
        onMouseEnter={this.handleMultipleMouseEnter}
        onMouseLeave={this.handleMultipleMouseLeave}
        {...eventsProps}
      >
        {tags}
        {responsive && (
          <div ref={this.saveResponsiveMeasurement} className={`${prefixCls}-responsive-measure`} aria-hidden="true">
            <ul className={`${prefixCls}-responsive-tag-measure`}>
              {fullTags.reduce<ReactNode[]>((nodes, tag, index) => nodes.concat(fullSeparators[index], tag || (
                <li key={String(index)} style={{ width: 0, margin: 0, padding: 0, border: 0 }} />
              )), [])}
            </ul>
            <ul className={`${prefixCls}-responsive-placeholder-measure`}>{placeholders}</ul>
          </div>
        )}
      </div>,
    );
  }

  @autobind
  getEditor(wrap: (node: ReactNode) => ReactNode, renderedValue?: ReactNode): ReactNode {
    const {
      multiple,
      range,
      props: { isFlat },
    } = this;
    const {
      onFocus,
      onBlur,
      onMouseEnter,
      onMouseLeave,
      ...otherProps
    } = this.getOtherProps();
    if (multiple) {
      return this.getMultipleWrap(wrap);
    }
    if (range) {
      this.setInputStylePadding(otherProps);
      return wrap(
        <span
          key="text"
          className={otherProps.className}
          style={otherProps.style}
          onFocus={onFocus}
          onBlur={onBlur}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
        >
          {this.renderRangeEditor(otherProps)}
        </span>,
      );
    }
    const editorTextInfo = this.getEditorTextInfo();
    let editorTextInfoText = editorTextInfo.text;
    if (renderedValue && (!this.editable || !this.isFocused)) {
      otherProps.style = {
        ...otherProps.style,
        textIndent: -100000,
        color: 'transparent',
      };
      // 优化输入框在有横向滚动条的表格中, 且有自定义renderer, 且空值, 聚焦输入框会引起表格滚动的问题
      editorTextInfoText = isEmpty(editorTextInfoText) ? ' ' : editorTextInfoText;
    }
    // 筛选条默认宽度处理
    if (isFlat) {
      otherProps.style = {
        ...otherProps.style,
        width: editorTextInfo.width + 4,
        boxSizing: 'content-box',
      };
    }

    // 兼容继承的组件
    if (this.showLengthInfo && !this.lengthElement) {
      this.renderLengthElement();
    }

    otherProps.className = this.getInputClassString(otherProps.className);

    this.setInputStylePadding(otherProps);
    const events = !this.disabled ? { onMouseEnter, onMouseLeave } : undefined;
    const childNodes: ReactNode[] = [
      <input
        key="text"
        {...otherProps}
        onFocus={onFocus}
        onBlur={onBlur}
        {...events}
        placeholder={editorTextInfo.placeholder}
        value={editorTextInfoText}
        readOnly={!this.editable}
      />,
    ];
    if (this.showLengthInfo && this.lengthElement) {
      childNodes.push(this.lengthElement);
    }

    return wrap(
      <>
        {childNodes}
      </>,
    );
  }

  getSuffixWidth() {
    let wrapperWidth = 0;
    if (this.suffixRef) {
      wrapperWidth = this.suffixRef.offsetWidth;
      return Math.max(this.suffixWidth || 0, wrapperWidth);
    }
    return this.suffixWidth;
  }

  setInputStylePadding(otherProps: any): void {
    // 存在lengthInfo, 或suffix, 或clearButton, 计算paddingRight
    const lengthInfoWidth = this.lengthElement ? this.lengthInfoWidth : undefined;
    const innerButtonWidth = lengthInfoWidth && this.clearButton && this.innerButtonWidth
      ? Math.max(this.innerButtonWidth, toPx('0.24rem')!) : this.innerButtonWidth;
    if (lengthInfoWidth || this.getSuffixWidth() || innerButtonWidth) {
      let paddingRight = this.isSuffixClick
        ? defaultTo(lengthInfoWidth, 0) + defaultTo(this.getSuffixWidth(), 0) + innerButtonWidth
        : defaultTo(lengthInfoWidth, 0) + Math.max(defaultTo(this.getSuffixWidth(), 0), innerButtonWidth);
      if (lengthInfoWidth) {
        paddingRight += toPx('0.03rem')!;
      }
      if (paddingRight >= toPx('0.25rem')!) {
        const pr = `${Number(pxToRem(paddingRight + 2, true)?.split('rem')[0]).toFixed(3)}rem`;
        otherProps.style = {
          ...otherProps.style,
          paddingRight: pr,
        };
      }
    }
    if (this.prefixWidth && this.prefixWidth > toPx('0.24rem')!) {
      otherProps.style = {
        ...otherProps.style,
        paddingLeft: pxToRem(this.prefixWidth + toPx('0.02rem')!, true),
      };
    }
  }

  renderLengthElement(): void {
    const { multiple, range, showLengthInfo } = this;
    if (!multiple && !range && showLengthInfo) {
      const editorTextInfo = this.getEditorTextInfo();
      const inputLength = editorTextInfo.text.length;
      const maxLength = this.getProp('maxLength');
      this.lengthElement = this.renderLengthInfo(maxLength, inputLength);
    } else {
      this.lengthElement = undefined;
    }
    if (!this.lengthElement) {
      this.handleLengthInfoWidthChange(undefined);
    }
  }

  getSuffix(): ReactNode {
    const { showSuffix } = this;
    if (!showSuffix) {
      return undefined;
    }
    const { suffix = this.getDefaultSuffix() } = this.props;
    if (suffix) {
      return this.wrapperSuffix(suffix);
    }
    this.suffixWidth = undefined;
  }

  getDefaultSuffix(): ReactNode {
    return undefined;
  }

  @action
  wrapperSuffix(children: ReactNode, props?: any): ReactNode {
    const suffixEvents = ['MouseDown', 'MouseUp', 'Click', 'DoubleClick', 'ContextMenu'];
    const {
      prefixCls,
      clearButton,
      props: {
        onMouseDown,
        onMouseUp,
        onClick,
        onDoubleClick,
        onContextMenu,
      },
    } = this;
    let divStyle = {};
    if (isValidElement<any>(children)) {
      this.suffixWidth = toPx('0.21rem');
      if (children.props && children.props.style && children.props.style.width) {
        divStyle = {
          width: children.props.style.width,
        };
        this.suffixWidth = defaultTo(toPx(children.props.style.width), toPx('0.21rem'));
      }
      const { type } = children;
      const { onClick, ...otherProps } = children.props;
      if (onClick) {
        children = createElement(type, otherProps);
        props = {
          onClick,
          ...props,
        };
      }
    } else if (children && children !== true) {
      this.suffixWidth = this.measureTextWidth(children.toString()) + toPx('0.02rem')!;
      const suffixWidth = this.getSuffixWidth();
      const notSetSuffixWidth = !this.lengthInfoWidth && suffixWidth && suffixWidth < 21;
      if (!notSetSuffixWidth) {
        divStyle = {
          width: pxToRem(suffixWidth, true),
        };
      }
    } else {
      this.suffixWidth = undefined;
    }

    const isSuffixClick = props && props.onClick;
    this.isSuffixClick = isSuffixClick;
    const classString = classNames(`${prefixCls}-suffix`, {
      [`${prefixCls}-allow-clear`]: clearButton && !isSuffixClick,
    });
    const right = pxToRem(this.lengthElement && this.lengthInfoWidth ? this.lengthInfoWidth + toPx('0.03rem')! : undefined, true);
    const eventsProps = {
      onMouseDown,
      onMouseUp,
      onClick,
      onDoubleClick,
      onContextMenu,
    };
    suffixEvents.forEach((evt: string) => {
      eventsProps[`on${evt}`] = (e: Event) => {
        if (`on${evt}` === 'onMouseDown') {
          preventDefault(e);
        }
        let isStopPropagation = false;
        const originalStopPropagation = e.stopPropagation;
        e.stopPropagation = () => {
          isStopPropagation = true;
          originalStopPropagation.call(e);
        };
        if (props && props[`on${evt}`]) {
          props[`on${evt}`](e);
        }
        if (this.element) {
          setTimeout(() => this.element.dispatchEvent(new MouseEvent(`${evt === 'DoubleClick' ? 'dblclick' : evt.toLowerCase()}`, { bubbles: !isStopPropagation })));
        }
      };
    })
    return (
      <div
        className={classString}
        style={{ ...divStyle, right }}
        {...props}
        {...eventsProps}
        ref={this.saveSuffixRef}
      >
        {children}
      </div>
    );
  }

  getPrefix(): ReactNode {
    const { prefix } = this.props;
    let wrapperPrefixNode;
    if (prefix) {
      wrapperPrefixNode = this.wrapperPrefix(prefix);
    } else {
      this.prefixWidth = undefined;
    }
    runInAction(() => {
      if (this.prefixWidth && this.prefixWidth > toPx('0.24rem')!) {
        if (this.floatLabelOffsetX !== this.prefixWidth - toPx('0.24rem')!) {
          this.floatLabelOffsetX = this.prefixWidth - toPx('0.24rem')!;
        }
      } else if (this.floatLabelOffsetX !== undefined) {
        this.floatLabelOffsetX = undefined;
      }
    });
    return wrapperPrefixNode;
  }

  wrapperPrefix(children: ReactNode): ReactNode {
    const { prefixCls } = this;
    let divStyle = {};
    if (isValidElement<any>(children)) {
      this.prefixWidth = toPx('0.24rem')!;
      if (children.props && children.props.style) {
        divStyle = {
          width: children.props.style.width,
        };
        const calculateWidth = toPx(children.props.style.width);
        this.prefixWidth = calculateWidth != null ? calculateWidth : toPx('0.24rem')!;
      }
    } else if (children && children !== true) {
      this.prefixWidth = this.measureTextWidth(children.toString()) + toPx('0.04rem')!;
      divStyle = {
        width: pxToRem(this.prefixWidth > toPx('0.24rem')! ? this.prefixWidth : undefined, true),
      };
    } else {
      this.prefixWidth = undefined;
    }
    return <div className={`${prefixCls}-prefix`} style={{ ...divStyle }}>{children}</div>;
  }

  renderMultipleHolder() {
    const { name, multiple, props: { isFlat } } = this;
    let width: string | number = 'auto';
    if (isFlat) {
      const hasValue = !this.isEmpty();
      const placeholder = this.hasFloatLabel ? undefined : this.getPlaceholders()[0];
      width = hasValue ? 'auto' : this.measureTextWidth(placeholder || '') + toPx('0.22rem')! + (this.getSuffix() ? toPx('0.20rem')! : 0);
    }
    if (multiple) {
      return (
        <input
          key="value"
          className={`${this.prefixCls}-multiple-value`}
          value={this.toValueString(this.getValue()) || ''}
          name={name}
          onChange={noop}
          style={{ width: isFlat ? width : 'auto' }}
        />
      );
    }
  }

  getOtherPrevNode(): ReactNode {
    return undefined;
  }

  getOtherNextNode(): ReactNode {
    return undefined;
  }

  renderPlaceHolder(): ReactNode {
    if ((this.multiple || !isPlaceHolderSupport()) && (!this.hasFloatLabel || this.isFocused) && !this.range) {
      return this.getPlaceHolderNode();
    }
  }

  renderRenderedValue(value: any | undefined, props: RenderedTextProps & { key?: Key }): ReactNode {
    const { prefixCls, range, multiple, showSelectLoading } = this;
    const { rangeTarget, isFlat } = props;
    const noRangeValue = rangeTarget === undefined;
    if ((!range && !multiple) || !noRangeValue || showSelectLoading) {
      const hidden = this.editable && this.isFocused;
      if (!hidden || isReactChildren(this.processValue(noRangeValue ? this.getValue() : value))) {
        const text = this.processRenderer(noRangeValue ? this.getValue() : value);
        const placeholderDom = showSelectLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', color: 'rgba(0, 0, 0, 0.45)' }}>
            <Progress style={{ marginRight: 2, lineHeight: '18px' }} type={ProgressType.loading} size={Size.small} />
            <span>{!isFlat ? $l('Select', 'query_loading') : ' '}</span>
          </div>) : null;
        if (isReactChildren(placeholderDom || text)) {
          return (
            <RenderedText
              key="renderedText"
              prefixCls={prefixCls}
              onContentChange={this.handleRenderedValueChange}
              hidden={hidden}
              {...props}
            >
              {placeholderDom || toJS(text)}
            </RenderedText>
          );
        }
      }
    }
    this.clearRenderedText(rangeTarget);
  }

  getPlaceHolderNode(): ReactNode {
    const { prefixCls } = this;
    const [placeholder] = this.getPlaceholders();
    if (placeholder) {
      let divStyle;
      if (this.prefixWidth && this.prefixWidth > toPx('0.24rem')!) {
        divStyle = {
          paddingLeft: pxToRem(this.prefixWidth + toPx('0.05rem')!, true),
        };
      }
      return (
        <div className={`${prefixCls}-placeholder`} style={{ ...divStyle }}>
          <span className={`${prefixCls}-placeholder-inner`}>{placeholder}</span>
        </div>
      );
    }
  }

  getInnerSpanButton(hidden?: boolean): ReactNode {
    if (hidden) return null; 
    const {
      clearButton,
      prefixCls,
    } = this;
    if (clearButton) {
      let right: number | undefined;
      const lengthInfoWidth = this.lengthElement ? this.lengthInfoWidth : undefined;
      if (lengthInfoWidth || this.getSuffixWidth()) {
        right = this.isSuffixClick
          ? defaultTo(lengthInfoWidth, 0) + defaultTo(this.getSuffixWidth(), 0)
          : lengthInfoWidth;
        if (lengthInfoWidth) {
          right = defaultTo(right, 0) + toPx('0.03rem')!;
        }
      }
      return this.wrapperInnerSpanButton(
        isMobile() && !this.isFocused
          ? null
          : <Icon
            type="close"
            onClick={this.handleClearButtonClick}
            onMouseDown={this.handleInnerButtonMouseDown}
          />,
        {
          className: `${prefixCls}-clear-button`,
          style: { right: pxToRem(right, true) },
        },
      );
    }
  }

  wrapperInnerSpanButton(children: ReactNode, props: any = {}): ReactNode {
    const { prefixCls } = this;
    const { className, ...otherProps } = props;
    return (
      <div
        key="inner-button"
        {...otherProps}
        className={classNames(`${prefixCls}-inner-button`, className)}
      >
        {children}
      </div>
    );
  }

  handleTagAnimateEnd() {
    // noop
  }

  @autobind
  handleTagAnimateEnter() {
    const { tagContainer } = this;
    const { style } = this.props;
    if (tagContainer && style && style.height) {
      if (tagContainer.scrollTo) {
        tagContainer.scrollTo(0, tagContainer.getBoundingClientRect().height);
      } else {
        tagContainer.scrollTop = tagContainer.getBoundingClientRect().height;
      }
    }
  }

  @autobind
  handleRangeStart(event) {
    // 进行切换的时候默认不会收起 popup 因为点击start的时候也会触发 trigger 的 handleClick
    // 导致在设置了 isClickToHide 的情况下回收起
    // handleRangeEnd 同理
    if (this.rangeTarget === 1 && this.isFocused) {
      event.preventDefault();
    }
    this.setRangeTarget(0);
  }

  @autobind
  handleRangeEnd(event) {
    if (this.rangeTarget === 0 && this.isFocused) {
      event.preventDefault();
    }
    this.setRangeTarget(1);
  }

  @autobind
  handleCompositionStart(e) {
    this.preCompositionValue = e.target && e.target.value;
    super.handleCompositionStart(e);
  }

  @autobind
  handleCompositionEnd(e) {
    const inputLengthExceedWarning = this.getInputLengthExceedWarning('input');
    if (!this.multiple && !this.range && inputLengthExceedWarning) {
      const insertedText = e.data;
      const { selectionStart, selectionEnd } = this.selectionInfo || {};
      const selectionLength = (selectionEnd || 0) - (selectionStart || 0);
      const expectedTotalLength = (this.preCompositionValue || '').length + (insertedText || '').length - selectionLength;
      if (expectedTotalLength > this.getProp('maxLength')) {
        this.showLengthExceedWarningDeb('input');
      }
    }
    delete this.selectionInfo;
    delete this.preCompositionValue;

    super.handleCompositionEnd(e);
  }

  @autobind
  handleKeyDown(e) {
    if (!this.disabled && !this.readOnly) {
      // keydown 事件早于 composition 事件
      if (!this.selectionInfo && !this.lock) {
        this.selectionInfo = e.target ? {
          selectionStart: e.target.selectionStart,
          selectionEnd: e.target.selectionEnd,
        } : undefined;
      }

      const inputLengthExceedWarning = this.getInputLengthExceedWarning('input');
      if (!this.multiple && !this.range && inputLengthExceedWarning &&
        !this.lock && !(e.ctrlKey || e.altKey || e.metaKey)
      ) {
        const { value } = e.target || {};
        const { selectionStart, selectionEnd } = this.selectionInfo || {};
        const selectionLength = (selectionEnd || 0) - (selectionStart || 0);
        if (selectionLength === 0 && e.key && (e.key === 'Spacebar' || e.key.length === 1) &&
          (value || '').length === this.getProp('maxLength')
        ) {
          this.showLengthExceedWarningDeb('input');
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.keyCode === KeyCode.C &&
        [FieldFormat.uppercase, FieldFormat.lowercase, FieldFormat.capitalize].includes(this.format as FieldFormat)) {
        e.preventDefault();
        // 执行复制操作
        this.blur();
        const text = this.getValue();
        copyToClipboard().writeText(text).then(() => {
          this.focus();
        }).catch(err => {
          this.focus();
          console.error('Failed to copy text: ', err);
        });
      }
      if (e.keyCode === KeyCode.TAB) {
        const { _inTable } = this.props;
        if (_inTable) {
          if (e.shiftKey) {
            const { addonBeforeRef } = this;
            if (addonBeforeRef) {
              const focusableElement = findFirstFocusableElement(addonBeforeRef);
              if (focusableElement) {
                focusableElement.focus();
                e.preventDefault();
              }
            }
          } else {
            const { addonAfterRef } = this;
            if (addonAfterRef) {
              const focusableElement = findFirstFocusableElement(addonAfterRef);
              if (focusableElement) {
                focusableElement.focus();
                e.preventDefault();
              }
            }
          }
        }
        const { range } = this;
        if (range) {
          if (e.shiftKey) {
            if (this.rangeTarget === 1) {
              this.setRangeTarget(0);
              e.preventDefault();
            }
          } else if (this.rangeTarget === 0) {
            this.setRangeTarget(1);
            e.preventDefault();
          }
        }
      }
      if (this.multiple) {
        if (!this.text) {
          switch (e.keyCode) {
            case KeyCode.DELETE:
              this.clear();
              break;
            case KeyCode.BACKSPACE:
              this.removeLastValue();
              break;
            default:
          }
        }
      } else {
        const { clearButton } = this.props;
        if (clearButton && !this.editable) {
          switch (e.keyCode) {
            case KeyCode.DELETE:
            case KeyCode.BACKSPACE:
              this.clear();
              break;
            default:
          }
        }
      }
    } else if (isIE()) {
      /**
       * 修复ie出现点击backSpace的页面回到上一页问题
       */
      if (e.keyCode === KeyCode.BACKSPACE) {
        e.preventDefault();
      }
    }
    super.handleKeyDown(e);
    // 处理 IME (输入法) 状态
    // 当用户正在使用输入法时，IE11 可能返回 "Process" 或 "Unidentified"; 现代浏览器可能返回 "Process"
    if (!this.lock && e.key !== 'Process' && e.key !== 'Unidentified') {
      delete this.selectionInfo;
    }
  }

  @autobind
  handleMouseDown(e) {
    if (e.target !== this.element) {
      if (!this.disabled) {
        e.preventDefault();
      }
      if (!this.isFocused) {
        this.focus();
      }
    }
  }

  @autobind
  handleClick(e) {
    const { target, currentTarget } = e;
    if (target && currentTarget && currentTarget.contains(target as any)) {
      preventDefault(e);
    }
  }

  @autobind
  handleClearButtonClick(e) {
    e.preventDefault();
    this.setRangeTarget(0);
    this.clear();
  }

  @autobind
  handleFocus(e) {
    if (this.element && isFunction(this.element.getBoundingClientRect)) {
      const elementRect = this.element.getBoundingClientRect();
      // 不在可视区域, 则不聚焦
      // 场景: 表格输入框聚焦, 切屏后会自动聚焦
      if (elementRect.x < -1000) {
        this.blur();
        return;
      }
    }
    super.handleFocus(e);
    defer(() => this.isFocused && this.select());
  }

  protected getNonEditableBlurValue(): string | undefined {
    return undefined;
  }

  @autobind
  @action
  handleBlur(e) {
    if (!e.isDefaultPrevented()) {
      if (this.editable || this.isEditableLike()) {
        this.syncValueOnBlur(e.target.value, e);
      } else {
        const value = this.getNonEditableBlurValue();
        if (value !== undefined) {
          this.syncValueOnBlur(value, e);
        } else if (!this.getValues().length) {
          this.setValue(null);
        }
      }
    }
    delete this.selectionInfo;
    this.showMaxLengthWarningFlag = undefined;
    super.handleBlur(e);
  }

  @autobind
  handleInnerButtonMouseDown(e) {
    if (!this.isFocus) {
      e.stopPropagation();
    }
  }

  @action
  setValue(value: any, noVaidate?: boolean, reserveParam?: boolean, triggerHiddenDelay?: number): void {
    super.setValue(value, noVaidate);
    if (!reserveParam) {
      // 下拉框收起后再清除搜索值
      if (!isNil(triggerHiddenDelay)) {
        setTimeout(() => this.setText(undefined), triggerHiddenDelay);
      } else {
        this.setText(undefined);
      }
    }
    this.hideTooltip();
  }

  getTextNode(value?: any) {
    return this.text === undefined || this.isEditableLike() ? super.getTextNode(value) : this.text;
  }

  @action
  setText(text?: string): void {
    this.text = text;
  }

  select() {
    const { element, fieldFocusMode } = this;
    if (element && this.editable && fieldFocusMode === FieldFocusMode.checked) {
      element.select();
    }
  }

  getHandleChange(props): DebouncedFunc<(...value: any[]) => void> {
    const { wait, waitType } = props;
    if (wait && waitType) {
      const options: DebounceSettings = { leading: true, trailing: true };
      if (waitType === WaitType.throttle) {
        options.trailing = false;
        options.maxWait = wait;
      } else if (waitType === WaitType.debounce) {
        options.leading = false;
      }
      return debounce(this.prepareSetValue, wait, options);
    }
    return debounce(this.prepareSetValue, 0);
  }

  @autobind
  @action
  handleChange(e) {
    const {
      target,
      target: { value },
    } = e;
    this.hideTooltip();
    const { valueChangeAction, showMaxLengthWarningFlag, props: { wait, waitType } } = this;
    const restricted = this.restrictInput(value);
    if (restricted !== value) {
      const selectionEnd = target.selectionEnd + restricted.length - value.length;
      target.value = restricted;
      target.setSelectionRange(selectionEnd, selectionEnd);
    }
    this.setText(restricted);
    if (showMaxLengthWarningFlag) {
      const maxLength = this.getProp('maxLength');
      if (maxLength > 0 && restricted && restricted.length < maxLength) {
        this.showMaxLengthWarningFlag = undefined;
      }
    }
    if (!this.isFocus || (!this.lock && valueChangeAction === ValueChangeAction.input && this.isValidInput(restricted))) {
      if (!isNil(wait) && waitType) {
        this.handleChangeWait(restricted);
      } else {
        this.prepareSetValue(restricted);
      }
    }
  }

  restrictInput(value: string): string {
    const { restrict } = this.props;
    if (restrict && !this.lock) {
      const pattern = isRegExp(restrict) ? restrict : new RegExp(`[^${restrict}]+`, 'g');
      return value.replace(pattern, '');
    }
    return value;
  }

  toValueString(value: any): string | undefined {
    if (isArray(value)) {
      return value.join(',');
    }
    return value;
  }

  isValidInput(_input: string): boolean {
    return true;
  }
}

@observer
export default class ObserverTextField extends TextField<TextFieldProps> {
  static defaultProps = TextField.defaultProps;
}
