import React, { FunctionComponent, useMemo, useState, useCallback, useContext, useEffect, ReactNode } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { observable, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';
import { FieldType, SortOrder } from 'choerodon-ui/pro/lib/data-set/enum';
import pick from 'lodash/pick';
import classNames from 'classnames';
import Icon from 'choerodon-ui/lib/icon';
import Popover from 'choerodon-ui/lib/popover';
import Tag from 'choerodon-ui/lib/tag';
import { warning } from 'choerodon-ui/dataset/utils';
import DataSet from '../../data-set/DataSet';
import Record from '../../data-set/Record';
import { SortRangeOption, CombineSortConfig } from '../interface';
import TableContext from '../TableContext';
import Select from '../../select';
import SelectBox from '../../select-box';
import Button from '../../button';
import { FuncType, ButtonColor } from '../../button/interface';
import { $l } from '../../locale-context';
import BoardContext from '../../board/BoardContext';
import { ViewMode } from '../../radio/enum';

const { Option } = SelectBox;

interface CombineSortProps {
  dataSet: DataSet,
  prefixCls?: string,
  /**
   * Table设置可排序的列字段
   */
  sortableFieldNames?: string[],
  /**
   * 组合排序配置
   */
  combineSortConfig?: CombineSortConfig;
}

/**
 * 默认前端组合排序
 * @param props 
 */
function defaultCombineSort(props: { dataSet: DataSet, sortInfo: Map<string, SortOrder> }) {
  const { dataSet, sortInfo } = props;
  dataSet.records = dataSet.records.sort((a, b) => {
    const sortKeys = [...sortInfo.keys()];
    for (let index = 0; index < sortKeys.length; index++) {
      const fieldName = sortKeys[index];
      const sortOrder = sortInfo.get(fieldName);
      const aValue = a.get(fieldName);
      const bValue = b.get(fieldName);
      if (typeof aValue === 'string' || typeof bValue === 'string') {
        if (aValue !== bValue) {
          return sortOrder === 'asc'
            ? String(aValue).localeCompare(String(bValue))
            : String(bValue).localeCompare(String(aValue));
        }
      } else if (aValue !== bValue) {
        return sortOrder === 'asc' ? aValue - bValue : bValue - aValue;
      }
      if (index + 1 === sortInfo.size) {
        return 0;
      }
    }
    return 0;
  });
}

const CombineSort: FunctionComponent<CombineSortProps> = function CombineSort(props) {
  const { dataSet, prefixCls, sortableFieldNames, combineSortConfig: sortConfig } = props;
  const {
    fields,
    props: {
      combineSort,
    },
  } = dataSet;

  const sortPrefixCls = `${prefixCls}-combine-sort`;
  const [visible, setVisible] = useState<boolean>(false);
  const [waiting, setWaiting] = useState<boolean>(false);
  const [sortRangeOption, setSortRangeOption] = useState<SortRangeOption>(() => {
    if (!sortConfig) {
      return SortRangeOption.allDataSort;
    }
    if (sortConfig.currentDataSort !== false && sortConfig.allDataSort !== false) {
      return typeof sortConfig.showSortOption === 'string' ? sortConfig.showSortOption : SortRangeOption.allDataSort;
    }
    return sortConfig.currentDataSort !== false ? SortRangeOption.currentDataSort : SortRangeOption.allDataSort;
  });
  const showSortOption = !sortConfig ||
    (!(sortConfig.currentDataSort === false && sortConfig.allDataSort === false) && sortConfig.showSortOption !== false);
  const currentDataSortFunc = sortConfig && typeof sortConfig.currentDataSort ==='function'
    ? sortConfig.currentDataSort
    : defaultCombineSort;

  const { tableStore } = useContext(TableContext);
  const combineSortCustomized = tableStore.props?.combineSortCustomized;
  const { customizedDS, saveCustomized, customizedCode, getConfig } = useContext(BoardContext);
  const customizedLoad = getConfig('customizedLoad');

  const sortFieldOptions = useMemo<DataSet>(() => {
    const sortFieldData: any[] = [];
    if (fields && sortableFieldNames && sortableFieldNames.length > 0) {
      fields.forEach(field => {
        if (sortableFieldNames.includes(field.name)) {
          sortFieldData.push({
            value: field.name,
            meaning: field.get('label') || field.name,
          });
        }
      });
    }
    return new DataSet({
      autoQuery: false,
      autoCreate: false,
      paging: false,
      fields: [
        { name: 'value', type: FieldType.string },
        { name: 'meaning', type: FieldType.string },
      ],
      data: sortFieldData,
    });
  }, [fields, sortableFieldNames]);

  const sortDS = useMemo<DataSet>(() => {
    const { combineSortFieldNames = new Map<string, SortOrder>() } = dataSet;
    const data: any[] = [];
    combineSortFieldNames.forEach((sortOrder, fieldName) => {
      const record = sortFieldOptions.find(record => record.get('value') === fieldName);
      if (record) {
        const field = dataSet.getField(fieldName);
        data.push({
          sortName: fieldName,
          order: sortOrder || (field && field.order) || SortOrder.asc,
        });
      }
    });
    return new DataSet({
      forceValidate: true,
      autoQuery: false,
      autoCreate: true,
      paging: false,
      fields: [
        { name: 'sortName', type: FieldType.string, options: sortFieldOptions },
        { name: 'order', type: FieldType.string, defaultValue: SortOrder.asc },
      ],
      data,
    });
  }, [sortFieldOptions, dataSet, dataSet.combineSortFieldNames, visible]);

  // 加载 board 组件非初始列表视图下的多列排序数据及 objectVersionNumber
  const currentView = customizedDS && customizedDS.current;
  useEffect(() => {
    if (visible && combineSortCustomized === true && customizedCode && currentView && currentView.get('id') !== '__DEFAULT__') {
      let active = true;
      customizedLoad(customizedCode, 'Board', {
        type: 'detail',
        id: currentView.get('id'),
        dataSet,
        combineSortCustomized,
      }).then(res => {
        if (active && res) {
          const dataJson: any = res.dataJson ? pick(JSON.parse(res.dataJson), ['columns', 'combineSort', 'defaultFlag', 'height', 'heightDiff', 'viewName']) : {};
          if (Array.isArray(dataJson.combineSort)) {
            sortDS.loadData(dataJson.combineSort);
          }
          currentView.set({ objectVersionNumber: res.objectVersionNumber, dataJson });
        }
      }).catch(error => warning(false, error.message));
      return () => {
        active = false;
      };
    }
    return undefined;
  }, [visible, combineSortCustomized, customizedCode, currentView, customizedLoad, dataSet, sortDS]);

  const optionsFilter = (record: Record) => {
    return sortDS.every(sortRecord => sortRecord.get('sortName') !== record.get('value'));
  }

  const onVisibleChange = (visible: boolean) => {
    if (waiting) {
      return;
    }
    if (!visible) {
      sortDS.reset();
    }
    setVisible(visible);
  }

  const handleCancel = () => {
    sortDS.reset();
    setVisible(false);
  }

  const handleConfirm = () => {
    return sortDS.validate().then(async result => {
      if (!result) {
        return;
      }
      setWaiting(true);
      try {
        const checkResult = await dataSet.modifiedCheck(undefined, dataSet, 'query');
        if (!checkResult) {
          setVisible(false);
          return;
        }

        const records = sortDS.filter(r => r.get('sortName') && r.get('order'));
        const sortInfo: Map<string, SortOrder> = new Map();
        records.forEach(record => {
          sortInfo.set(record.get('sortName'), record.get('order'));
        });
        const currentView = customizedDS && customizedDS.current;
        const viewSort = combineSortCustomized === true && currentView && currentView.get('id') !== '__DEFAULT__'
          ? Array.from(sortInfo, ([sortName, order]) => ({ sortName, order }))
          : undefined;
        if (sortRangeOption === SortRangeOption.currentDataSort) {
          await runInAction(() => {
            dataSet.fields.forEach(current => {
              current.order = undefined;
            });
            dataSet.combineSort = true;
            dataSet.combineSortFieldNames = observable.map(sortInfo);
            sortInfo.forEach((sortOrder, fieldName) => {
              const field = dataSet.getField(fieldName);
              if (field) {
                field.order = sortOrder;
              }
            });
            return currentDataSortFunc({ dataSet, sortInfo });
          });
        } else {
          await dataSet.sort(sortInfo);
        }
        if (currentView && viewSort) {
          currentView.set('combineSort', viewSort);
          const res = await saveCustomized(currentView.toData(), { dataSet, combineSortCustomized });
          currentView.set('objectVersionNumber', res.objectVersionNumber);
          setVisible(false);
        } else {
          try {
            if (combineSortCustomized === true && tableStore.dataSet === dataSet) {
              await tableStore.saveCustomized();
            }
          } finally {
            setVisible(false);
          }
        }
      } finally {
        setWaiting(false);
      }
    });
  }

  const onDragEnd = useCallback((result: DropResult) => {
    if (result.destination) {
      sortDS.move(result.source.index, result.destination.index);
    }
  }, [sortDS.data]);

  const SortDragItem: FunctionComponent<{record: Record, index: number}> = ({record, index}) => {
    const { key } = record;
    return (
      <Draggable
        draggableId={String(key)}
        index={record.index}
      >
        {(pro, snapshot) => (
          <span
            ref={pro.innerRef}
            {...pro.draggableProps}
            className={`${sortPrefixCls}-list-item${snapshot.isDragging ? ` ${sortPrefixCls}-list-item-dragging` : ''}`}
          >
            <span {...pro.dragHandleProps} className={`${sortPrefixCls}-list-item-drag`}>
              <Icon type="baseline-drag_indicator" />
            </span>
            <span className={`${sortPrefixCls}-list-item-index`}>
              <Tag>{index + 1}</Tag>
            </span>
            <Select
              placeholder={$l('Table', 'please_select_column')}
              className={`${sortPrefixCls}-list-item-sortName`}
              record={record}
              name="sortName"
              optionsFilter={optionsFilter}
              notFoundContent={$l('Table', 'no_save_filter')}
              clearButton={false}
            />
            <SelectBox
              record={record}
              name="order"
              className={`${sortPrefixCls}-list-item-sortOrder`}
            >
              <Option value={SortOrder.asc}>{$l('Table', 'ascending')}</Option>
              <Option value={SortOrder.desc}>{$l('Table', 'descending')}</Option>
            </SelectBox>
            <Button
              className={`${sortPrefixCls}-list-item-delete`}
              icon='delete_black-o'
              funcType={FuncType.link}
              color={ButtonColor.primary}
              onClick={() => sortDS.delete(record, false)}
            />
          </span>
        )}
      </Draggable>
    );
  }

  let sortOptionNode: ReactNode;
  if (showSortOption) {
    if (sortConfig && sortConfig.currentDataSort === false) {
      sortOptionNode = <Tag className={`${sortPrefixCls}-range-option`}>{$l('Table', 'all_data_sort')}</Tag>
    } else if (sortConfig && sortConfig.allDataSort === false) {
      sortOptionNode = <Tag className={`${sortPrefixCls}-range-option`}>{$l('Table', 'current_data_sort')}</Tag>
    } else {
      const options: any[] = [];
      if (!sortConfig || sortConfig.currentDataSort !== false) {
        options.push(<Option value={SortRangeOption.currentDataSort} key='currentDataSort'>{$l('Table', 'current_data_sort')}</Option>);
      }
      if (!sortConfig || sortConfig.allDataSort !== false) {
        options.push(<Option value={SortRangeOption.allDataSort} key='allDataSort'>{$l('Table', 'all_data_sort')}</Option>);
      }
      sortOptionNode = (
        <SelectBox
          className={`${sortPrefixCls}-range-option`}
          value={sortRangeOption}
          onChange={(val) => setSortRangeOption(val)}
          disabled={options.length <= 1}
          mode={ViewMode.button}
        >
          {options}
        </SelectBox>
      );
    }
  }

  const popupContent = useMemo(() => {
    return (
      <div className={`${sortPrefixCls}-content`}>
        <div className={`${sortPrefixCls}-body`}>
          <div className={`${sortPrefixCls}-list-container`}>
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable
                droppableId="combine-sort"
                direction="vertical"
              >
                {(provided) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`${sortPrefixCls}-list`}
                  >
                    {sortDS.map((record, index) => {
                      const { key } = record;
                      return <SortDragItem key={key} record={record} index={index} />;
                    })}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          </div>
          <div className={`${sortPrefixCls}-add-button`}>
            <Button
              funcType={FuncType.link}
              icon="add"
              onClick={() => sortDS.create()}
              color={ButtonColor.primary}
              disabled={sortDS.length >= sortFieldOptions.length}
            >
              {$l('Table', 'add_sort')}
            </Button>
          </div>
        </div>
        <div className={`${sortPrefixCls}-footer`}>
          <Button onClick={handleCancel} loading={waiting} icon='close'>{$l('Modal', 'cancel')}</Button>
          <Button onClick={handleConfirm} color={ButtonColor.primary} icon='done'>{$l('Modal', 'ok')}</Button>
        </div>
      </div>
    );
  }, [onDragEnd, sortFieldOptions.data, sortDS.data, sortConfig, sortRangeOption, setSortRangeOption, dataSet, tableStore, customizedDS, saveCustomized, combineSortCustomized, waiting, setWaiting, setVisible]);

  const popupTitle = useMemo(() => {
    return (
      <div className={`${sortPrefixCls}-header-inner`}>
        <span className={`${sortPrefixCls}-header-inner-title`}>{$l('Table', 'custom_sort')}</span>
        {sortOptionNode}
      </div>
    );
  }, [sortConfig, sortRangeOption, setSortRangeOption]);

  if (!combineSort || !sortableFieldNames || sortableFieldNames.length === 0) {
    return null;
  }

  return (
    <Popover
      trigger="click"
      overlayClassName={`${sortPrefixCls}-popover`}
      title={popupTitle}
      content={popupContent}
      visible={visible}
      onVisibleChange={onVisibleChange}
      placement="bottomLeft"
    >
      <Button
        icon="paixu-xia"
        funcType={FuncType.link}
        color={ButtonColor.primary}
        {...sortConfig?.buttonProps}
        className={classNames(`${sortPrefixCls}-trigger-button`, sortConfig?.buttonProps?.className)}
      >
        {sortConfig?.buttonText}
      </Button>
    </Popover>
  );
}

CombineSort.displayName = 'CombineSort';

export default observer(CombineSort);
