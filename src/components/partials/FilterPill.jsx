import styled from "styled-components";

const DatasetFilterPill = styled.div`
  background-color: white;
  border-radius: 12px;
  padding: 2px 8px 4px;
  font-size: 15px;
`;

const FilterPillRemove = styled.span`
  font-size: 14px;
  font-weight: bolder;
  cursor: pointer;
  margin-left: 16px;
`;

const typeToDisplayName = {
  contains: 'contains',
  is: 'is',
  greaterThan: '>',
  lessThan: '<',
  equals: '=',
  isEmpty: 'is empty',
  isNotEmpty: 'is not empty',
};

const FilterPill = ({ filter, removeColumnFilter }) => {
  const numericTypes = ['greaterThan', 'lessThan', 'equals'];

  const valueText = numericTypes.includes(filter.filterType) ? filter.textValue : `'${filter.textValue}'`;
  return (
    <DatasetFilterPill>
      {filter.column.alias} {typeToDisplayName[filter.filterType]} {filter.textValue ? valueText : ''}
      <FilterPillRemove className="filter-pill-close" onClick={() => removeColumnFilter(filter)}>
        X
      </FilterPillRemove>
    </DatasetFilterPill>
  )
}

export default FilterPill;