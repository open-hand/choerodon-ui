import React, { FunctionComponent, Key, MouseEvent, ReactElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { action, has, remove, set, toJS } from 'mobx';
import noop from 'lodash/noop';
import defaultTo from 'lodash/defaultTo';
import isObject from 'lodash/isObject';
import Collapse from 'choerodon-ui/lib/collapse';
import CollapsePanel from 'choerodon-ui/lib/collapse/CollapsePanel';
import { getColumnKey, getColumnLock } from '../utils';
import ColumnGroups from './column-groups';
import DataSet from '../../data-set/DataSet';
import Record from '../../data-set/Record';
import { treeReduce } from '../../_util/treeUtils';
import { ColumnProps } from '../Column';
import TableContext, { TableContextValue } from '../TableContext';
import { $l } from '../../locale-context';
import Button from '../../button/Button';
import { ButtonColor, FuncType } from '../../button/enum';
import { Size } from '../../core/enum';
import { normalizeGroupColumns } from '../TableStore';
import Form from '../../form/Form';
import ObserverNumberField from '../../number-field/NumberField';
import ObserverSelectBox from '../../select-box/SelectBox';
import ObserverSelect from '../../select/Select';
import ObserverTextField from '../../text-field';
import Option from '../../option/Option';
import { TableHeightType } from '../enum';
import { LabelLayout } from '../../form/enum';
import { ShowHelp } from '../../field/enum';
import { ViewMode } from '../../radio/enum';
import Icon from '../../icon';
import Tooltip from '../../tooltip/Tooltip';
import { ModalChildrenProps } from '../../modal/interface';
import BoardContext from '../../board/BoardContext';
import ColumnsVisibilityControl from './column-groups/ColumnsVisibilityControl';

function normalizeColumnsToTreeData(columns: ColumnProps[]): object[] {
  return [...treeReduce<Map<Key, object>, ColumnProps>(columns, (map, column, _sort, parentColumn) => {
    if (!column.__tableGroup || (!column.children && column.__group)) {
      const key = column.__originalKey || getColumnKey(column);
      map.set(key, {
        key,
        parentKey: parentColumn && (parentColumn.__originalKey || getColumnKey(parentColumn)),
        lock: getColumnLock(column.lock),
        width: column.width,
        header: column.header,
        title: column.title,
        hidden: !!column.hidden,
        name: column.name,
        sort: column.sort,
        titleEditable: column.titleEditable,
        hideable: column.hideable,
        draggable: column.draggable,
      });
    }
    return map;
  }, new Map()).values()];
}

function diff(height = 0): number {
  if (typeof document !== 'undefined') {
    return document.documentElement.clientHeight - height;
  }
  return 0;
}

const HEIGHT_CHANGE_KEY = '__heightChange__';

export interface CustomizationSettingsProps {
  modal?: ModalChildrenProps;
  context: TableContextValue;
}

const CustomizationSettings: FunctionComponent<CustomizationSettingsProps> = function CustomizationSettings(props) {
  const { modal, context } = props;
  const { customizedDS } = useContext(BoardContext);
  const boardCusCurrent = customizedDS && customizedDS.current;
  const { handleOk, handleCancel } = modal || { update: noop, handleOk: noop };
  const { prefixCls, tableStore } = context;
  const { leftOriginalColumns, originalColumns, rightOriginalColumns, customized, customizedBtn, dataSet } = tableStore;
  const [customizedColumns, setCustomizedColumns] = useState<ColumnProps[]>(() => [...leftOriginalColumns, ...originalColumns, ...rightOriginalColumns]);
  const customizedRenderer = tableStore.getConfig('customizedRenderer');
  const tableRecord: Record = useMemo(() => new DataSet({
    data: [
      {
        heightType: customized.heightType,
        height: tableStore.totalHeight,
        heightDiff: diff(tableStore.totalHeight),
        aggregation: tableStore.aggregation,
        size: tableStore.size,
        parityRow: tableStore.parityRow,
        aggregationExpandType: tableStore.aggregationExpandType,
        pageSize: String(customized.pageSize || dataSet.pageSize),
        viewName: boardCusCurrent ? boardCusCurrent.get('viewName') : '列表视图',
      },
    ],
    events: {
      update({ record, name, value }) {
        record.setState(HEIGHT_CHANGE_KEY, (record.getState(HEIGHT_CHANGE_KEY) || 0) + 1);
        const { tempCustomized, props: { columns, children } } = tableStore;
        if (tempCustomized) {
          set(tempCustomized, name, value);
          if (name === 'heightType') {
            if (value === TableHeightType.fixed) {
              set(tempCustomized, 'height', record.get('height'));
            } else if (value === TableHeightType.flex) {
              set(tempCustomized, 'heightDiff', record.get('heightDiff'));
            }
          } else if (name === 'height' && record.get('heightType') === TableHeightType.fixed) {
            record.set('heightDiff', diff(value));
            set(tempCustomized, 'heightType', TableHeightType.fixed);
          } else if (name === 'heightDiff' && record.get('heightType') === TableHeightType.flex) {
            record.set('height', diff(value));
            set(tempCustomized, 'heightType', TableHeightType.flex);
          } else if (name === 'aggregation') {
            const [left, center, right] = normalizeGroupColumns(tableStore, columns, children, value, tempCustomized.columns);
            setCustomizedColumns([...left, ...center, ...right]);
          }
        }
        record.setState(HEIGHT_CHANGE_KEY, record.getState(HEIGHT_CHANGE_KEY) - 1);
        if (record.getState(HEIGHT_CHANGE_KEY) === 0) {
          tableStore.node.handleHeightTypeChange();
          record.setState(HEIGHT_CHANGE_KEY, undefined);
        }
      },
    },
  }).current!, [tableStore, boardCusCurrent, customized]);
  useEffect(() => {
    setCustomizedColumns([...leftOriginalColumns, ...originalColumns, ...rightOriginalColumns]);
  }, [leftOriginalColumns, originalColumns, rightOriginalColumns]);
  const columnDataSet = useMemo(() => new DataSet({
    data: normalizeColumnsToTreeData(customizedColumns),
    paging: false,
    primaryKey: 'key',
    idField: 'key',
    parentField: 'parentKey',
    fields: [
      { name: 'lock', group: true },
    ],
    events: {
      update({ record, name, value }) {
        if (name === 'hidden') {
          const { children: records } = record;
          if (records) {
            records.forEach(child => child.set(name, value));
          }
        }
        const { tempCustomized } = tableStore;
        if (tempCustomized) {
          const { key } = record;
          if (!tempCustomized.columns[key]) {
            tempCustomized.columns[key] = {};
          }
          tempCustomized.columns[key][name] = value;
        }
      },
    },
  }), [customizedColumns, tableStore]);
  const handleRestoreTable = useCallback(action((e: MouseEvent<any>) => {
    e.stopPropagation();
    if (tableStore.heightChangeable) {
      const { tempCustomized } = tableStore;
      remove(tempCustomized, 'height');
      remove(tempCustomized, 'heightDiff');
      set(tempCustomized, 'heightType', undefined);
      tableStore.node.handleHeightTypeChange(true);
      const { totalHeight } = tableStore;
      tableRecord.init({
        heightType: undefined,
        height: totalHeight,
        heightDiff: diff(totalHeight),
      });
    }
    tableRecord.set('pageSize', String(dataSet.props.pageSize));
  }), [dataSet, tableRecord, tableStore]);
  const handleRestoreColumns = useCallback(action((e: MouseEvent<any>) => {
    e.stopPropagation();
    const { props: { columns, children } } = tableStore;
    const aggregation = tableRecord.get('aggregation');
    const [left, center, right] = normalizeGroupColumns(tableStore, columns, children, aggregation);
    setCustomizedColumns([...left, ...center, ...right]);
    tableStore.tempCustomized.columns = {};
  }), [tableRecord, tableStore]);
  const handleOption = useCallback(() => ({
    className: `${prefixCls}-customization-option`,
  }), [prefixCls]);
  const handleCollapseChange = useCallback(action((key: string | string[]) => {
    tableStore.customizedActiveKey = ([] as string[]).concat(key);
  }), [tableStore]);
  useEffect(action(() => {
    tableStore.tempCustomized = {
      height: tableStore.totalHeight,
      heightDiff: diff(tableStore.totalHeight),
      ...toJS(customized),
    };
  }), [tableStore, customized]);

  const handleOkCallback = useCallback(action((props?: { params?: any }) => {
    const { params } = props || {};
    const beforePageSize = dataSet.pageSize;
    const { tempCustomized, aggregation, props: { onAggregationChange } } = tableStore;
    tableStore.tempCustomized = { columns: {} };
    if (has(tempCustomized, 'heightType') && tempCustomized.heightType === undefined) {
      remove(tempCustomized, 'heightType');
    }
    tableStore.saveCustomized(tempCustomized, { columnDataSet, params });
    tableStore.initColumns();
    tableStore.node.handleHeightTypeChange();
    const { aggregation: customAggregation, pageSize } = tempCustomized;
    if (onAggregationChange && customAggregation !== undefined && customAggregation !== aggregation) {
      onAggregationChange(customAggregation);
    }
    if (pageSize && (beforePageSize !== Number(pageSize))) {
      dataSet.pageSize = Number(pageSize);
      dataSet.currentPage = 1;
      dataSet.query(1, undefined, true);
    }
  }), [dataSet, columnDataSet, tableStore]);
  const handleCancelCallback = useCallback(action(() => {
    tableStore.tempCustomized = { columns: {} };
    tableStore.node.handleHeightTypeChange();
  }), [tableStore]);

  const getTempCustomized = useCallback(() => {
    return tableStore.tempCustomized;
  }, [tableStore]);
  const {
    onCustomizedSaveBefore,
    onCancelBefore,
    customRenderNode,
  } = useMemo(() => {
    if (!customizedDS && typeof customizedRenderer === 'function' && tableStore.props.customizedCode) {
      return customizedRenderer(
        tableStore.props.customizedCode,
        customized,
        'Table',
        {
          loadCustomized: tableStore.loadCustomized,
          getTempCustomized,
          modal,
          handleOk: handleOkCallback,
          handleCancel: handleCancelCallback,
        },
      ) || {};
    }
    return {};
  }, [customizedDS, tableStore, customizedRenderer, customized, getTempCustomized, modal, handleOkCallback, handleCancelCallback]);

  useEffect(() => {
    if (handleOk) {
      handleOk(action(async () => {
        let result;
        if (typeof onCustomizedSaveBefore === 'function') {
          result = await onCustomizedSaveBefore(tableStore.tempCustomized);
          if (result === false) {
            return false;
          }
        }
        handleOkCallback(result);
      }));
    }
    if (handleCancel) {
      handleCancel(action(async () => {
        if (typeof onCancelBefore === 'function') {
          await onCancelBefore();
        }
        handleCancelCallback();
      }));
    }
  }, [handleOk, handleCancel, tableStore, handleOkCallback, handleCancelCallback, onCustomizedSaveBefore, onCancelBefore]);
  const renderIcon = useCallback(({ isActive }) => <Icon type={isActive ? 'expand_more' : 'navigate_next'} />, []);
  const tableSettings: ReactElement[] = [];
  const globalPagination = tableStore.getConfig('pagination');
  const tablePagination = (isObject(tableStore.pagination) || tableStore.pagination === false) ? tableStore.pagination : {};
  const pageSizeOptions = (tablePagination && tablePagination.pageSizeOptions) || (globalPagination && globalPagination.pageSizeOptions) || ['10', '20', '50', '100'];
  const maxPageSize = useMemo(() => Math.max(defaultTo((tablePagination && 'maxPageSize' in tablePagination) ? tablePagination.maxPageSize : (globalPagination ? globalPagination.maxPageSize : undefined), 100), ...pageSizeOptions.map(size => Number(size)))
    , [globalPagination, tableStore.pagination, pageSizeOptions]);
  const handlePageSizeBeforeChange = useCallback((value): boolean | Promise<boolean> => {
    if (value < 1 || value > maxPageSize) {
      return false;
    }
    return true;
  }, []);

  if (tableStore.pageSizeChangeable) {
    tableSettings.push(
      <ObserverSelect
        searchable={false}
        key="page-size-select"
        label="分页设置"
        labelLayout={LabelLayout.float}
        onBeforeChange={handlePageSizeBeforeChange}
        name='pageSize'
        clearButton={false}
        combo
        restrict="0-9"
        size={Size.small}
      >
        {pageSizeOptions.map(option => (
          <ObserverSelect.Option key={option} value={option}>
            {option}
          </ObserverSelect.Option>))}
      </ObserverSelect>,
    );
  }
  if (tableStore.heightChangeable) {
    const tableHeightType = tableRecord.get('heightType');
    tableSettings.push(
      <ObserverSelectBox key="heightType" vertical name="heightType" label={$l('Table', 'height_settings')} onOption={handleOption}>
        <Option value={TableHeightType.auto}>
          {$l('Table', 'auto_height')}
        </Option>
        <Option value={TableHeightType.fixed}>
          <span className={`${prefixCls}-customization-option-label`}>
            {$l('Table', 'fixed_height')}
          </span>
          <ObserverNumberField
            className={`${prefixCls}-customization-option-input`}
            labelLayout={LabelLayout.none}
            name="height"
            disabled={tableHeightType !== TableHeightType.fixed}
            step={1}
          />
        </Option>
        <Option value={TableHeightType.flex}>
          <span className={`${prefixCls}-customization-option-label`}>
            {$l('Table', 'flex_height')}
          </span>
          <ObserverNumberField
            groupClassName={`${prefixCls}-customization-option-input`}
            labelLayout={LabelLayout.none}
            name="heightDiff"
            disabled={tableHeightType !== TableHeightType.flex}
            showHelp={ShowHelp.tooltip}
            help={$l('Table', 'flex_height_help')}
            step={1}
          />
        </Option>
      </ObserverSelectBox>,
    );
  }
  if (tableRecord.get('aggregation')) {
    tableSettings.push(
      <ObserverSelectBox key="aggregationExpandType" name="aggregationExpandType" label={$l('Table', 'row_expand_settings')}>
        <Option value="cell">
          {$l('Table', 'expand_cell')}
        </Option>
        <Option value="row">
          {$l('Table', 'expand_row')}
        </Option>
        <Option value="column">
          {$l('Table', 'expand_column')}
        </Option>
      </ObserverSelectBox>,
    );
  }

  return (
    <TableContext.Provider value={context}>
      {customRenderNode}
      <Collapse
        activeKey={tableStore.customizedActiveKey.slice()}
        onChange={handleCollapseChange}
        expandIcon={renderIcon}
        expandIconPosition="text-right"
        className={`${prefixCls}-customization`}
        ghost
      >
        <CollapsePanel
          header={
            <span className={`${prefixCls}-customization-panel-title`}>
              {$l('Table', 'display_settings')}
            </span>
          }
          key="display"
        >
          <Form className={`${prefixCls}-customization-form`} record={tableRecord} labelLayout={LabelLayout.float}>
            {
              tableStore.hasAggregationColumn && (tableStore.props.onAggregationChange || tableStore.props.aggregation === undefined) && (
                <ObserverSelectBox name="aggregation" label={$l('Table', 'view_display')} mode={ViewMode.button}>
                  <Option value={false} className={`${prefixCls}-customization-select-view-option`}>
                    <Tooltip title={$l('Table', 'tiled_view')} placement="top">
                      <div className={`${prefixCls}-customization-select-view-option-inner ${prefixCls}-customization-not-aggregation`} />
                    </Tooltip>
                  </Option>
                  <Option value className={`${prefixCls}-customization-select-view-option`}>
                    <Tooltip title={$l('Table', 'aggregation_view')} placement="top">
                      <div className={`${prefixCls}-customization-select-view-option-inner ${prefixCls}-customization-aggregation`} />
                    </Tooltip>
                  </Option>
                </ObserverSelectBox>
              )
            }
            <ObserverSelectBox name="size" label={$l('Table', 'density_display')} mode={ViewMode.button}>
              <Option value={Size.default} className={`${prefixCls}-customization-select-view-option`}>
                <Tooltip title={$l('Table', 'normal')} placement="top">
                  <div className={`${prefixCls}-customization-select-view-option-inner ${prefixCls}-customization-size-default`} />
                </Tooltip>
              </Option>
              <Option value={Size.small} className={`${prefixCls}-customization-select-view-option`}>
                <Tooltip title={$l('Table', 'compact')} placement="top">
                  <div className={`${prefixCls}-customization-select-view-option-inner ${prefixCls}-customization-size-small`} />
                </Tooltip>
              </Option>
            </ObserverSelectBox>
            <ObserverSelectBox name="parityRow" label={$l('Table', 'parity_row')} mode={ViewMode.button}>
              <Option value={false} className={`${prefixCls}-customization-select-view-option`}>
                <Tooltip title={$l('Table', 'normal')} placement="top">
                  <div className={`${prefixCls}-customization-select-view-option-inner ${prefixCls}-customization-no-parity-row`} />
                </Tooltip>
              </Option>
              <Option value className={`${prefixCls}-customization-select-view-option`}>
                <Tooltip title={$l('Table', 'parity_row')} placement="top">
                  <div className={`${prefixCls}-customization-select-view-option-inner ${prefixCls}-customization-parity-row`} />
                </Tooltip>
              </Option>
            </ObserverSelectBox>
          </Form>
        </CollapsePanel>
        {
          tableSettings.length ? (
            <CollapsePanel
              header={
                <span className={`${prefixCls}-customization-panel-title`}>
                  {$l('Table', 'table_settings')}
                </span>
              }
              key="table"
              extra={
                <Button
                  className={`${prefixCls}-customization-header-button`}
                  color={ButtonColor.primary}
                  funcType={FuncType.flat}
                  size={Size.small}
                  onClick={handleRestoreTable}
                >
                  {$l('Table', 'restore_default')}
                </Button>
              }
            >
              <Form className={`${prefixCls}-customization-form`} record={tableRecord} labelLayout={LabelLayout.float}>
                {customizedBtn ? (
                  <ObserverTextField
                    name="viewName"
                    required
                    label="视图名称"
                  />
                ) : null}
                {tableSettings}
              </Form>
            </CollapsePanel>
          ) : null
        }
        <CollapsePanel
          header={
            <span className={`${prefixCls}-customization-panel-title`}>
              {$l('Table', 'column_settings')}
            </span>
          }
          key="columns"
          extra={
            <Button
              className={`${prefixCls}-customization-header-button`}
              color={ButtonColor.primary}
              funcType={FuncType.flat}
              size={Size.small}
              onClick={handleRestoreColumns}
            >
              {$l('Table', 'restore_default')}
            </Button>
          }
        >
          <ColumnsVisibilityControl
            context={context}
            columnDataSet={columnDataSet}
            columnHideable={tableStore.columnHideable}
          />
          <ColumnGroups dataSet={columnDataSet} />
        </CollapsePanel>
      </Collapse>
    </TableContext.Provider>
  );
};

CustomizationSettings.displayName = 'CustomizationSettings';

export default observer(CustomizationSettings);
