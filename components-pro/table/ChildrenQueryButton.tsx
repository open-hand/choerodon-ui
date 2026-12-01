import React, { FunctionComponent, useCallback, useContext } from 'react';
import { observer } from 'mobx-react-lite';
import { CHILDREN_PAGE_INFO } from 'choerodon-ui/dataset/data-set/DataSet';
import Button from '../button';
import { ButtonColor, FuncType, IconPlacementType } from '../button/enum';
import TableContext from './TableContext';
import Record from '../data-set/Record';
import { DataSetStatus } from '../data-set/enum';
import { $l } from '../locale-context';

export interface ChildrenQueryButtonProps {
  record: Record;
}

const ChildrenQueryButton: FunctionComponent<ChildrenQueryButtonProps> = function ChildrenQueryButton({ record: parent }) {
  const { dataSet, prefixCls } = useContext(TableContext);

  const queryMoreChild = useCallback(() => {
    const { currentPage = 1 } = parent.getState(CHILDREN_PAGE_INFO) || {};
    return dataSet.queryMoreChild(parent, currentPage + 1);
  }, [dataSet, parent]);

  return (
    <Button
      funcType={FuncType.link}
      color={ButtonColor.primary}
      icon="zhankaishouqi"
      iconPlacement={IconPlacementType.end}
      onClick={queryMoreChild}
      loading={dataSet.status === DataSetStatus.loading}
      className={`${prefixCls}-children-query-button`}
    >
      {$l('Table', 'query_more_children')}
    </Button>
  );
};

ChildrenQueryButton.displayName = 'ChildrenQueryButton';

export default observer(ChildrenQueryButton);
