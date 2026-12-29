import {
  type ColumnDef,
  type RowData,
  columnVisibilityFeature,
  rowSelectionFeature,
  tableFeatures,
} from '@tanstack/react-table'

export const dataTableFeatures = tableFeatures({
  columnVisibilityFeature,
  rowSelectionFeature,
})

export type DataColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
  typeof dataTableFeatures,
  TData,
  TValue
> & {
  /** Set on a column to let the header sort by it; the value is the accessor key. */
  sortable?: boolean
  /** Width and alignment of the column, e.g. `w-[30%]`. */
  className?: string
}
