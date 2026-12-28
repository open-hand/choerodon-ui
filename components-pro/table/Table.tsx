import React, { CSSProperties, MouseEventHandler, ReactElement, ReactNode } from 'react';
import classNames from 'classnames';
import ResizeObserver from 'resize-observer-polyfill';
import raf from 'raf';
import { observer } from 'mobx-react';
import moment, { isMoment } from 'moment';
import pick from 'lodash/pick';
import omit from 'lodash/omit';
import isString from 'lodash/isString';
import isNil from 'lodash/isNil';
import isUndefined from 'lodash/isUndefined';
import noop from 'lodash/noop';
import defer from 'lodash/defer';
import attempt from 'lodash/attempt';
import isFunction from 'lodash/isFunction';
import { action, isArrayLike, runInAction, toJS } from 'mobx';
import {
  BeforeCapture,
  DragDropContext,
  DragDropContextProps,
  DraggableProps,
  DraggableProvided,
  DraggableRubric,
  DraggableStateSnapshot,
  DragStart,
  DroppableProps,
  DroppableStateSnapshot,
  DropResult,
  ResponderProvided,
  DragUpdate,
} from 'react-beautiful-dnd';
import Group from 'choerodon-ui/dataset/data-set/Group';
import { QUERY_CANCELABLE } from 'choerodon-ui/dataset/data-set/DataSet';
import { SortOrder } from 'choerodon-ui/pro/lib/data-set/enum';
import warning from 'choerodon-ui/lib/_util/warning';
import { isCalcSize, isPercentSize, pxToRem, toPx } from 'choerodon-ui/lib/_util/UnitConvertor';
import measureScrollbar from 'choerodon-ui/lib/_util/measureScrollbar';
import KeyCode from 'choerodon-ui/lib/_util/KeyCode';
import ReactResizeObserver from 'choerodon-ui/lib/_util/resizeObserver';
import { DuplicateKeyConfig } from 'choerodon-ui/lib/configure/interface';
import Column, { ColumnProps } from './Column';
import TableRow, { TableRowProps } from './TableRow';
import TableHeaderCell from './TableHeaderCell';
import DataSet, { ValidationErrors, ValidationSelfErrors } from '../data-set/DataSet';
import Record from '../data-set/Record';
import { TransportProps } from '../data-set/Transport';
import TableStore, { CUSTOMIZED_KEY, SELECTION_KEY } from './TableStore';
import TableHeader from './TableHeader';
import autobind from '../_util/autobind';
import Pagination, { PaginationProps } from '../pagination/Pagination';
import Spin, { SpinProps } from '../spin';
import DataSetComponent, { DataSetComponentProps } from '../data-set/DataSetComponent';
import { TableContextProvider } from './TableContext';
import TableWrapper from './TableWrapper';
import Profiler from './Profiler';
import TableTBody, { TableTBodyProps } from './TableTBody';
import ExpandableTableTBody from './ExpandableTableTBody';
import TableFooter from './TableFooter';
import {
  ColumnLock,
  DragColumnAlign,
  GroupType,
  HighLightRowType,
  RowBoxPlacement,
  ScrollPosition,
  SelectionMode,
  TableAutoHeightType,
  TableBoxSizing,
  TableButtonType,
  TableCommandType,
  TableEditMode,
  TableHeightType,
  TableMode,
  TablePaginationPosition,
  TableQueryBarType,
  MultiDragSelectMode,
  SortRangeOption,
} from './enum';
import TableQueryBar from './query-bar';
import ToolBar from './query-bar/TableToolBar';
import FilterBar from './query-bar/TableFilterBar';
import AdvancedQueryBar from './query-bar/TableAdvancedQueryBar';
import ProfessionalBar, { TableProfessionalBarProps } from './query-bar/TableProfessionalBar';
import ComboBar, { TableComboBarProps } from './query-bar/TableComboBar';
import DynamicFilterBar, { TableDynamicFilterBarProps } from './query-bar/TableDynamicFilterBar';
import FilterSelect, { FilterSelectProps } from './query-bar/FilterSelect';
import {
  findCell,
  findIndexedSibling,
  findRow,
  getCellVerticalSize,
  getColumnKey,
  getDateByISOWeek,
  getEditorByColumnAndRecord,
  getHeight,
  getPaginationPosition,
  isCanEdictingRow,
  isDropresult,
  isStickySupport,
  onlyCustomizedColumn,
  isJsonString,
  copyToClipboard,
} from './utils';
import { ButtonProps } from '../button/Button';
import { SelectProps } from '../select/Select';
import TableBody from './TableBody';
import VirtualWrapper from './VirtualWrapper';
import SelectionTips from './SelectionTips';
import { DataSetEvents, DataSetSelection, DataSetStatus, FieldType } from '../data-set/enum';
import { Size } from '../core/enum';
import { HighlightRenderer } from '../field/FormField';
import Field, { LovQueryBatchHook } from '../data-set/Field';
import StickyShadow from './StickyShadow';
import ColumnGroups from './ColumnGroups';
import { getUniqueFieldNames, isSelectCom } from '../data-set/utils';
import lovStore from '../stores/LovCodeStore';
import mergeProps from '../_util/mergeProps';
import ErrorBar from './ErrorBar';
import TableSibling from './TableSibling';
import message from '../message';
import ClipboardBar from './ClipboardBar';
import { $l } from '../locale-context';
import { getDateFormatByField } from '../field/utils';
import TableSummaryBar from './TableSummaryBar';

export type TableGroup = {
  name: string;
  type: GroupType;
  hidden?: boolean;
  parentField?: string;
  columnProps?: ColumnProps;
}

export type TableButtonProps = ButtonProps & { afterClick?: MouseEventHandler<any>; children?: ReactNode };

/**
 * 表头汇总栏hook
 */
export type SummaryBarHook = (props: SummaryBarProps) => { label: ReactNode | string; value: ReactNode | string };

export type Buttons =
  | TableButtonType
  | [TableButtonType, TableButtonProps]
  | ReactElement<TableButtonProps>;

export type Suffixes =
  | 'filter'
  | ReactElement
  | ((props: { queryDataSet?: DataSet; dataSet: DataSet }) => ReactElement);

export type SummaryBar =
  | string
  | SummaryBarHook;

export interface SummaryBarProps {
  dataSet: DataSet;
  summaryFieldsLimit: number;
  summaryBarFieldWidth?: number;
}

export interface TableQueryBarBaseProps {
  dataSet: DataSet;
  queryDataSet?: DataSet;
  buttons: ReactElement<ButtonProps>[];
  queryFields: ReactElement<any>[];
}

export interface TableQueryBarCustomProps {
  queryFieldsLimit: number;
  buttonsLimit?: number;
  summaryFieldsLimit: number;
  pagination?: ReactElement<PaginationProps>;
  summaryBar?: ReactElement<any>;
  onBeforeQuery?: () => (Promise<boolean | void> | boolean | void);
  onQuery?: () => void;
  onReset?: (type?: 'clear') => void;
  autoQueryAfterReset?: boolean;
  editable: boolean;
  summaryBarConfigProps?: SummaryBarConfigProps;
}

export interface ScrollInfo {
  start: number;
  end: number;
  groups: Group[];
}

export interface TableQueryBarHookProps extends TableQueryBarBaseProps, TableQueryBarCustomProps {
}

export interface expandedRowRendererProps {
  dataSet: DataSet;
  record: Record;
}

export interface expandIconProps {
  prefixCls?: string;
  expanded: boolean;
  onExpand: Function;
  record: Record;
  expandable?: boolean;
  needIndentSpaced: boolean;
}

export interface onRowProps {
  dataSet: DataSet;
  record: Record;
  index: number;
  expandedRow: boolean;
}

// onColumnResize
export interface onColumnResizeProps {
  column: ColumnProps;
  width: number;
  index: number;
}

export type TableQueryBarHookCustomProps =
  Omit<object, keyof TableQueryBarBaseProps>
  & TableQueryBarCustomProps
  & TableComboBarProps
  & TableProfessionalBarProps
  & TableDynamicFilterBarProps
  & FilterSelectProps;
export type TableQueryBarHook = (props: TableQueryBarHookProps & TableQueryBarHookCustomProps) => ReactNode;
export type Commands =
  | TableCommandType
  | [TableCommandType, TableButtonProps]
  | ReactElement<TableButtonProps>;

export interface TablePaginationConfig extends PaginationProps {
  position?: TablePaginationPosition;
}

export type SpinIndicator = ReactElement<any>;

export interface TableSpinConfig extends SpinProps {
  spinning?: boolean;
  indicator?: SpinIndicator;
}

export interface DynamicFilterBarConfig {
  searchCode?: string; // 由 table props  searchCode 替换，后期废弃
  searchText?: string;
  suffixes?: Suffixes[];
  prefixes?: React.ReactElement<any>[];
  tableFilterAdapter?: TransportProps;
}

export interface ComboFilterBarConfig {
  searchId?: number;
  searchText?: string;
  filterCallback?: (searchId: string) => void;
  filterSave?: boolean; // 是否出现保存按钮
  filterSaveCallback?: (object) => void;
  suffixes?: Suffixes[];
  filterOptionRenderer?: (searchId, searchIcon, text) => ReactNode;
  tableFilterAdapter?: TransportProps;
}

export interface Instance {
  tbody: React.ReactElement | HTMLElement;
  headtr: React.ReactElement | HTMLElement;
}

/**
 * DraggableRubric 可以获取拖动起来item的index和id从列表获取信息
 */
export interface DragTableHeaderCellProps {
  rubric: DraggableRubric;
  snapshot: DraggableStateSnapshot;
  provided: DraggableProvided;
}

export interface DragTableRowProps extends TableRowProps {
  rubric: DraggableRubric;
}

export interface RowRenderIcon {
  record: Record;
}

export interface ColumnRenderIcon {
  column: ColumnProps;
  dataSet: DataSet;
  snapshot?: DraggableStateSnapshot;
}

export interface RowDraggableProps extends Omit<DraggableProps, 'isDragDisabled'> {
  isDragDisabled?: boolean | ((record?: Record) => boolean);
}

export interface DragRender {
  droppableProps?: DroppableProps;
  draggableProps?: RowDraggableProps;
  renderClone?: ((dragRenderProps: DragTableRowProps | DragTableHeaderCellProps) => ReactElement<any>);
  renderIcon?: ((rowRenderIcon: RowRenderIcon | ColumnRenderIcon) => ReactElement<any>);
}

export interface TableCustomized {
  columns: { [key: string]: ColumnProps };
  heightType?: TableHeightType;
  height?: number;
  pageSize?: number | string;
  heightDiff?: number;
  aggregation?: boolean;
  size?: Size;
  parityRow?: boolean;
  aggregationExpandType?: 'cell' | 'row' | 'column';
  id?: string; // Board 列表视图id
  viewName?: string; // Board 列表视图名称
  defaultFlag?: number; // Board 列表视图标识
}

export interface Clipboard {
  paste?: boolean;
  copy?: boolean;
  hiddenTip?: boolean;
  description?: string | ReactNode;
  arrangeCalc?: boolean | ((arrangeValue: ArrangeValue) => ReactNode);
  tipCallback?: (type: string, success: boolean) => void;
  onlyTemplateHeader?: boolean;
  keepEmptyLines?: boolean;
}

export interface ArrangeValue {
  count: number;
  avg: number;
  sum: number;
  max: number;
  min: number;
}

export type TableFilterBarButtonIconItem = {
  saveIconType?: string | boolean;
  saveAsIconType?: string | boolean;
  resetIconType?: string | boolean;
}
export type TableFilterBarButtonIcon = undefined | boolean | TableFilterBarButtonIconItem;

export type CombineSortConfig = {
  /** 组合排序入口的文案，不设置时只显示图标。 */
  buttonText?: ReactNode;
  /** 组合排序入口的按钮属性，不覆盖点击逻辑。 */
  buttonProps?: Omit<ButtonProps, 'children' | 'onClick'>;
  /**
   * 当前页排序(前端排序)
   */
  currentDataSort?: boolean | ((props: { dataSet: DataSet, sortInfo: Map<string, SortOrder> }) => void) | { show?: boolean; enable?: boolean; customFn?: (props: { dataSet: DataSet, sortInfo: Map<string, SortOrder> }) => void };
  /**
   * 所有页排序(后端排序)
   */
  allDataSort?: boolean | { show?: boolean; enable?: boolean};
  /**
   * 是否显示排序选项, 可设置默认选项
   * @deprecated
   */
  showSortOption?: boolean | SortRangeOption;
};

export type SummaryBarConfigProps = {
  placement?: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';
  separator?: ReactNode;
  groupStyle?: CSSProperties;
  moreStyle?: CSSProperties;
  useColon?: boolean;
  labelStyle?: CSSProperties;
};

let _instance;
// 构造一个单例table来防止body下不能有table元素的报错
export const instance = (wrapperClassName: string | undefined, prefixCls?: string): Instance => {
  // Using a table as the portal so that we do not get react
  // warnings when mounting a tr element
  const _tableContain = (): Instance => {
    const table: HTMLElement = document.createElement('table');
    if (wrapperClassName) {
      table.className = wrapperClassName;
    }
    const thead: HTMLElement = document.createElement('thead');
    thead.className = `${prefixCls}-thead`;
    table.appendChild(thead);

    const headtr: HTMLElement = document.createElement('tr');
    thead.appendChild(headtr);
    const tbody: HTMLElement = document.createElement('tbody');

    tbody.className = `${prefixCls}-tbody`;
    table.appendChild(tbody);
    if (!document.body) {
      throw new Error('document.body required a body to append');
    }
    document.body.appendChild(table);
    return {
      tbody,
      headtr,
    };
  };
  if (_instance) {
    return _instance;
  }
  return _instance = _tableContain();
};

export interface TableProps extends DataSetComponentProps {
  columns?: ColumnProps[] | undefined;
  children?: ReactNode;
  /**
   * 表头
   */
  header?: ReactNode | ((records: Record[]) => ReactNode);
  /**
   * 是否显示表头
   */
  showHeader?: boolean;
  /**
   * 表脚
   */
  footer?: ReactNode | ((records: Record[]) => ReactNode);
  /**
   * 是否显示边框
   * @default true
   */
  border?: boolean;
  /**
   * 单元格编辑器边框
   */
  columnEditorBorder?: boolean;
  /**
   * 数据源
   */
  dataSet: DataSet;
  /**
   * 选择记录的模式
   */
  selectionMode?: SelectionMode;
  /**
   * 行选择框位置
   */
  rowBoxPlacement?: RowBoxPlacement | number;
  /**
   * 选择框列属性
   */
  selectionColumnProps?: ColumnProps;
  /**
   * 在其他模式下是不是要是要rowbox
   */
  alwaysShowRowBox?: boolean;
  /**
   * 显示选择提示
   */
  showSelectionTips?: boolean;
  /**
   * 显示缓存提示， 优先级高于 showSelectionTips
   */
  showCachedTips?: boolean;
  /**
   * 显示缓存选中记录的按钮
   */
  showSelectionCachedButton?: boolean;
  /**
   * 显示缓存选中记录
   */
  showCachedSelection?: boolean;
  /**
   * 显示缓存选中记录变化
   */
  onShowCachedSelectionChange?: (showCachedSelection: boolean) => void;
  /**
   * 显示切换跨页全选按钮
   */
  showAllPageSelectionButton?: boolean;
  /**
   * 设置行属性
   * @param {onRowProps} props
   * @return {Object} 行属性
   */
  onRow?: (props: onRowProps) => object;
  /**
   * @deprecated
   * 请使用 onRow
   */
  rowRenderer?: (record: Record, index: number) => object;
  /**
   * 功能按钮
   * 可选值：`add` `delete` `remove` `save` `query` `reset` `expandAll` `collapseAll` `export` 或 自定义按钮
   * 给内置按钮加属性：buttons={[['add', { color: 'red' }], ...]}
   */
  buttons?: Buttons[];
  /**
   * 头部显示的功能按钮数量，超出限制的查询字段放入更多
   */
  buttonsLimit?: number;
  /**
   * 将表头与按钮组显示在同一行
   */
  headerAndButtonsInOneLine?: boolean;
  /**
   * 自定义查询字段组件
   * @example
   * { age: <NumberField /> }
   *
   * 默认会根据queryDataSet中定义的field类型自动匹配组件， 匹配类型如下
   * lovCode => Lov
   * lookupCode => Select
   * type:number => NumberField
   * type:date => DatePicker
   * type:dateTime => DatePicker[mode=dateTime]
   * type:week => DatePicker[mode=week]
   * type:quarter => DatePicker[mode=quarter]
   * default => TextField
   */
  queryFields?: { [key: string]: ReactElement<any> };
  /**
   * 头部显示的查询字段的数量，超出限制的查询字段放入弹出窗口
   * @default 1
   */
  queryFieldsLimit?: number | undefined;
  /**
   * 显示查询条
   * 可选值: `advancedBar` `normal` `bar` `none` `professionalBar` `filterBar` `comboBar`
   * @default 'normal'
   */
  queryBar?: TableQueryBarType | TableQueryBarHook | undefined;
  /**
   * 查询条自定义参数
   */
  queryBarProps?: Partial<TableQueryBarHookCustomProps>;
  /**
   * 显示汇总条
   * @default undefined
   */
  summaryBar?: SummaryBar[];
  /**
   * 头部显示的汇总字段的数量，超出限制的查询字段放入弹出窗口
   * @default 3
   */
  summaryFieldsLimit?: number;
  /**
   * 头部显示的汇总字段单个宽度
   * @default 170
   */
  summaryBarFieldWidth?: number;
  /**
   * 是否使用拖拽选择
   * @default false
   */
  useMouseBatchChoose?: boolean;
  /**
   * @deprecated
   * 请使用 queryBar="none"
   */
  showQueryBar?: boolean;
  /**
   * 行高
   * @default 30
   */
  rowHeight?: number | 'auto' | ((props: { size: Size }) => 'auto' | number);
  /**
   * 头行高
   * @default rowHeight
   */
  headerRowHeight?: number | 'auto' | ((props: { size: Size }) => 'auto' | number);
  /**
   * 脚行高
   * @default rowHeight
   */
  footerRowHeight?: number | 'auto' | ((props: { size: Size }) => 'auto' | number);
  /**
   * 默认行是否展开，当dataSet没有设置expandField时才有效
   * @default false;
   */
  defaultRowExpanded?: boolean;
  /**
   * 通过点击行来展开子行
   */
  expandRowByClick?: boolean;
  /**
   * 展开行渲染器
   */
  expandedRowRenderer?: (props: expandedRowRendererProps) => ReactNode;
  /**
   * 自定义展开图标
   */
  expandIcon?: (props: expandIconProps) => ReactNode;
  /**
   * 展开图标是否单独单元格展示
   */
  expandIconAsCell?: boolean;
  /**
   * 展开图标所在列索引
   */
  expandIconColumnIndex?: number;
  /**
   * 展示树形数据时，每层缩进的宽度
   */
  indentSize?: number;
  /**
   * 数据过滤
   * 返回值 true - 显示 false - 不显示
   * @param {Record} record 记录
   * @return {boolean}
   */
  filter?: (record: Record) => boolean;
  /**
   * 树形数据过滤, 优先级高于filter
   * 返回值 true - 显示 false - 不显示
   * @param {Record} record 记录
   * @return {boolean}
   */
  treeFilter?: (record: Record) => boolean;
  /**
   * 表格展示的模式
   * tree需要配合dataSet的`idField`和`parentField`来展示
   * 可选值: `list` `tree`
   */
  mode?: TableMode;
  /**
   * 表格编辑的模式
   * 可选值: `cell` `inline`
   * @default cell
   */
  editMode?: TableEditMode;
  /**
   * queryBar为bar时，直接输入的过滤条件的字段名
   */
  filterBarFieldName?: string;
  /**
   * queryBar为bar时输入框的占位符
   */
  filterBarPlaceholder?: string;
  /**
   * 分页导航条属性
   */
  pagination?: TablePaginationConfig | false;
  /**
   * 高亮行
   */
  highLightRow?: boolean | HighLightRowType;
  /**
   * 勾选高亮行
   */
  selectedHighLightRow?: boolean;
  /**
   * 奇偶行
   */
  parityRow?: boolean;
  /**
   * 可调整列宽，如果表格横向有缩放样式，需要传入 { xZoom: [缩放倍数] } 矫正缩放引起的计算误差
   */
  columnResizable?: boolean | { xZoom: number };
  /**
   * 可调整列显示
   */
  columnHideable?: boolean;
  /**
   * 可编辑列标题
   */
  columnTitleEditable?: boolean;
  /**
   * 是否让列宽撑满表格
   * @default true
   */
  fullColumnWidth?: boolean;
  /**
   * 可设置高度
   */
  heightChangeable?: boolean;
  /**
   * 可设置分页
   */
  pageSizeChangeable?: boolean;
  /**
   * 显示原始值
   */
  pristine?: boolean;
  /**
   * 点击展开图标时触发
   */
  onExpand?: (expanded: boolean, record: Record) => void;
  /**
   * 列宽改变时触发
   */
  onColumnResize?: (props: onColumnResizeProps) => void;
  /**
   * 加载条属性
   */
  spin?: TableSpinConfig | false;
  /**
   * 虚拟滚动
   */
  virtual?: boolean;
  /**
   * 虚拟单元格
   */
  virtualCell?: boolean;
  /**
   * 虚拟滚动是否显示加载
   */
  virtualSpin?: boolean;
  /**
  * 开启虚拟滚动列缓冲区
  */
  columnBuffer?: number;
  /**
  * 开启虚拟滚动列阈值
  */
  columnThreshold?: number;
  /**
  * 表格剪贴板属性
  */
  clipboard?: Clipboard;
  /**
   * 是否开启自适应高度
   */
  autoHeight?: boolean | { type: TableAutoHeightType; diff: number };
  /**
   * 是否开启自适应宽度
   */
  autoWidth?: boolean;
  /**
   * @deprecated
   */
  autoMaxWidth?: boolean;
  /**
   * 是否单独处理column footer
   */
  autoFootHeight?: boolean;
  /**
   * 设置drag框体位置
   */
  dragColumnAlign?: DragColumnAlign;
  /**
   * 开启列拖拽
   */
  columnDraggable?: boolean;
  /**
   * 开启行拖拽; multiDrag 支持多行拖拽选中记录(树形不支持多拖)
   */
  rowDraggable?: boolean | 'multiDrag';
  /**
   * 多行拖拽时，多选记录的方式: keyboard: ctrl + 点击; checkbox: 使用表格勾选框勾选
   */
  multiDragSelectMode?: MultiDragSelectMode;
  /**
   * 拖拽触发事件
   */
  onDragEnd?: (dataSet: DataSet, columns: ColumnProps[], resultDrag: DropResult, provided: ResponderProvided) => void;
  /**
   * 拖拽触发事件位置切换前回调
   */
  onDragEndBefore?: (dataSet: DataSet, columns: ColumnProps[], resultDrag: DropResult, provided: ResponderProvided, recordIndexFromTo: [number?, number?]) => DropResult | boolean | void;
  /**
   * DragDropContext
   */
  dragDropContextProps?: DragDropContextProps;
  /**
   * 渲染列拖拽
   */
  columnsDragRender?: DragRender;
  /**
   * 渲染行拖拽
   */
  rowDragRender?: DragRender;
  /**
   * 是否开启回车跳转下一行编辑
   */
  editorNextKeyEnterDown?: boolean;
  /**
   * 是否开启关闭快捷键（只关闭新加组合快捷键）
   */
  keyboard?: boolean;
  /**
   * @deprecated
   * 筛选条属性配置 使用 queryBarProps.dynamicFilterBar
   */
  dynamicFilterBar?: DynamicFilterBarConfig;
  /**
   * 异步树
   */
  treeAsync?: boolean;
  /**
   * 树节点展开时，加载数据钩子
   */
  treeLoadData?: ({ record, dataSet }) => Promise<any>;
  /**
   * 树形结构下queryBar触发查询,自动展开树形结构
   */
  treeQueryExpanded?: boolean;
  /**
   * 显示行号
   */
  rowNumber?: boolean | ((props: { record?: Record | null; dataSet?: DataSet | null; text: string; pathNumbers: number[] }) => ReactNode);
  /**
   * 个性化编码
   */
  customizedCode?: string;
  /**
   * 是否显示个性化设置入口按钮
   */
  customizable?: boolean | undefined;
  /**
   * 个性化加载回调函数
   */
  onCustomizedLoad?: (TableCustomized) => Promise<any>;
  /**
   * Board 列表视图个性化配置
   */
  boardCustomized?: any;
  /**
   * @deprecated
   * 同 columnDraggable
   */
  dragColumn?: boolean;
  /**
   * @deprecated
   * 同 rowDraggable
   */
  dragRow?: boolean;
  /**
   * 客户端导出一次查询数量配置
   */
  clientExportQuantity?: number;
  /**
   * @deprecated
   * 可以修改由于样式导致的虚拟高度和rowHeight不一致
   */
  virtualRowHeight?: number;
  /**
   * 摘要
   */
  summary?: string;
  /**
   * 聚合视图
   */
  aggregation?: boolean;
  /**
   * 聚合视图切换钩子
   */
  onAggregationChange?: (aggregation: boolean) => void;
  /**
   * 高亮渲染器
   */
  cellHighlightRenderer?: HighlightRenderer;
  /**
   * 勾选框渲染器
   */
  selectionBoxRenderer?: ({ record, element }: { record: Record; element: ReactNode }) => ReactNode;
  /**
   * 是否显示临时移除的行
   */
  showRemovedRow?: boolean;
  /**
   * 动态筛选条编码
   */
  searchCode?: string;
  /**
   * 分组
   */
  groups?: TableGroup[];
  /**
   * 横向滚动事件
   */
  onScrollLeft?: (left: number, getScrollInfo: () => ScrollInfo) => void;
  /**
   * 纵向滚动事件
   */
  onScrollTop?: (top: number, getScrollInfo: () => ScrollInfo) => void;
  /**
   * 表格体是否可展开
   */
  bodyExpandable?: boolean;
  /**
   * 默认表格体是否展开
   */
  defaultBodyExpanded?: boolean;
  /**
   * 表格体是否展开
   */
  bodyExpanded?: boolean;
  /**
   * 表格体展开变更事件
   */
  onBodyExpand?: (expanded: boolean) => void;
  /**
   * 自定义渲染数据为空的状态
   */
  renderEmpty?: () => ReactNode;
  /**
   * 校验失败自动定位
   */
  autoValidationLocate?: boolean;
  /**
   * 样式高度影响的范围，默认 content， 如果指定为 wrapper, 样式的高度会包括表格前后内容的高度， 且该高度发生变化会自动调整表格高度
   */
  boxSizing?: TableBoxSizing;
  /**
   * 是否自定义 DragDropContenxt，配合 rowDraggable 属性一起使用。开启后，使用 react-beautiful-dnd 的 DragDropContenxt 可以实现表格与表格之间的拖拽
   */
  customDragDropContenxt?: boolean;
  rowNumberColumnProps?: ColumnProps | ((defaultProps: ColumnProps) => ColumnProps);
  /**
   * 动态筛选条按钮icon
   */
  tableFilterBarButtonIcon?: TableFilterBarButtonIcon;
  /**
   * 前端组合过滤
   */
  combineColumnFilter?: boolean;
  /**
   * 组合排序配置
   */
  combineSortConfig?: CombineSortConfig;
  /**
   * 是否保存和加载组合排序个性化，仅为 true 时开启
   */
  combineSortCustomized?: boolean;
  /**
   * 表格体内新增输入行按钮, 数据为空时代替 renderEmpty; 设置 pristine 时, 此属性无效
   */
  addNewButton?: boolean;
  /**
   * 汇总条配置
   */
  summaryBarConfigProps?: SummaryBarConfigProps;
  /**
   * 个性化列的自定义列属性, 设置时需要注意: 个性化列仅有header部分, 仅有部分属性生效
   */
  customizedColumnProps?: ColumnProps | ((defaultProps: ColumnProps) => ColumnProps);
  /**
   * 重复主键(primaryKey)处理的配置对象；也可通过全局 `duplicateKey` hook 按组件名配置
   */
  duplicateKey?: DuplicateKeyConfig;
}

/**
 * Lov批量查询任务
 */
interface LovBatchTask {
  record: Record;
  name: string;
  field: Field;
  textField: string | undefined;
  valueField: string | undefined;
  param: object | undefined;
  isMultiple: boolean;
  texts: string[];
  hook: LovQueryBatchHook;
  getComboValue: (text: string) => object | null;
  columnRenderer?: any;
}

@observer
export default class Table extends DataSetComponent<TableProps> {
  static displayName = 'Table';

  static Column = Column;

  static FilterBar = FilterBar;

  static AdvancedQueryBar = AdvancedQueryBar;

  static ProfessionalBar = ProfessionalBar;

  static ComboBar = ComboBar;

  static DynamicFilterBar = DynamicFilterBar;

  static FilterSelect = FilterSelect;

  static ToolBar = ToolBar;

  static TableRow = TableRow;

  static TableHeaderCell = TableHeaderCell;

  static defaultProps = {
    suffixCls: 'table',
    tabIndex: 0,
    selectionMode: SelectionMode.rowbox,
    rowBoxPlacement: RowBoxPlacement.start,
    queryFields: {},
    defaultRowExpanded: false,
    expandRowByClick: false,
    indentSize: 15,
    summaryFieldsLimit: 3,
    summaryBarFieldWidth: 170,
    filterBarFieldName: 'params',
    virtualSpin: false,
    autoHeight: false,
    autoMaxWidth: true,
    autoFootHeight: false,
    clientExportQuantity: 100,
    showSelectionCachedButton: true,
    showHeader: true,
    fullColumnWidth: true,
    multiDragSelectMode: MultiDragSelectMode.keyboard,
    combineColumnFilter: true,
  };

  tableStore: TableStore = new TableStore(this);

  nextFrameActionId?: number;

  scrollId?: number;

  resizeLine: HTMLDivElement | null;

  rangeBorder: HTMLDivElement | null;

  expandBorder: HTMLDivElement | null;

  tableHeadWrap: HTMLDivElement | null;

  tableBodyWrap: HTMLDivElement | null;

  tableFootWrap: HTMLDivElement | null;

  tableContentWrap: HTMLDivElement | null;

  fixedColumnsBodyLeft: HTMLDivElement | null;

  fixedColumnsBodyRight: HTMLDivElement | null;

  lastScrollLeft: number;

  lastScrollTop: number;

  wrapperWidth: number[] = [];

  wrapperWidthTimer?: number;

  resizeObserver?: ResizeObserver;

  wrapperResizeObserver?: ResizeObserver;

  get currentRow(): HTMLTableRowElement | null {
    const { prefixCls, element } = this;
    return element ? element.querySelector(
      `.${prefixCls}-row-current`,
    ) as HTMLTableRowElement | null : null;
  }

  get firstRow(): HTMLTableRowElement | null {
    const { prefixCls, element } = this;
    return element ? element.querySelector(
      `.${prefixCls}-row:first-child`,
    ) as HTMLTableRowElement | null : null;
  }

  get lastRow(): HTMLTableRowElement | null {
    const { prefixCls, element } = this;
    return element ? element.querySelector(
      `.${prefixCls}-row:last-child`,
    ) as HTMLTableRowElement | null : null;
  }

  get showBottomSummaryBar(): boolean {
    const {
      props: {
        summaryBar,
        summaryBarConfigProps = {},
      },
      tableStore: { queryBar },
    } = this;
    const defaultPlacement = queryBar === 'professionalBar' ? 'topLeft' : 'topRight';
    const { placement = defaultPlacement } = summaryBarConfigProps;
    return !!(summaryBar && ['bottomLeft', 'bottomRight'].includes(placement));
  }

  @autobind
  saveResizeRef(node: HTMLDivElement | null) {
    this.resizeLine = node;
  }

  @autobind
  saveContentRef(node) {
    this.tableContentWrap = node;
  }

  @autobind
  saveRangeBorderRef(node: HTMLDivElement | null) {
    this.rangeBorder = node;
  }

  @autobind
  saveExpandBorderRef(node: HTMLDivElement | null) {
    this.expandBorder = node;
  }

  useFocusedClassName() {
    return false;
  }

  setCode(props) {
    const { customizedCode } = props;
    if (customizedCode) {
      this.code = customizedCode;
    } else {
      super.setCode(props);
    }
  }

  @autobind
  @action
  handleResize(width?: number) {
    const { element, tableStore, wrapperWidth } = this;
    if (element && !element.offsetParent) {
      tableStore.styledHidden = true;
      return;
    }
    const wasStyledHidden = tableStore.styledHidden;
    if (wasStyledHidden) {
      tableStore.styledHidden = false;
    }
    if (width !== undefined) {
      const duplicate = wrapperWidth.includes(width);
      wrapperWidth.unshift(width);
      window.clearTimeout(this.wrapperWidthTimer);
      this.wrapperWidthTimer = window.setTimeout(() => {
        wrapperWidth.pop();
      }, 500);
      if (wrapperWidth.length > 2) {
        wrapperWidth.pop();
      }
      if (duplicate && !wasStyledHidden) {
        return;
      }
    }
    if (!tableStore.hidden) {
      this.syncSizeInFrame(width);
    }
  }

  @autobind
  handleWindowResize() {
    this.handleResize();
  }

  clearClipboard() {
    const { tableStore } = this;
    if (tableStore.startChooseCell && tableStore.endChooseCell && this.rangeBorder) {
      this.rangeBorder.style.display = 'none';
      runInAction(() => {
        tableStore.startChooseCell = null;
        tableStore.endChooseCell = null;
      })
    }
  }

  @autobind
  @action
  handleDataSetLoad() {
    const { tableStore } = this;
    if (tableStore.performanceEnabled) {
      tableStore.performanceOn = true;
    }
    this.setScrollTop(0);
    raf(() => {
      const { tableBodyWrap } = this;
      const scrollLeft = tableBodyWrap ? tableBodyWrap.scrollLeft : 0;
      if (scrollLeft === this.lastScrollLeft) {
        // 数据加载后，横向滚动范围可能变化，但滚动位置不变。
        this.setScrollPositionClassName();
      } else {
        this.setScrollLeft(scrollLeft);
      }
    });
    this.initDefaultExpandedRows();
    this.clearClipboard();
  }

  @autobind
  handleDataSetCreate({ record, dataSet }) {
    const { tableStore } = this;
    this.initDefaultExpandedRows(record);
    if (tableStore.inlineEdit) {
      if (tableStore.currentEditRecord) {
        tableStore.currentEditRecord.reset();
        dataSet.remove(record);
      } else {
        tableStore.currentEditRecord = record;
      }
    }
    this.clearClipboard();
  }

  @autobind
  handleDataSetReset({ record, dataSet }) {
    if (record) {
      const errors = dataSet.getAllValidationErrors();
      this.bubbleValidationReport(errors.dataSet.length > 0 || errors.records.length > 0);
    } else {
      this.bubbleValidationReport(false);
    }
    this.clearClipboard();
  }

  @autobind
  handleDataSetRemove({ records, dataSet }) {
    if (records) {
      const errors = dataSet.getAllValidationErrors();
      this.bubbleValidationReport(errors.dataSet.length > 0 || errors.records.length > 0);
    }
    this.clearClipboard();
  }

  @autobind
  handleDataSetValidateSelf(props: { valid: boolean; dataSet: DataSet; errors: ValidationSelfErrors[]; noLocate?: boolean }) {
    const { dataSet } = props;
    const errors = dataSet.getAllValidationErrors();
    this.bubbleValidationReport(errors.dataSet.length > 0 || errors.records.length > 0);
  }

  @autobind
  handleDataSetValidate(props: { valid: boolean; dataSet: DataSet; errors: ValidationErrors[]; noLocate?: boolean }) {
    const { valid, dataSet, errors: validationErrors, noLocate } = props;
    const { autoValidationLocate } = this.props;
    const errors = dataSet.getAllValidationErrors();
    this.bubbleValidationReport(errors.dataSet.length > 0 || errors.records.length > 0);
    if (autoValidationLocate !== false && !noLocate && !valid) {
      const { tableStore } = this;
      const [firstInvalidRecord] = validationErrors;
      if (firstInvalidRecord) {
        const { errors, record } = firstInvalidRecord;
        if (errors.length) {
          if (!tableStore.showCachedSelection) {
            if (dataSet.cachedRecords.includes(record)) {
              runInAction(() => {
                tableStore.showCachedSelection = true;
              });
            }
          }
          const [{ field: { name } }] = errors;
          if (tableStore.virtual && !findRow(tableStore, record)) {
            const { tableBodyWrap } = this;
            if (tableBodyWrap) {
              const { rowMetaData } = tableStore;
              if (rowMetaData) {
                const metaData = rowMetaData.find(m => m.record === record);
                if (metaData) {
                  tableBodyWrap.scrollTop = metaData.offset;
                }
              } else {
                tableBodyWrap.scrollTop = record.index * tableStore.virtualRowHeight;
              }
            }
          }
          raf(() => {
            const cell = findCell(tableStore, name, undefined, record);
            if (cell) {
              cell.focus();
            }
          });
        }
      }
    }
  }

  @autobind
  handleKeyDownCapture(e: React.KeyboardEvent<HTMLElement>) {
    const { tableStore, props: { onKeyDownCapture, onKeyDown } } = this;
    onKeyDownCapture?.(e);
    const { keyboard, editing, editors, dataSet, currentEditRecord, columnGroups } = tableStore;
    const { keyCode, target, ctrlKey, altKey, shiftKey, metaKey } = e;
    if (this.disabled || !keyboard || !editing || !ctrlKey || altKey || shiftKey || metaKey ||
      e.isDefaultPrevented() || e.isPropagationStopped() ||
      ![KeyCode.UP, KeyCode.DOWN, KeyCode.LEFT, KeyCode.RIGHT].includes(keyCode) ||
      !(target instanceof HTMLElement) || !e.currentTarget.contains(target)) {
      return;
    }
    const sourceEditor = Array.from(editors.values()).find(({ wrap }) => wrap && wrap.contains(target));
    const record = currentEditRecord || dataSet.current;
    if (!sourceEditor || !record) {
      return;
    }

    // 在编辑器处理方向键之前拦截，避免同时触发数字步进等行为。
    e.preventDefault();
    e.stopPropagation();
    const { column } = sourceEditor.props;
    const direction = keyCode === KeyCode.UP || keyCode === KeyCode.LEFT ? -1 : 1;
    const findEditorCell = (key: React.Key, lock: ColumnProps['lock'], targetRecord: Record) => {
      const cell = findCell(tableStore, key, lock, targetRecord);
      return cell?.tabIndex === 0 ? cell : undefined;
    };
    let cell: ReturnType<typeof findCell>;
    if (keyCode === KeyCode.LEFT || keyCode === KeyCode.RIGHT) {
      const { leafs } = columnGroups;
      const columnIndex = leafs.findIndex(({ column: leafColumn }) => leafColumn === column);
      if (columnIndex !== -1) {
        for (let index = columnIndex + direction; index >= 0 && index < leafs.length && !cell; index += direction) {
          const { key, column: { lock } } = leafs[index];
          cell = findEditorCell(key, lock, record);
        }
      }
    } else if (!currentEditRecord && sourceEditor.cellNode) {
      const row = sourceEditor.cellNode.closest('tr');
      const sibling = direction < 0 ? 'previousElementSibling' : 'nextElementSibling';
      let nextRow = row?.[sibling];
      while (nextRow && !cell) {
        if (nextRow instanceof HTMLTableRowElement && !nextRow.hidden && isCanEdictingRow(nextRow)) {
          const { index } = nextRow.dataset;
          const targetRecord = index && dataSet.findRecordById(index);
          if (targetRecord) {
            cell = findEditorCell(getColumnKey(column), column.lock, targetRecord);
          }
        }
        nextRow = nextRow[sibling];
      }
    }
    if (cell) {
      sourceEditor.blur();
      if (!currentEditRecord && sourceEditor.cellNode) {
        sourceEditor.hideEditor();
      }
      cell.focus();
    }
    onKeyDown?.(e);
  }

  @autobind
  handleKeyDown(e) {
    const { tableStore, props: { clipboard } } = this;
    const { keyboard } = tableStore;
    const ctrlKey = e.ctrlKey || e.metaKey;
    if (!tableStore.editing) {
      try {
        const { dataSet } = this.props;
        const altKey = e.altKey;
        const shiftKey = e.shiftKey;
        const target = e.target as HTMLElement | null;
        const isTextEditingTarget =
          !!target &&
          e.currentTarget.contains(target) &&
          (
            target.closest('input, textarea, [contenteditable="true"]') ||
            target.getAttribute('role') === 'textbox'
          );
        switch (e.keyCode) {
          case KeyCode.UP:
            if (shiftKey && keyboard) {
              this.handleKeyDownUpShift(e);
            } else {
              this.handleKeyDownUp(e, isTextEditingTarget);
            }
            break;
          case KeyCode.DOWN:
            if (shiftKey && keyboard) {
              this.handleKeyDownDownShift(e);
            } else {
              this.handleKeyDownDown(e, isTextEditingTarget);
            }
            break;
          case KeyCode.RIGHT:
            this.handleKeyDownRight(e, isTextEditingTarget);
            break;
          case KeyCode.LEFT:
            this.handleKeyDownLeft(e, isTextEditingTarget);
            break;
          case KeyCode.PAGE_UP:
            e.preventDefault();
            dataSet.prePage();
            break;
          case KeyCode.PAGE_DOWN:
            e.preventDefault();
            dataSet.nextPage();
            break;
          case KeyCode.HOME:
            this.handleKeyDownHome(e);
            break;
          case KeyCode.END:
            this.handleKeyDownEnd(e);
            break;
          case KeyCode.S:
            if (ctrlKey === true && keyboard) this.handleKeyDownCTRLS(e);
            break;
          case KeyCode.N:
            if (altKey === true && keyboard) this.handleKeyDownCTRLN(e);
            break;
          case KeyCode.D:
            if (ctrlKey === true && keyboard) this.handleKeyDownCTRLD(e);
            break;
          case KeyCode.DELETE:
            if (altKey === true && keyboard) this.handleKeyDownCTRLDELETE(e);
            break;
          default:
        }
      } catch (error) {
        warning(false, error.message);
      }
    }
    if (clipboard && clipboard.copy && ctrlKey && e.keyCode === KeyCode.C) {
      this.handleCopyChoose();
    }
    const { onKeyDown = noop } = this.props;
    onKeyDown(e);
  }

  @autobind
  handlePasteCapture(e: React.ClipboardEvent<HTMLElement>) {
    const { clipboard, currentEditorName, currentEditRecord } = this.tableStore;
    if (!clipboard?.paste || (!currentEditorName && !currentEditRecord)) return;

    const text = e.clipboardData.getData('text/plain');
    const target = e.target;
    if (!text.includes('\t') && !/[\r\n]/.test(text) &&
      (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
      const { selectionStart, selectionEnd, value } = target;
      if (selectionStart !== null && selectionEnd !== null &&
        !(selectionStart === 0 && selectionEnd === value.length && value.length > 0)) {
        return;
      }
    }

    e.preventDefault();
    this.handlePasteChoose(text);
  }

  @autobind
  handleMouseDown(e) {
    const {
      disabled,
      props: {
        multiDragSelectMode,
        onMouseDown = noop,
      },
      tableStore: {
        rowDraggable,
      },
    } = this;

    if (
      multiDragSelectMode === MultiDragSelectMode.keyboard && rowDraggable === 'multiDrag' &&
      e.shiftKey && window.getSelection
    ) {
      window.getSelection()?.removeAllRanges();
    }

    if (!disabled) {
      onMouseDown(e);
    }
  }

  focusRow(row: HTMLTableRowElement | null): Record | void {
    if (row) {
      const { index } = row.dataset;
      if (index) {
        const { dataSet } = this.props;
        const record = dataSet.findRecordById(index);
        if (record) {
          dataSet.current = record;
          return record;
        }
      }
    }
  }

  async handleKeyDownHome(e) {
    e.preventDefault();
    const { dataSet } = this.props;
    if (!this.tableStore.isTree) {
      await dataSet.first();
    }
    this.focusRow(this.firstRow);
  }

  async handleKeyDownEnd(e) {
    e.preventDefault();
    const { dataSet } = this.props;
    if (!this.tableStore.isTree) {
      await dataSet.last();
    }
    this.focusRow(this.lastRow);
  }

  async handleKeyDownCTRLS(e) {
    e.preventDefault();
    const {
      tableStore: { dataSet },
    } = this;
    dataSet.submit();
  }

  async handleKeyDownCTRLN(e) {
    const {
      tableStore: { dataSet, editors },
    } = this;
    if (editors.size) {
      e.preventDefault();
      dataSet.create({}, 0);
    }
  }

  // TODO: To be optimized
  async handleKeyDownCTRLD(e) {
    e.preventDefault();
    const { currentRow, tableStore } = this;
    const { dataSet } = tableStore;
    let currentElementSibling: HTMLTableRowElement | null = null;
    // to justice it can be change or standards compliant
    if (
      isCanEdictingRow(currentRow)
    ) {
      currentElementSibling = currentRow;
    }
    if (currentElementSibling && tableStore && dataSet) {
      const previousElementSibling = findIndexedSibling(currentElementSibling, -1);
      if (previousElementSibling) {
        const { index } = previousElementSibling.dataset;
        const { index: currentIndex } = currentElementSibling.dataset;
        if (index && currentIndex) {
          const record = dataSet.findRecordById(index);
          const currentRecord = dataSet.findRecordById(currentIndex);
          // exculde the primery key and merge has columns which has edictor
          if (record && currentRecord && tableStore) {
            const cloneRecodData = record.clone().toData() || {};
            const dealCloneRecodData = {};
            const editeColumn = tableStore.columns
              .filter((column) => !!column.editor)
              .reduce((accumulator, nowValue) => [...accumulator, nowValue.name], [])
              .filter((v) => !(v === null || v === undefined || v === ''));
            if (editeColumn && editeColumn.length > 0) {
              editeColumn.forEach(element => {
                if (element) {
                  dealCloneRecodData[element] = cloneRecodData[element];
                }
              });
            }
            // remove the unique name of fields
            const uniqueFieldNames: string[] = getUniqueFieldNames(dataSet);
            if (uniqueFieldNames && uniqueFieldNames.length > 0) {
              uniqueFieldNames.forEach(element => {
                if (element) {
                  delete dealCloneRecodData[element];
                }
              });
            }
            currentRecord.set(dealCloneRecodData);
          }
        }
      }
    }
  }

  async handleKeyDownCTRLDELETE(e) {
    e.preventDefault();
    const {
      tableStore: { dataSet },
    } = this;
    dataSet.delete(dataSet.selected);
  }

  async handleKeyDownUp(e, isTextEditingTarget?: boolean | Element): Promise<void | Record> {
    if (isTextEditingTarget) return;
    e.preventDefault();
    const { currentRow } = this;
    let returnRecod: void | Record;
    if (currentRow) {
      const previousElementSibling = findIndexedSibling(currentRow, -1);
      if (previousElementSibling) {
        returnRecod = this.focusRow(previousElementSibling);
      } else {
        const { dataSet } = this.props;
        await dataSet.prePage();
        returnRecod = this.focusRow(this.lastRow);
      }
      if (returnRecod) {
        return Promise.resolve(returnRecod);
      }
    }
    return Promise.reject();
  }

  async handleKeyDownDown(e, isTextEditingTarget?: boolean | Element): Promise<void | Record> {
    if (isTextEditingTarget) return;
    e.preventDefault();
    const { currentRow } = this;
    let returnRecod: void | Record;
    if (currentRow) {
      const nextElementSibling = findIndexedSibling(currentRow, 1);
      if (nextElementSibling) {
        returnRecod = this.focusRow(nextElementSibling);
      } else {
        const { dataSet } = this.props;
        await dataSet.nextPage();
        returnRecod = this.focusRow(this.firstRow);
      }
      if (returnRecod) {
        return Promise.resolve(returnRecod);
      }
    }
    return Promise.reject();
  }

  async handleKeyDownDownShift(e) {
    e.preventDefault();
    const { dataSet } = this.tableStore;
    const { currentRow } = this;
    if (currentRow && isCanEdictingRow(currentRow)) {
      const { index } = currentRow.dataset;
      if (index) {
        const record = dataSet.findRecordById(index);
        if (record) {
          if (!record.selectable) {
            this.handleKeyDownDown(e);
          } else if (!record.isSelected) {
            dataSet.select(record);
          } else {
            const currentRecord = await this.handleKeyDownDown(e);
            if (currentRecord && dataSet) {
              dataSet.select(currentRecord);
            }
          }
        }
      }
    } else {
      this.handleKeyDownDown(e);
    }
  }

  async handleKeyDownUpShift(e) {
    e.preventDefault();
    const { dataSet } = this.tableStore;
    const { currentRow } = this;
    if (currentRow && isCanEdictingRow(currentRow)) {
      const { index } = currentRow.dataset;
      if (index) {
        const record = dataSet.findRecordById(index);
        if (record) {
          if (!record.selectable) {
            this.handleKeyDownUp(e);
          } else if (!record.isSelected) {
            dataSet.select(record);
          } else {
            const currentRecord = await this.handleKeyDownUp(e);
            if (currentRecord) {
              dataSet.select(currentRecord);
            }
          }
        }
      }
    } else {
      this.handleKeyDownUp(e);
    }
  }

  handleKeyDownRight(e, isTextEditingTarget?: boolean | Element) {
    const {
      tableStore,
      props: { expandedRowRenderer, dataSet },
    } = this;
    if ((tableStore.isTree || expandedRowRenderer) && !isTextEditingTarget) {
      const { current } = dataSet;
      if (current) {
        e.preventDefault();
        tableStore.setRowExpanded(current, true);
      }
    }
  }

  handleKeyDownLeft(e, isTextEditingTarget?: boolean | Element) {
    const {
      tableStore,
      props: { expandedRowRenderer, dataSet },
    } = this;
    if ((tableStore.isTree || expandedRowRenderer) && !isTextEditingTarget) {
      const { current } = dataSet;
      if (current) {
        e.preventDefault();
        tableStore.setRowExpanded(current, false);
      }
    }
  }

  handleCopyChoose() {
    const { columnGroups, startChooseCell, endChooseCell, clipboard, isCopyPristine } = this.tableStore;
    const columns = columnGroups.leafs;
    try {
      if (startChooseCell && endChooseCell) {
        if (this.dataSet) {
          const minRowIndex = Math.min(startChooseCell.rowIndex, endChooseCell.rowIndex);
          const maxRowIndex = Math.max(startChooseCell.rowIndex, endChooseCell.rowIndex);
          const minColIndex = Math.min(startChooseCell.colIndex, endChooseCell.colIndex);
          const maxColIndex = Math.max(startChooseCell.colIndex, endChooseCell.colIndex);
  
          const getRenderedCellText = (record: Record, columnKey: React.Key) => {
            const renderedCell = this.tableStore.renderedCellNode.get(record)?.get(columnKey);
            return renderedCell?.isConnected ? renderedCell.innerText : this.tableStore.renderedCellText.get(record)?.get(columnKey);
          };
          const copyData: string[] = [];
          for (let i = minRowIndex; i < maxRowIndex + 1; i++) {
            const record = this.dataSet.records[i];
            for (let j = minColIndex; j <= maxColIndex; j++) {
              let recordData;
              const fieldName = columns[j].column.name || String(columns[j].column.key || '');
              if (fieldName === SELECTION_KEY) {
                recordData = String(record.isSelected);
              } else {
                const field = this.dataSet.getField(fieldName);
                if (field) {
                  const fieldType = field && field.get('type', record);
                  recordData = record.get(fieldName);
  
                  if (clipboard && !isCopyPristine) {
                    if (field.getLookup(record) || field.get('options', record) || field.get('lovCode', record)) {
                      // 处理 lookup、lov
                      recordData = isArrayLike(recordData) ? recordData.map(x => field.getText(x, undefined, record)).join(',') : field.getText(recordData, undefined, record);
                    }
                    if (field && fieldType === FieldType.boolean) {
                      const text = field.getText(recordData);
                      recordData = isString(text) ? text : (text ? $l('Table', 'query_option_yes') : $l('Table', 'query_option_no'));
                    }
                    if (field && [FieldType.date, FieldType.dateTime, FieldType.time].includes(fieldType) && isMoment(recordData)) { 
                      recordData = recordData.format(field.get('format', record) || 'YYYY-MM-DD');
                    }
                    if (columns[j] && columns[j].column.renderer) {
                      recordData = getRenderedCellText(record, columns[j].key) ?? recordData;
                    }
                  } else if (fieldType === FieldType.object) {
                    recordData = JSON.stringify(recordData);
                  }
                  // 去掉换行符
                  if (isString(recordData)) {
                    recordData = recordData.replace(/[\r\n]/g, "")
                  }
                } else if (columns[j] && columns[j].column.renderer) {
                  recordData = this.tableStore.renderedCellText.get(record)?.get(columns[j].key);
                }
              }
  
              recordData = isNil(recordData) ? '' : recordData;
              let parseData;
              if (j === maxColIndex) { 
                if (i !== maxRowIndex) { 
                  parseData = `${recordData}\n`
                } else {
                  parseData = `${recordData}`
                }
              } else {
                parseData = `${recordData}\t`
              }
              copyData.push(parseData);
            }
          }
          copyToClipboard().writeText(copyData.join('')).then(() => {
            if (clipboard && clipboard.tipCallback && typeof clipboard.tipCallback === 'function') {
              clipboard.tipCallback('copy', true)
            } else {
              message.success($l('Table', isCopyPristine ? 'copy_pristine_success' : 'copy_display_success'));
            }
          });
        }
      }
    } catch (error) {
      if (clipboard && clipboard.tipCallback && typeof clipboard.tipCallback === 'function') {
        clipboard.tipCallback('copy', false)
      } else {
        message.warning(error.message);
      }
    }
  }

  @action
  async handlePasteChoose(clipText: string) {
    const { columnGroups, currentEditorName, currentEditRecord, editors, inlineEdit, clipboard } = this.tableStore;
    if (!currentEditorName && !currentEditRecord) return;
    let colIndex;
    const columns = columnGroups.leafs;
    if (currentEditorName) {
      colIndex = columns.findIndex(x => x.column.name === currentEditorName);
    } else if (currentEditRecord) {
      const keys = Array.from(editors.keys());
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const editorItem = editors.get(key);
        if (editors.get(key)) {
          const cellIsFocus = editorItem && editorItem.editor && editorItem.editor.isFocus;
          if (cellIsFocus) {
            colIndex = columns.findIndex(x => x.column.name === key);
            break;
          }
        }
      }
    }

    // 先失焦
    this.tableStore.blurEditor();
    if (this.dataSet) {
      this.dataSet.status = DataSetStatus.loading;
    }
    if (this.dataSet) {
      const { current, totalCount: noPagingTotoalCount, length, paging } = this.dataSet;
      const batchRecord: any = [];
      // 收集需要批量查询的Lov任务，循环结束后统一合并查询
      const lovBatchTasks: LovBatchTask[] = [];
      // 统一换行符并去掉最后一行末尾的换行符
      const rows = clipText.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').filter(line => (clipboard?.keepEmptyLines !== false) || line.trim() !== '');

      const totalCount = paging ? length : noPagingTotoalCount;
      let errorPasteColName='';
      try {
        const hasComboFunc = (column: ColumnProps, record: Record) => {
          const cellEditor = getEditorByColumnAndRecord(column, record);
          const hasCombo = !!(
            cellEditor &&
            cellEditor.props &&
            (cellEditor.props as SelectProps).combo
          );
          return hasCombo;
        };
        for (let i = 0; i < rows.length; i++) {
          // 判断超出时自动新增行
          if (currentEditRecord && i > 0) {
            break;
          }
          const editorRowIndex = !currentEditRecord ? i + (current ? current.index : 0) : currentEditRecord.index;
          if (editorRowIndex >= totalCount) {
            this.dataSet.create({}, editorRowIndex + 1);
          }
          const cols = rows[i].split('\t').map(x=>(x || ' ')).filter(Boolean);

          for (let j = 0; j < cols.length; j++) {
            let text: boolean | string | object | number | null = cols[j];
            const record = this.dataSet.get(editorRowIndex);
            if(colIndex + j >= columns.length) {
              break;
            }
            const { column } = columns[colIndex + j];
            const fieldName = column.name;
            const field = this.dataSet.getField(fieldName);
            errorPasteColName = field?.get('label');
            // 非编辑项则跳过赋值
            if (!column.editor || !field || field.get('disabled', record) || field.get('readOnly', record) || !this.dataSet || !record || !fieldName) {
              continue;
            }
            const fieldType = field.get('type', record);
            const optionDs = field.getOptions(record);

            const jsonText = isJsonString(text);
            text = typeof text === 'string' ? text.trim() : text;
            if ((fieldType !== FieldType.object || !jsonText) && field.get('multiple', record)) {
              if (text.includes(',')) { // 默认以英文逗号分割
                text = text.split(',');
              } else if (text.includes('，')) { // 兼容中文逗号
                text = text.split('，');
              }
            }
            let skipInlinePush = false;
            switch (fieldType) {
              case FieldType.boolean:
                text = String(text).toLowerCase() === 'true' || String(text) === "1" || String(text) === "是";
                break;
              case FieldType.number:
                if (isArrayLike(text)) {
                  text = text.map(item => {
                    const s = String(item).trim();
                    return s === '' ? null : Number(s);
                  });
                } else {
                  text = text === '' || isNil(text) ? null : Number(text);
                }
                break;
              case FieldType.date:
              case FieldType.dateTime:
              case FieldType.month:
              case FieldType.year:
                if (isArrayLike(text)) {
                  text = text.map(item => moment(item));
                } else {
                  text = moment(text);
                }
                break;
              case FieldType.quarter: {
                const format = getDateFormatByField(field, fieldType, record);
                if (isArrayLike(text)) {
                  text = text.map(item => moment(item, format));
                } else {
                  text = moment(text, format);
                }
                break;
              }
              case FieldType.week:
                if (isArrayLike(text)) {
                  text = text.map(item => moment(getDateByISOWeek(item)));
                } else {
                  text = moment(getDateByISOWeek(text));
                }
                break;
              case FieldType.time:
                if (isArrayLike(text)) {
                  text = text.map(item => moment(`${moment().format('YYYY-MM-DD')} ${item}`));
                } else {
                  text = moment(`${moment().format('YYYY-MM-DD')} ${text}`);
                }
                break;
              case FieldType.object:
                if (jsonText) {
                  text = attempt(JSON.parse, text);
                } else if (optionDs) {
                  const textField = field.get('textField', record);
                  const valueField = field.get('valueField', record);
                  const param = field.get('lovPara', record);
                  const isSelect = isSelectCom(field, record);
                  const hasCombo = hasComboFunc(column, record);
                  if (isSelect) {
                    const optionData = optionDs.toData();
                    if (isArrayLike(text)) {
                      text = text.map(v => {
                        const option = optionData.find(x => x[textField] === v.trim() || x[valueField] === v.trim());
                        return option ? option[valueField] : (hasCombo ? v.trim() : null);
                      })
                    } else {
                      const option = optionData.find(x => x[textField] === text || x[valueField] === text);
                      text = option ? option[valueField] : (hasCombo ? text : null);
                    }
                  } else {
                    const getComboValue = (value: string) => (
                      hasCombo && value && value.trim() !== ''
                        ? { [textField]: value.trim(), [valueField]: value.trim() }
                        : null
                    );
                    const lovQueryBatchAxiosConfig = field.get('lovQueryBatchAxiosConfig', record);
                    if (lovQueryBatchAxiosConfig) {
                      const textList = isArrayLike(text)
                        ? text.map((t: any) => t ? String(t).trim() : '')
                        : (isString(text) ? [text as string] : []);
                      if (textList.length === 0 || textList.every(t => !t)) {
                        text = null;
                      } else {
                        lovBatchTasks.push({
                          record,
                          name: fieldName,
                          field,
                          textField,
                          valueField,
                          param,
                          isMultiple: isArrayLike(text),
                          texts: textList,
                          hook: lovQueryBatchAxiosConfig,
                          getComboValue,
                          columnRenderer: columns[colIndex + j].column.renderer,
                        });
                        skipInlinePush = true;
                      }
                    } else if (isArrayLike(text)) {
                      optionDs.setState(QUERY_CANCELABLE, false);
                      const promises = text.map(async t => {
                        const trimmedText = t.trim();
                        if (trimmedText === '') {
                          return null;
                        }
                        const obj = {
                          [textField]: trimmedText,
                          ...param,
                        }
                        const data = await optionDs.query(1, obj);
                        if (this.dataSet && data) {
                          return data[optionDs.dataKey][0] || getComboValue(trimmedText);
                        }
                        return null;
                      })
                      // eslint-disable-next-line no-await-in-loop
                      const results = await Promise.all(promises);
                      text = results;
                      optionDs.setState(QUERY_CANCELABLE, true);
                    } else if (isString(text)) {
                      if (text === '') {
                        text = null;
                      } else {
                        const obj = {
                          [textField]: text,
                          ...param,
                        }
                        // eslint-disable-next-line no-await-in-loop
                        const data = await optionDs.query(1, obj);
                        if (this.dataSet && data) {
                          const current = data[optionDs.dataKey][0];
                          text = current || getComboValue(text);
                        } else {
                          text = null;
                        }
                      }
                    }
                  }
                }
                break;
              default:
                if (optionDs) {
                  const optionData = optionDs.toData();
                  const textField = field.get('textField', record);
                  const valueField = field.get('valueField', record);
                  const hasCombo = hasComboFunc(column, record);
                  if (isArrayLike(text)) {
                    text = text.map(v => {
                      const option = optionData.find(x => x[textField] === v.trim() || x[valueField] === v.trim());
                      return option ? option[valueField] : (hasCombo ? v.trim() : null);
                    })
                  } else {
                    const option = optionData.find(x => x[textField] === text || x[valueField] === text);
                    text = option ? option[valueField] : (hasCombo ? text : null);
                  }
                }
                break;
            }
            if (!skipInlinePush) {
              const columnRenderer = columns[colIndex + j].column.renderer;
              if (columnRenderer) {
                columnRenderer({ record, text, value: text, name: fieldName, dataSet: this.dataSet });
              }
              batchRecord.push({ record, name: fieldName, value: text });
            }
          }
        }
        errorPasteColName = '';
        if (inlineEdit) {
          this.focus();
        }
        // 批量查询Lov显示值并赋值
        if (lovBatchTasks.length) {
          await this.processLovBatchTasks(lovBatchTasks);
        }
        // 再批量赋值
        batchRecord.forEach(item => {
          const { record, name, value } = item;
          record.set(name, value);
        });
        if (clipboard && clipboard.tipCallback && typeof clipboard.tipCallback === 'function') {
          clipboard.tipCallback('paste', true)
        }
      } catch (error) {
        if (clipboard && clipboard.tipCallback && typeof clipboard.tipCallback === 'function') {
          clipboard.tipCallback('paste', false)
        } else if(errorPasteColName){
          console.error(`[${errorPasteColName}]粘贴格式错误：`, error.message)
        } else {
          console.error(error.message)
        }
      }
      runInAction(() => {
        if (this.dataSet) {
          this.dataSet.status = DataSetStatus.ready;
          this.clearClipboard();
        }
      })
    }
  }

  /**
   * 批量查询Lov显示值并赋值
   */
  async processLovBatchTasks(tasks: LovBatchTask[]) {
    // 按字段分组：相同请求地址 + 相同 lovPara 的任务归为一组，合并为一次查询
    const groups = new Map<string, {
      hook: LovBatchTask['hook'];
      field: Field;
      textField: string | undefined;
      valueField: string | undefined;
      param: object | undefined;
      tasks: LovBatchTask[];
    }>();
    // 按字段缓存探测到的批量查询地址，避免同一字段重复调用 hook
    const urlCache = new Map<Field, string>();
    tasks.forEach((task) => {
      const { hook, field, textField, valueField, param } = task;
      let batchUrl = urlCache.get(field);
      if (batchUrl === undefined) {
        // 通过钩子探测批量查询地址（url 不应依赖于 texts，仅用于分组键）
        const probeConfig = hook({ dataSet: this.dataSet!, field, texts: [''], textField, valueField, lovPara: param });
        batchUrl = probeConfig.url ? probeConfig.url.split('?')[0] : '';
        urlCache.set(field, batchUrl!);
      }
      const groupKey = `${batchUrl}-${param ? JSON.stringify(param) : ''}-${field.name || ''}`;
      let group = groups.get(groupKey);
      if (!group) {
        group = {
          hook,
          field,
          textField,
          valueField,
          param,
          tasks: [],
        };
        groups.set(groupKey, group);
      }
      group.tasks.push(task);
    });

    // 每组发起一次批量查询，并行执行
    await Promise.all(Array.from(groups.values()).map(async (group) => {
      const { hook, field, textField, valueField, param, tasks } = group;
      // 收集该组所有非空显示值并去重
      const allTexts = new Set<string>();
      tasks.forEach(t => t.texts.forEach((text: string) => {
        if (text !== '') allTexts.add(text);
      }));
      const texts = Array.from(allTexts);
      // 调用 lovStore 批量查询，返回 显示值 -> 记录 的映射
      const textMap = await lovStore.batchQueryLovTexts({
        hook, field, dataSet: this.dataSet!, texts, textField, valueField, lovPara: param,
      });
      // 按任务赋值
      tasks.forEach((task) => {
        const { record, name, isMultiple, texts: taskTexts, columnRenderer, getComboValue } = task;
        let value;
        if (isMultiple) {
          value = taskTexts.map((t: string) => (t === '' ? null : (textMap.get(t) || getComboValue(t)))).filter(item => item);
        } else {
          value = (taskTexts.length === 0 || taskTexts[0] === '') ? null : (textMap.get(taskTexts[0]) || getComboValue(taskTexts[0]));
        }
        if (columnRenderer) {
          columnRenderer({ record, text: value, value, name, dataSet: this.dataSet });
        }
        if (isMultiple ? value.length > 0 : value) {
          record.set(name, value);
        }
      });
    }));
  }

  getOmitPropsKeys(): string[] {
    return super.getOmitPropsKeys().concat([
      'columns',
      'header',
      'headerAndButtonsInOneLine',
      'showHeader',
      'footer',
      'border',
      'columnEditorBorder',
      'selectionMode',
      'rowBoxPlacement',
      'selectionColumnProps',
      'alwaysShowRowBox',
      'showSelectionTips',
      'showSelectionCachedButton',
      'showCachedSelection',
      'onShowCachedSelectionChange',
      'showAllPageSelectionButton',
      'onRow',
      'onColumnResize',
      'rowRenderer',
      'buttons',
      'buttonsLimit',
      'rowHeight',
      'headerRowHeight',
      'footerRowHeight',
      'queryFields',
      'queryFieldsLimit',
      'summaryFieldsLimit',
      'summaryBarFieldWidth',
      'queryBar',
      'queryBarProps',
      'autoFocus',
      'summaryBar',
      'defaultRowExpanded',
      'expandRowByClick',
      'expandedRowRenderer',
      'expandIconColumnIndex',
      'indentSize',
      'filter',
      'treeFilter',
      'mode',
      'editMode',
      'filterBarFieldName',
      'filterBarPlaceholder',
      'pagination',
      'highLightRow',
      'selectedHighLightRow',
      'columnResizable',
      'columnTitleEditable',
      'pristine',
      'expandIcon',
      'spin',
      'virtual',
      'virtualCell',
      'virtualSpin',
      'columnBuffer',
      'columnThreshold',
      'clipboard',
      'autoWidth',
      'autoHeight',
      'autoFootHeight',
      'useMouseBatchChoose',
      'autoMaxWidth',
      'dragColumnAlign',
      'columnDraggable',
      'rowDraggable',
      'customDragDropContenxt',
      'pageSizeChangeable',
      'onCustomizedLoad',
      'onDragEnd',
      'rowDragRender',
      'columnsDragRender',
      'editorNextKeyEnterDown',
      'onDragEndBefore',
      'keyboard',
      'dynamicFilterBar',
      'parityRow',
      'rowNumber',
      'treeAsync',
      'treeLoadData',
      'customizable',
      'customizedBtn',
      'customizedCode',
      'combineSortCustomized',
      'dragColumn',
      'dragRow',
      'clientExportQuantity',
      'treeQueryExpanded',
      'summary',
      'aggregation',
      'onAggregationChange',
      'showRemovedRow',
      'searchCode',
      'groups',
      'onScrollLeft',
      'onScrollTop',
      'bodyExpandable',
      'defaultBodyExpanded',
      'bodyExpanded',
      'onBodyExpanded',
      'selectionBoxRenderer',
      'boxSizing',
      'fullColumnWidth',
      'dragDropContextProps',
      'rowNumberColumnProps',
      'multiDragSelectMode',
      'tableFilterBarButtonIcon',
      'summaryBarConfigProps',
      'customizedColumnProps',
      'combineColumnFilter',
      'duplicateKey',
    ]);
  }

  getWrapperClassNames(...args): string {
    const { prefixCls, tableStore: { border } } = this;
    return super.getWrapperClassNames(
      {
        [`${prefixCls}-wrapper-border`]: border,
      },
      ...args,
    );
  }

  getWrapperProps(props: any = {}): any {
    const { autoWidth } = this.props;
    const wrapperProps = {
      ...props,
    };
    if (autoWidth) {
      const { columnGroups, overflowY, border } = this.tableStore;
      wrapperProps.style = {
        width: columnGroups.width + (overflowY ? measureScrollbar() : 0) + (border ? 2 : 0),
      };
    }
    return super.getWrapperProps(wrapperProps);
  }

  getOtherProps() {
    const otherProps = super.getOtherProps();
    otherProps.onKeyDown = this.handleKeyDown;
    otherProps.onKeyDownCapture = this.handleKeyDownCapture;
    otherProps.onPasteCapture = this.handlePasteCapture;
    otherProps.onMouseDown = this.handleMouseDown;
    const { rowHeight, headerHeight, footerHeight } = this.tableStore;
    const spinProps = this.getSpinProps();
    if (rowHeight === 'auto') {
      delete otherProps.style;
    } else {
      otherProps.style = { lineHeight: pxToRem(rowHeight) };
    }
    const loading = spinProps.dataSet ? spinProps.dataSet.status !== DataSetStatus.ready : spinProps.spinning;
    if (loading) {
      otherProps.style = { ...otherProps.style, minHeight: pxToRem((headerHeight || 0) + (footerHeight || 0) + 30) };
    }
    return otherProps;
  }

  getClassName(): string | undefined {
    const {
      tableStore: { border, parityRow, aggregation, size, isCombinedColumn, groups },
      prefixCls,
    } = this;
    let hasLockRightGroup;
    if (groups && groups.length > 0) {
      hasLockRightGroup = groups.some((group) => {
        const { lock } = group.columnProps || {};
        return lock === ColumnLock.right;
      });
    }
    return super.getClassName({
      [`${prefixCls}-${size}`]: size !== Size.default,
      [`${prefixCls}-bordered`]: border,
      [`${prefixCls}-parity-row`]: parityRow,
      [`${prefixCls}-aggregation`]: aggregation,
      [`${prefixCls}-combined-column`]: isCombinedColumn,
      [`${prefixCls}-has-lock-right-group`]: hasLockRightGroup,
    });
  }

  /**
   * 获取传入的 Spin props
   */
  getSpinProps(): SpinProps {
    const { spin, dataSet } = this.props;
    const spinProps: SpinProps = { ...spin };
    const { loading, headerHeight, footerHeight, overflowX, height } = this.tableStore;
    const footerTotalHeight = isStickySupport() && overflowX && height === undefined ? measureScrollbar() + (footerHeight || 0) : footerHeight;
    const hasHeadOrFoot = !!(headerHeight || footerTotalHeight);
    const headerHeightToRem = (headerHeight || 0) ? pxToRem(headerHeight || 0) : '0px';
    const footerTotalHeightToRem = (footerTotalHeight || 0) ? pxToRem(footerTotalHeight || 0) : '0px';
    const spinStyle: React.CSSProperties = {
      top: headerHeight ? pxToRem(headerHeight) : undefined,
      height: hasHeadOrFoot ? `calc(100% - ${headerHeightToRem} - ${footerTotalHeightToRem})` : undefined,
      minHeight: '0.3rem',
      ...spinProps.style,
    };
    if (spinProps && !isUndefined(spinProps.spinning)) return { ...spinProps, style: spinStyle };
    if (loading) {
      return {
        ...spinProps,
        spinning: true,
        style: spinStyle,
      };
    }
    return {
      ...spinProps,
      dataSet,
      style: spinStyle,
    };
  }

  componentWillMount() {
    this.initDefaultExpandedRows();
  }

  componentDidMount() {
    super.componentDidMount();
    this.connect();
    this.syncSize();
    this.syncSizeInFrame();
  }

  private columnsSize?: number;

  componentDidUpdate() {
    const { tableStore } = this;
    if (tableStore.currentEditorName) {
      const { columns: { length } } = tableStore;
      if (length !== this.columnsSize) {
        this.columnsSize = length;
        tableStore.alignEditor();
      }
    }
  }

  componentWillReceiveProps(nextProps, nextContext) {
    super.componentWillReceiveProps(nextProps, nextContext);
    this.disconnect();
    this.columnsSize = this.tableStore.columns.length;
    this.tableStore.updateProps(nextProps);
    this.connect();
  }

  componentWillUnmount() {
    this.disconnect();
    if (this.scrollId !== undefined) {
      raf.cancel(this.scrollId);
    }
    this.bubbleValidationReport(false);
    this.tableStore.dispose();
  }

  bubbleValidationReport(showInvalid: boolean) {
    const { pristine } = this.props;
    if (!pristine) {
      const onComponentValidationReport = this.getContextConfig('onComponentValidationReport');
      if (onComponentValidationReport) {
        onComponentValidationReport({
          showInvalid,
          component: this,
        });
      }
    }
  }

  @action
  syncParentSize(height: number, target: HTMLElement) {
    const { tableStore, element, wrapper } = this;
    if (element) {
      const wrapperHeight = Math.round((wrapper as HTMLDivElement).getBoundingClientRect().height);
      if (wrapperHeight !== height) {
        tableStore.parentHeight = height;
        tableStore.parentPaddingTop =
          Math.round((element as HTMLDivElement).getBoundingClientRect().top) - Math.round((target as HTMLDivElement).getBoundingClientRect().top);
      }
    }
  }

  @autobind
  handleParentResize(entries: ResizeObserverEntry[]) {
    const [entry] = entries;
    const height = Math.round(entry.contentRect.height);
    this.syncParentSize(height, entry.target as HTMLDivElement);
  }

  @autobind
  @action
  handleWrapperResize(entries: ResizeObserverEntry[]) {
    const [entry] = entries;
    const { target } = entry;
    if (target && target.parentNode && !isNil((target.parentNode as HTMLDivElement).offsetHeight)) {
      const parentNode = target.parentNode as HTMLDivElement;
      const { tableStore, element } = this;
      if (element) {
        // 仅同步 parentPaddingTop, parentHeight 由 handleParentResize 在父容器高度变化时负责更新。
        // 避免在父容器无固定高度时, wrapper 高度反向驱动 parentHeight 形成循环依赖。
        tableStore.parentPaddingTop =
          Math.round((element as HTMLDivElement).getBoundingClientRect().top) - Math.round(parentNode.getBoundingClientRect().top);
      }
    }
  }

  connect() {
    this.processDataSetListener(true);
    const { styleMaxHeight, styleMinHeight, styleHeight, heightType } = this.tableStore;
    if ((isString(styleHeight) && isPercentSize(styleHeight)) || (isString(styleMaxHeight) && isPercentSize(styleMaxHeight)) || (isString(styleMinHeight) && isPercentSize(styleMinHeight))) {
      const { wrapper } = this;
      if (wrapper) {
        const { parentNode } = wrapper;
        if (parentNode) {
          const resizeObserver = new ResizeObserver(this.handleParentResize);
          resizeObserver.observe(parentNode);
          this.resizeObserver = resizeObserver;
          this.syncParentSize(parentNode.offsetHeight, parentNode);
        }
        const wrapperResizeObserver = new ResizeObserver(this.handleWrapperResize);
        wrapperResizeObserver.observe(wrapper);
        this.wrapperResizeObserver = wrapperResizeObserver;
      }
    }
    if (heightType === TableHeightType.flex || (isString(styleMaxHeight) && isCalcSize(styleMaxHeight)) || (isString(styleMinHeight) && isCalcSize(styleMinHeight))) {
      window.addEventListener('resize', this.handleWindowResize, false);
    }
  }

  disconnect() {
    const { resizeObserver, wrapperResizeObserver } = this;
    if (resizeObserver) {
      resizeObserver.disconnect();
      delete this.resizeObserver;
    }
    if (wrapperResizeObserver) {
      wrapperResizeObserver.disconnect();
      delete this.wrapperResizeObserver;
    }
    this.processDataSetListener(false);
    this.clearClipboard();
    window.removeEventListener('resize', this.handleWindowResize, false);
  }

  processDataSetListener(flag: boolean) {
    const { dataSet, inlineEdit, clipboard } = this.tableStore;
    if (dataSet) {
      const handler = flag ? dataSet.addEventListener : dataSet.removeEventListener;
      handler.call(dataSet, DataSetEvents.load, this.handleDataSetLoad);
      if (inlineEdit || (clipboard && clipboard.copy) || this.props.defaultRowExpanded) {
        handler.call(dataSet, DataSetEvents.create, this.handleDataSetCreate);
      }
      handler.call(dataSet, DataSetEvents.validate, this.handleDataSetValidate);
      handler.call(dataSet, DataSetEvents.validateSelf, this.handleDataSetValidateSelf);
      handler.call(dataSet, DataSetEvents.reset, this.handleDataSetReset);
      handler.call(dataSet, DataSetEvents.remove, this.handleDataSetRemove);
    }
  }

  render() {
    const {
      tableStore: { overflowX, overflowY, isAnyColumnsLeftLock, isAnyColumnsRightLock, columns },
      props: {
        dataSet,
        treeQueryExpanded,
        virtualSpin,
        buttons,
        buttonsLimit,
        headerAndButtonsInOneLine,
        queryFields,
        queryFieldsLimit,
        summaryFieldsLimit,
        summaryBarFieldWidth,
        filterBarFieldName,
        filterBarPlaceholder,
        summaryBar,
        dynamicFilterBar,
        clientExportQuantity,
        indentSize,
        selectionMode,
        rowRenderer,
        onRow,
        onColumnResize,
        expandedRowRenderer,
        expandRowByClick,
        rowDragRender,
        columnsDragRender,
        mode,
        pristine,
        showSelectionCachedButton,
        onShowCachedSelectionChange,
        autoMaxWidth,
        summary,
        searchCode,
        boxSizing,
        fullColumnWidth,
        clipboard,
        tableFilterBarButtonIcon,
        summaryBarConfigProps,
      },
      tableStore,
      prefixCls,
    } = this;
    const { duplicateKeys } = tableStore.duplicatePrimaryKeyInfo;
    if (duplicateKeys.length) {
      console.warn(`The Table component has duplicate keys: ${duplicateKeys.join(', ')}.`);
    }
    const content = this.getTable();
    const pagination = this.getPagination(TablePaginationPosition.top);
    const globalTableSpinProps = this.getContextConfig('tableSpinProps');
    const localTableSpinProps = this.getSpinProps();
    const tableSpinProps: SpinProps | undefined = globalTableSpinProps ? mergeProps<SpinProps>(mergeProps<SpinProps>({}, globalTableSpinProps), localTableSpinProps) : localTableSpinProps;
    // 关掉 进入和退出 动画, 表格高度变化时, 避免loading上下移动, 导致闪烁的问题
    const spinAnimateProps = {
      transitionEnter: false,
      transitionLeave: false,
      transitionAppear: false,
    };
    const tableButtonsLimit = isNil(buttonsLimit) ? this.getContextConfig('tableButtonsLimit') : buttonsLimit;
    const header = this.getHeader();
    return (
      <ReactResizeObserver resizeProp="width" onResize={this.handleResize}>
        <div {...this.getWrapperProps()}>
          <TableContextProvider
            code={this.code}
            prefixCls={prefixCls}
            dataSet={dataSet}
            tableStore={tableStore}
            indentSize={indentSize!}
            selectionMode={selectionMode}
            onRow={onRow}
            onColumnResize={onColumnResize}
            rowRenderer={rowRenderer}
            expandedRowRenderer={expandedRowRenderer}
            expandRowByClick={expandRowByClick}
            rowDragRender={rowDragRender}
            columnsDragRender={columnsDragRender}
            showSelectionCachedButton={showSelectionCachedButton}
            onShowCachedSelectionChange={onShowCachedSelectionChange}
            autoMaxWidth={autoMaxWidth}
            pristine={pristine}
            summary={summary}
            virtualSpin={virtualSpin}
            spinProps={tableSpinProps}
            fullColumnWidth={fullColumnWidth}
            isTree={mode === TableMode.tree}
          >
            <TableSibling position="before" boxSizing={boxSizing}>
              {!headerAndButtonsInOneLine && header}
              {clipboard && !clipboard.hiddenTip && <ClipboardBar clipboard={clipboard} />}
              <TableQueryBar
                inlineHeader={headerAndButtonsInOneLine ? header : undefined}
                buttons={buttons}
                buttonsLimit={tableButtonsLimit}
                pagination={pagination}
                queryFields={queryFields}
                clientExportQuantity={clientExportQuantity}
                summaryBar={summaryBar}
                dynamicFilterBar={dynamicFilterBar}
                queryFieldsLimit={queryFieldsLimit}
                summaryBarFieldWidth={summaryBarFieldWidth}
                summaryFieldsLimit={summaryFieldsLimit}
                filterBarFieldName={filterBarFieldName}
                filterBarPlaceholder={filterBarPlaceholder}
                treeQueryExpanded={treeQueryExpanded}
                searchCode={searchCode}
                tableFilterBarButtonIcon={tableFilterBarButtonIcon}
                summaryBarConfigProps={summaryBarConfigProps}
              />
              <ErrorBar dataSet={dataSet} prefixCls={prefixCls} />
            </TableSibling>
            <Spin animateProps={spinAnimateProps} {...tableSpinProps} key="content">
              <div {...this.getOtherProps()}>
                <div
                  className={classNames(`${prefixCls}-content`, {
                    [`${prefixCls}-content-overflow`]: isStickySupport() && overflowX && tableStore.height === undefined,
                    [`${prefixCls}-content-copy`]: clipboard && clipboard.copy,
                    [`${prefixCls}-content-overflow-y`]: overflowY,
                    [`${prefixCls}-content-column-has-percent`]: columns && columns.some(column => column.width && String(column.width).includes('%')),
                  })}
                  data-scrollbar="hover"
                  data-scrollbar-track={tableStore.border ? 'true' : undefined}
                  ref={this.saveContentRef}
                  onScroll={this.handleBodyScroll}
                >
                  {!isStickySupport() && isAnyColumnsLeftLock && overflowX && this.getLeftFixedTable()}
                  {content}
                  {!isStickySupport() && isAnyColumnsRightLock && overflowX && this.getRightFixedTable()}
                </div>
                {isStickySupport() && overflowX && <StickyShadow position="left" />}
                {isStickySupport() && overflowX && <StickyShadow position="right" />}
                <div ref={this.saveResizeRef} className={`${prefixCls}-split-line`} />
              </div>
            </Spin>
            <TableSibling position="after" boxSizing={boxSizing}>
              {this.getFooter()}
              {this.getBottomSummaryBar()}
              {this.getPagination(TablePaginationPosition.bottom)}
              {this.getArrangeValue()}
            </TableSibling>
          </TableContextProvider>
        </div>
      </ReactResizeObserver>
    );
  }

  @action
  reorderDataSet(startIndex: number, endIndex: number) {
    const { dataSet } = this.tableStore;
    dataSet.move(startIndex, endIndex);
  }


  /**
   * 触发组合或拖拽排序, 移除原纪录
   * @param currentRecord
   */
  @action
  removeSourceRecord(currentRecord: Record) {
    const { parent } = currentRecord;
    if (parent) {
      const { children } = parent;
      if (children) {
        const index = children.indexOf(currentRecord);
        if (index !== -1) {
          children.splice(index, 1);
        }
        if (!children.length) {
          parent.children = undefined;
        }
      }
    }
  }

  @autobind
  @action
  clearSortInfo() {
    const { dataSet } = this.tableStore;
    dataSet.fields.forEach(field => {
      if (field.order) {
        field.order = undefined;
      }
    });
    if (dataSet.combineSort) {
      dataSet.combineSort = false;
    }
  }

  @autobind
  @action
  handleDragUpdate(initial: DragUpdate, provided: ResponderProvided): void {
    if (this.tableStore.isTree) {
      this.tableStore.dragUpdateState = initial;
    }
    const { dragDropContextProps } = this.props;
    if (dragDropContextProps && dragDropContextProps.onDragUpdate) {
      dragDropContextProps.onDragUpdate(initial, provided);
    }
  }

  @autobind
  @action
  handleBeforeDragCapture(before: BeforeCapture): void {
    const { dragDropContextProps } = this.props;
    const { currentEditorName, editors, inlineEdit } = this.tableStore;
    if (currentEditorName) {
      const editor = editors.get(currentEditorName);
      if (editor) {
        editor.blur();
        if (!inlineEdit && editor.cellNode) {
          editor.hideEditor();
        }
      }
    }
    dragDropContextProps?.onBeforeCapture?.(before);
  }

  @autobind
  @action
  handleDragStart(initial: DragStart, provided: ResponderProvided): void {
    const { dragDropContextProps } = this.props;
    const { rowMetaData, isTree } = this.tableStore;
    if (isTree && rowMetaData) {
      const { source } = initial;
      const currentRecord = rowMetaData.filter(meta => meta.type === 'row')[source.index]?.record;
      if (currentRecord && currentRecord.children && currentRecord.children.length) {
        currentRecord.isExpanded = false;
      }
    }
    if (dragDropContextProps && dragDropContextProps.onDragStart) {
      dragDropContextProps.onDragStart(initial, provided);
    }
  }

  @autobind
  @action
  handleDragEnd(resultDrag: DropResult, provided: ResponderProvided) {
    if (this.tableStore.dragUpdateState) {
      this.tableStore.dragUpdateState = undefined;
    }
    const { dataSet, rowMetaData, isTree, showRemovedRow, clipboard, rowDraggable, selectedDragRows } = this.tableStore;
    const { parentField, idField, childrenField } = dataSet.props;
    const { onDragEnd, onDragEndBefore, dragDropContextProps, multiDragSelectMode, rowDragRender } = this.props;
    let resultBefore: DropResult | undefined = resultDrag;
    const dragRowMetaData = isTree ? rowMetaData?.filter(meta => meta.type === 'row') : rowMetaData;
    const recordFromIndex = dragRowMetaData?.[resultBefore.source.index]?.record?.index;
    const recordToIndex = resultBefore.destination ? dragRowMetaData?.[resultBefore.destination.index]?.record?.index : undefined;
    if (clipboard && clipboard.copy) {
      this.clearClipboard();
    }
    if (onDragEndBefore) {
      const result = onDragEndBefore(this.tableStore.dataSet, toJS(this.tableStore.columns), resultDrag, provided, [recordFromIndex, recordToIndex]);
      if (result === false) {
        return;
      }
      if (isDropresult(result)) {
        resultBefore = result;
      }
    }
    if (resultBefore && isTree && dragRowMetaData) {
      const { destination, source, combine } = resultBefore;
      const currentRecord = dragRowMetaData[source.index]?.record;
      if (currentRecord) {
        // 平铺数据
        if (!childrenField && parentField && idField) {
          // 拖拽组合关联
          if (combine) {
            const parentRecord = dataSet.find(record => String(record.key) === combine.draggableId)!;
            currentRecord.set(parentField, parentRecord.get(idField));
            parentRecord.isExpanded = true;
          }
          // 拖拽排序更新
          if (destination && destination.index !== source.index) {
            const destinationRecord = dragRowMetaData[destination.index]?.record;
            if (destinationRecord) {
              const { parent } = destinationRecord;
              if (parent) {
                if (currentRecord.parent !== parent && parent !== currentRecord && parent.children) {
                  currentRecord.set(parentField, parent.get(idField));
                } else if (parent.children) {
                  const childIndex = parent.children.indexOf(destinationRecord);
                  this.removeSourceRecord(currentRecord);
                  parent.children.splice(childIndex, 0, currentRecord);
                }
              } else {
                currentRecord.set(parentField, undefined);
                dataSet.move(currentRecord.index, destinationRecord.index);
              }
              this.clearSortInfo();
            }
          }
        }
        // 树形数据
        if (childrenField) {
          // 拖拽组合关联
          if (combine) {
            const parentRecord = dataSet.find(record => String(record.key) === combine.draggableId)!;
            this.removeSourceRecord(currentRecord);
            currentRecord.parent = parentRecord;
            if (parentRecord.children && parentRecord.children.length) {
              parentRecord.children.unshift(currentRecord);
            } else {
              parentRecord.children = [currentRecord];
            }
            parentRecord.isExpanded = true;
          }
          // 拖拽排序更新
          if (destination && destination.index !== source.index) {
            const destinationRecord = dragRowMetaData[destination.index]?.record;
            if (destinationRecord) {
              const { parent } = destinationRecord;
              if (parent) {
                if (currentRecord.parent !== parent && parent !== currentRecord && parent.children) {
                  const childIndex = parent.children.indexOf(destinationRecord);
                  this.removeSourceRecord(currentRecord);
                  currentRecord.parent = parent;
                  parent.children.splice(childIndex, 0, currentRecord);
                } else if (parent.children) {
                  const childIndex = parent.children.indexOf(destinationRecord);
                  this.removeSourceRecord(currentRecord);
                  parent.children.splice(childIndex, 0, currentRecord);
                }
              } else {
                if (currentRecord.parent) {
                  this.removeSourceRecord(currentRecord);
                  currentRecord.parent = undefined;
                }
                dataSet.move(currentRecord.index, destinationRecord.index);
              }
              this.clearSortInfo();
            }
          }
        }
      }
    } else if (resultBefore && resultBefore.destination) {
      if (resultBefore.source.index !== resultBefore.destination.index) {
        // 非树形拖拽排序
        const { records, data } = dataSet;
        let isDragDisabled: boolean | ((record?: Record) => boolean) | undefined;
        if (rowDragRender && rowDragRender.draggableProps && rowDragRender.draggableProps.isDragDisabled) {
          isDragDisabled = rowDragRender.draggableProps.isDragDisabled;
        }
        let selected = multiDragSelectMode !== MultiDragSelectMode.checkbox
          ? selectedDragRows
          : dataSet.currentSelected.filter(r => !(isFunction(isDragDisabled) ? isDragDisabled(r) : isDragDisabled));
        // 升序
        selected = selected.sort((a, b) => a.index - b.index);
        const { draggableId } = resultBefore;
        const destinationIndex = resultBefore.destination.index;
        let recordsSourceIndex = resultBefore.source.index;
        let recordsToIndex = destinationIndex;
        // 若存在没有展示的 delete 数据，则需要对数据的起点落点做校正
        if (!showRemovedRow && records.length !== data.length) {
          // 操作的数据在 records 中的真实起落点索引
          recordsSourceIndex = records.findIndex(record => String(record.key) === draggableId);
          const recordTo = data.find((_, index) => index === destinationIndex);
          recordsToIndex = recordTo ? records.findIndex(record => record === recordTo) : -1;
        }
        const dragRecord = selected.find(record => String(record.key) === draggableId);
        if (rowDraggable === 'multiDrag' && selected.length > 1 && dragRecord) {
          // 选中行之间顺序不变，作为一个整体调整顺序
          const selectedAfterTo = selected.filter(r => records.indexOf(r) > recordsToIndex);
          const selectedBeforeTo = selected.filter(r => records.indexOf(r) < recordsToIndex);
          const recordsToIndexSelect = selected.find(r => records.indexOf(r) === recordsToIndex);
          selectedAfterTo.reverse().forEach((record) => {
            this.reorderDataSet(
              records.indexOf(record),
              recordsToIndex + (recordsToIndex > recordsSourceIndex ? 1 : 0),
            );
          });
          selectedBeforeTo.forEach((record) => {
            this.reorderDataSet(
              records.indexOf(record),
              recordsToIndex - (recordsToIndex > recordsSourceIndex ? 0 : 1),
            );
          });
          if (recordsToIndexSelect) {
            this.reorderDataSet(
              records.indexOf(recordsToIndexSelect),
              recordsToIndex,
            );
          }
        } else {
          this.reorderDataSet(
            recordsSourceIndex,
            recordsToIndex,
          );
        }
        this.clearSortInfo();
      }
    }
    /**
     * 相应变化后的数据
     */
    const onDragEndFun = onDragEnd || (dragDropContextProps ? dragDropContextProps.onDragEnd : undefined) as Function | undefined;
    if (onDragEndFun) {
      onDragEndFun(this.tableStore.dataSet, toJS(this.tableStore.columns), resultBefore, provided);
    }
  }

  @autobind
  handleBodyScroll(e: React.SyntheticEvent) {
    const { currentTarget } = e;
    const handle = () => {
      this.handleBodyScrollTop(e, currentTarget);
      this.handleBodyScrollLeft(e, currentTarget);
      const { tableStore } = this;
      if (tableStore.virtual && tableStore.isFinishChooseCell && this.rangeBorder) {
        this.rangeBorder.style.display = 'none';
      }
    };
    if (isStickySupport()) {
      handle();
    } else {
      e.persist();
      this.scrollId = raf(handle);
    }
  }

  handleBodyScrollTop(e, currentTarget) {
    const { target } = e;
    const { tableStore } = this;
    if (
      // (isStickySupport() && !tableStore.virtual) ||
      // (![TableHeightType.fixed, TableHeightType.flex].includes(tableStore.heightType)) ||
      !tableStore.overflowY ||
      currentTarget !== target ||
      target === this.tableFootWrap
    ) {
      return;
    }
    const { scrollTop } = target;
    this.setScrollTop(scrollTop, target);
  }

  handleBodyScrollLeft(e, currentTarget) {
    const { target } = e;
    const { tableStore } = this;
    if (
      !tableStore.overflowX ||
      currentTarget !== target ||
      target === this.fixedColumnsBodyRight ||
      target === this.fixedColumnsBodyLeft
    ) {
      return;
    }
    const { scrollLeft } = target;
    this.setScrollLeft(scrollLeft, target);
  }

  setScrollPositionClassName(target?: any): void {
    const { tableStore } = this;
    if (tableStore.isAnyColumnsLock && tableStore.overflowX) {
      const node = target || this.tableBodyWrap || this.tableContentWrap;
      if (node) {
        const scrollToLeft = node.scrollLeft === 0;
        const table = node.querySelector('table');
        const scrollToRight = table && node.scrollLeft >= table.offsetWidth - node.offsetWidth;
        if (scrollToLeft && scrollToRight) {
          this.setScrollPosition(ScrollPosition.both);
        } else if (scrollToLeft) {
          this.setScrollPosition(ScrollPosition.left);
        } else if (scrollToRight) {
          this.setScrollPosition(ScrollPosition.right);
        } else {
          this.setScrollPosition(ScrollPosition.middle);
        }
      }
    }
  }

  @action
  setScrollPosition(position: ScrollPosition): void {
    const { tableStore } = this;
    if (tableStore.scrollPosition !== position) {
      tableStore.scrollPosition = position;
    }
  }

  renderTable(
    hasHeader: boolean,
    hasBody: boolean,
    hasFooter: boolean,
    lock?: ColumnLock,
    virtual?: boolean,
  ): ReactNode {
    const { tableStore } = this;
    const columnGroups = (() => {
      if (lock === ColumnLock.right) {
        return tableStore.rightColumnGroups;
      }
      if (lock) {
        return tableStore.leftColumnGroups;
      }
      return tableStore.columnGroups;
    })();

    /* eslint-disable react/no-this-in-sfc */
    const wrapper = (snapshot?: DroppableStateSnapshot, dragRowHeight?: number) => (
      <TableWrapper
        key="tableWrapper"
        lock={lock}
        hasBody={hasBody}
        hasHeader={hasHeader}
        hasFooter={hasFooter}
        columnGroups={columnGroups}
        getCopyBodyRef={this.saveRangeBorderRef}
        getExpandBodyRef={this.saveExpandBorderRef}
      >
        {hasHeader && this.getTableHeader(lock)}
        {hasBody && this.getTableBody(columnGroups, lock, snapshot, dragRowHeight)}
        {hasFooter && this.getTableFooter(columnGroups, lock)}
      </TableWrapper>
    );
    /* eslint-enable react/no-this-in-sfc */
    const virtualWrapper = virtual ? <VirtualWrapper>{wrapper}</VirtualWrapper> : wrapper();
    if (hasBody && tableStore.rowDraggable) {
      const { dragDropContextProps } = this.props;
      if (tableStore.customDragDropContenxt) {
        return virtualWrapper;
      }
      return (
        <DragDropContext
          {...dragDropContextProps}
          onBeforeCapture={this.handleBeforeDragCapture}
          onDragStart={this.handleDragStart}
          onDragUpdate={this.handleDragUpdate}
          onDragEnd={this.handleDragEnd}
          key='drag-drop-context'
        >
          {virtualWrapper}
        </DragDropContext>
      );
    }
    return virtualWrapper;
  }

  getHeader(): ReactNode {
    const {
      props: { header, dataSet },
    } = this;
    if (header) {
      const { prefixCls } = this;
      const data = dataSet ? dataSet.records : [];
      return (
        <div key="header" className={`${prefixCls}-header`}>
          {typeof header === 'function' ? header(data) : header}
        </div>
      );
    }
  }

  getFooter(): ReactNode | undefined {
    const {
      props: { footer, dataSet },
    } = this;
    if (footer) {
      const { prefixCls } = this;
      const data = dataSet ? dataSet.records : [];
      return (
        <div key="footer" className={`${prefixCls}-footer`}>
          {typeof footer === 'function' ? footer(data) : footer}
        </div>
      );
    }
  }

  getArrangeValue(): ReactNode | undefined {
    const {
      tableStore: { arrangeValue, clipboard, startChooseCell, endChooseCell },
    } = this;
    if (clipboard && clipboard.copy && clipboard.arrangeCalc && arrangeValue) {
      const { prefixCls } = this;
      const { count, avg, sum, max, min } = arrangeValue;
      if (isFunction(clipboard.arrangeCalc)) {
        return clipboard.arrangeCalc(arrangeValue);
      }
      if (clipboard.arrangeCalc && startChooseCell && endChooseCell) {
        return (
          <div key="arrangeValue" className={`${prefixCls}-arrangeValue`}>
            <span>{$l('Table', 'arrange_count')}：{count}</span>
            <span>{$l('Table', 'arrange_sum')}：{sum}</span>
            <span>{$l('Table', 'arrange_avg')}：{avg}</span>
            <span>{$l('Table', 'arrange_max')}：{max}</span>
            <span>{$l('Table', 'arrange_min')}：{min}</span>
          </div >
        );
      }
    }
  }

  getPagination(position: TablePaginationPosition): ReactElement<PaginationProps> | undefined {
    const {
      props: { dataSet, selectionMode },
      prefixCls,
      tableStore: { pagination, showSelectionTips, showCachedTips },
    } = this;
    if (pagination !== false && dataSet && dataSet.paging) {
      const paginationPosition = getPaginationPosition(pagination);
      if (paginationPosition === TablePaginationPosition.both || paginationPosition === position) {
        const paginationProps = omit(pagination, 'position');
        return (
          <Pagination
            key={`pagination-${position}`}
            {...paginationProps}
            className={classNames(`${prefixCls}-pagination`, paginationProps.className, { [`${prefixCls}-pagination-with-selection-tips`]: showSelectionTips || showCachedTips })}
            dataSet={dataSet}
          >
            {selectionMode !== SelectionMode.none && dataSet.selection === DataSetSelection.multiple && <SelectionTips />}
          </Pagination>
        );
      }
    }
  }

  getBottomSummaryBar(): ReactNode | undefined {
    const {
      props: {
        summaryFieldsLimit,
        summaryBarFieldWidth,
        summaryBar: summaryBarProp,
        summaryBarConfigProps,
      },
      tableStore: { queryBar },
    } = this;
    const summaryBar = this.showBottomSummaryBar ? (
      <TableSummaryBar
        summaryFieldsLimit={summaryFieldsLimit}
        summaryBarFieldWidth={summaryBarFieldWidth}
        summaryBar={summaryBarProp}
        summaryBarConfigProps={summaryBarConfigProps}
        queryBar={queryBar}
      />
    ) : undefined;
    return summaryBar;
  }

  getTable(lock?: ColumnLock): ReactNode {
    const { props, tableStore } = this;
    const { overflowX, heightType, hasFooter: footer, virtual } = tableStore;
    let tableHead: ReactNode;
    let tableBody: ReactNode;
    let tableFooter: ReactNode;
    if (virtual || (!isStickySupport() && overflowX) || [TableHeightType.flex, TableHeightType.fixed].includes(heightType) || tableStore.height !== undefined) {
      const { prefixCls } = this;
      let tableHeadRef;
      let tableBodyRef;
      let tableFootRef;
      if (!lock) {
        tableHeadRef = node => (this.tableHeadWrap = node);
        tableFootRef = node => (this.tableFootWrap = node);
        tableBodyRef = node => (this.tableBodyWrap = node);
      } else if (lock === ColumnLock.right) {
        tableBodyRef = (node) => {
          this.fixedColumnsBodyRight = node;
          if (node) {
            this.syncSize();
          }
        };
      } else {
        tableBodyRef = (node) => {
          this.fixedColumnsBodyLeft = node;
          if (node) {
            this.syncSize();
          }
        };
      }
      const style: CSSProperties | undefined = lock ? {
        width: pxToRem(lock === ColumnLock.right
          ? (tableStore.rightColumnGroups.width - 1 + (tableStore.overflowY ? measureScrollbar() : 0))
          : tableStore.leftColumnGroups.width, true),
        marginLeft: lock === ColumnLock.right ? pxToRem(1) : undefined,
      } : undefined;

      tableHead = (
        <div
          key="tableHead"
          ref={tableHeadRef}
          className={`${prefixCls}-head`}
          style={style}
          data-scrollbar="hover"
          data-scrollbar-track={tableStore.border ? 'true' : undefined}
        >
          {this.renderTable(true, false, false, lock)}
        </div>
      );
      if (lock !== ColumnLock.right || !onlyCustomizedColumn(tableStore)) {
        const body = this.renderTable(false, true, false, lock, virtual);
        tableBody = (
          <TableBody
            key="tableBody"
            getRef={tableBodyRef}
            lock={lock}
            onScroll={this.handleBodyScroll}
            style={pick(props.style, ['maxHeight', 'minHeight'])}
          >
            {body}
          </TableBody>
        );
      }

      if (footer) {
        tableFooter = (
          <div
            key="tableFooter"
            ref={tableFootRef}
            className={`${prefixCls}-foot`}
            data-scrollbar="hover"
            data-scrollbar-track={tableStore.border ? 'true' : undefined}
            style={style}
            onScroll={this.handleBodyScroll}
          >
            {this.renderTable(false, false, true, lock)}
          </div>
        );
      }
    } else {
      tableBody = this.renderTable(true, true, footer, lock);
    }
    return [tableHead, tableBody, tableFooter];
  }

  getLeftFixedTable(): ReactNode {
    return (
      <StickyShadow position="left">
        {this.getTable(ColumnLock.left)}
      </StickyShadow>
    );
  }

  getRightFixedTable(): ReactNode {
    return (
      <StickyShadow position="right">
        {this.getTable(ColumnLock.right)}
      </StickyShadow>
    );
  }

  getTableBody(columnGroups: ColumnGroups, lock?: ColumnLock, snapshot?: DroppableStateSnapshot, dragRowHeight?: number): ReactNode {
    const {
      tableStore: { performanceEnabled },
      props: {
        bodyExpandable,
      },
    } = this;
    const tBodyProps: TableTBodyProps = {
      key: 'tbody',
      lock,
      columnGroups,
      snapshot,
      dragRowHeight,
    };
    const body = bodyExpandable ? <ExpandableTableTBody {...tBodyProps} /> : <TableTBody {...tBodyProps} />;
    return performanceEnabled ? <Profiler>{body}</Profiler> : body;
  }

  getTableHeader(lock?: ColumnLock): ReactNode {
    const { showHeader, queryFields } = this.props;
    return showHeader || this.tableStore.customizable ? (
      <TableHeader key="thead" lock={lock} queryFields={queryFields} />
    ) : undefined;
  }

  getTableFooter(columnGroups: ColumnGroups, lock?: ColumnLock): ReactNode {
    return <TableFooter key="tfoot" lock={lock} columnGroups={columnGroups} />;
  }

  getStyleHeight(): number | undefined {
    const { style } = this.props;
    if (style) {
      return toPx(style.height);
    }
  }

  syncSizeInFrame(width: number = this.getWidth()) {
    if (this.nextFrameActionId !== undefined) {
      raf.cancel(this.nextFrameActionId);
    }
    this.nextFrameActionId = raf(this.syncSize.bind(this, width));
  }

  @autobind
  @action
  syncSize(width: number = this.getWidth()) {
    const { element, tableStore } = this;
    if (tableStore.hidden || !element || !element.offsetParent) {
      return;
    }
    tableStore.width = Math.floor(width);
    const { prefixCls } = this;
    const tableHeader: HTMLTableSectionElement | null = tableStore.props.showHeader ? element.querySelector(
      `.${prefixCls}-thead`,
    ) : null;
    const tableFooter: HTMLDivElement | null = tableStore.hasFooter ? element.querySelector(`.${prefixCls}-tfoot`) : null;
    if (tableStore.cellVerticalSize === undefined) {
      tableStore.cellVerticalSize = getCellVerticalSize(element, prefixCls);
    }
    tableStore.screenHeight = document.documentElement.clientHeight;
    tableStore.headerHeight = tableHeader ? getHeight(tableHeader) : 0;
    tableStore.footerHeight = tableFooter ? getHeight(tableFooter) : 0;
    this.setScrollPositionClassName();
    tableStore.editors.forEach(editor => editor.collapsePopupIfCellInvisible());
  }

  @action
  initDefaultExpandedRows(root?: Record) {
    const {
      tableStore,
      props: { dataSet, defaultRowExpanded },
    } = this;
    if (tableStore.isTree && defaultRowExpanded) {
      const records = root ? root.treeReduce<Record[]>((all, record) => all.concat(record), []) : dataSet;
      records.forEach((record) => {
        if (record.children) {
          record.isExpanded = true;
        }
      });
    }
  }

  handleHeightTypeChange(immediate?: boolean) {
    this.disconnect();
    if (immediate) {
      this.syncSize();
    } else {
      this.syncSizeInFrame();
    }
    this.connect();
  }

  getWidth(): number {
    const { wrapper } = this;
    if (wrapper) {
      return wrapper.offsetWidth;
    }
    return 0;
  }

  public getHeaderGroups(): Group[] {
    return this.tableStore.groupedDataWithHeader;
  }

  public getGroups(): Group[] {
    return this.tableStore.groupedData;
  }

  public setColumnWidth(width: number, indexOrKeyOrName: number | string, saveToCustomization = true) {
    const { tableStore } = this;
    const target = tableStore.findColumnGroup(indexOrKeyOrName);
    if (target) {
      tableStore.setColumnWidth(target, width, saveToCustomization);
    }
  }

  public setScrollTop(scrollTop: number, target?: HTMLElement) {
    if (scrollTop !== this.lastScrollTop) {
      const { tableStore, fixedColumnsBodyLeft, tableBodyWrap, fixedColumnsBodyRight, tableContentWrap } = this;
      if (fixedColumnsBodyLeft && target !== fixedColumnsBodyLeft) {
        fixedColumnsBodyLeft.scrollTop = scrollTop;
      }
      if (tableBodyWrap && target !== tableBodyWrap) {
        tableBodyWrap.scrollTop = scrollTop;
      }
      if (fixedColumnsBodyRight && target !== fixedColumnsBodyRight) {
        fixedColumnsBodyRight.scrollTop = scrollTop;
      }
      if (tableContentWrap && target !== tableContentWrap) {
        tableContentWrap.scrollTop = scrollTop;
      }
      tableStore.editors.forEach(editor => editor.collapsePopupIfCellInvisible());
      // 修复行内编辑开启虚拟滚动，编辑框会跟着滚动条移动的问题。
      if (isStickySupport() && tableStore.virtual && tableStore.inlineEdit) {
        tableStore.editors.forEach((editor) => {
          if (editor.cellNode) {
            defer(() => editor.alignEditor(editor.cellNode));
          }
        });
      }
      this.lastScrollTop = scrollTop;
      tableStore.setLastScrollTop(scrollTop);
      if (target) {
        const { onScrollTop } = this.props;
        if (onScrollTop) {
          onScrollTop(scrollTop, () => {
            const { groupedData, rowMetaData } = tableStore;
            let start = -1;
            let end = -1;
            let index = 0;
            if (rowMetaData) {
              rowMetaData.some(((meta) => {
                const { offset, height } = meta;
                if (start === -1 && (offset + height) >= scrollTop) {
                  start = index;
                }
                if (end === -1 && offset >= (target.clientHeight + scrollTop)) {
                  end = index;
                  return true;
                }
                index += 1;
                return false;
              }));
            } else {
              const trs = Array.from(target.querySelectorAll('tr'));
              trs.some((tr) => {
                const { offsetTop, offsetHeight } = tr;
                if (start === -1 && (offsetTop + offsetHeight) >= scrollTop) {
                  start = index;
                }
                if (end === -1 && offsetTop >= (target.clientHeight + scrollTop)) {
                  end = index;
                  return true;
                }
                index += 1;
                return false;
              });
            }
            if (end === -1) {
              end = index;
            }
            return {
              groups: groupedData,
              start,
              end,
            };
          });
        }
      }
    }
  }

  public setScrollLeft(scrollLeft: number, target?: HTMLElement) {
    if (scrollLeft !== this.lastScrollLeft) {
      const { tableStore } = this;
      const { tableHeadWrap, tableBodyWrap, tableFootWrap, tableContentWrap } = this;
      if (isStickySupport()) {
        tableStore.editors.forEach((editor) => {
          if (editor.lock && editor.cellNode) {
            if (tableStore.inlineEdit) {
              editor.alignEditor(editor.cellNode);
            } else {
              editor.hideEditor();
            }
          }
        });
      }
      if (tableHeadWrap && target !== tableHeadWrap) {
        tableHeadWrap.scrollLeft = scrollLeft;
      }
      if (tableBodyWrap && target !== tableBodyWrap) {
        tableBodyWrap.scrollLeft = scrollLeft;
      }
      if (tableFootWrap && target !== tableFootWrap) {
        tableFootWrap.scrollLeft = scrollLeft;
      }
      if (tableContentWrap && target !== tableContentWrap) {
        tableContentWrap.scrollLeft = scrollLeft;
      }
      tableStore.editors.forEach(editor => editor.collapsePopupIfCellInvisible());
      this.setScrollPositionClassName(target);
      this.lastScrollLeft = scrollLeft;
      tableStore.setLastScrollLeft(scrollLeft);
      if (target) {
        const { onScrollLeft } = this.props;
        if (onScrollLeft) {
          onScrollLeft(scrollLeft, () => {
            const { groupedDataWithHeader, columnGroups } = tableStore;
            let start = -1;
            let end = -1;
            let leftLocks = 0;
            let leftWidth = 0;
            let index = 0;
            const rightWidth = tableStore.rightColumnGroups.columns.reduce<number>((width, column) => (
              column.key === CUSTOMIZED_KEY ? width : width + column.width
            ), 0);
            columnGroups.columns.some((colGroup) => {
              if (colGroup.lock !== ColumnLock.right) {
                if (colGroup.lock === ColumnLock.left) {
                  leftLocks += 1;
                  leftWidth += colGroup.width;
                } else {
                  if (start === -1 && (colGroup.left + colGroup.width - leftWidth) >= scrollLeft) {
                    start = index;
                  }
                  if (end === -1 && colGroup.left >= (target.clientWidth - rightWidth + scrollLeft)) {
                    end = index;
                    return true;
                  }
                }
                index += 1;
              }
              return false;
            });
            if (end === -1) {
              end = index;
            }
            return {
              groups: groupedDataWithHeader,
              start: start - leftLocks,
              end: end - leftLocks,
            };
          });
        }
      }
    }
  }
}
