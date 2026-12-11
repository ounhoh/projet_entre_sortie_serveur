"use client"
import type { ColumnDef } from "@tanstack/react-table"
import { Button } from "@/components/ui/button"
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  useReactTable,
} from "@tanstack/react-table"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { Pagination, PaginationContent, PaginationItem, PaginationPrevious } from "@/components/ui/pagination"
import { DataTablePagination } from "./pagination"
import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  searchs:string
}

export function DataTableProcess<TData, TValue>({
  columns,
  data, 
  searchs,
  onRowClick
}: DataTableProps<TData, TValue> & { onRowClick?: (row: TData) => void } ) {

  const navigate = useNavigate()
  const [globalFilter, setGlobalFilter] = useState("")
  useEffect(() => {
    setGlobalFilter(searchs)
  }, [searchs])
  
  const table = useReactTable({
    data,
    columns,
    state: {
      globalFilter,
    },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    globalFilterFn: (row, columnId, filterValue) => {
      // Fonction personnalisée pour chercher dans les objets imbriqués
      const searchValue = String(filterValue).toLowerCase().trim()
      
      if (!searchValue) return true
      
      // Parcourir toutes les valeurs de la ligne
      const rowData = row.original as any
      
      // Fonction récursive pour chercher dans les objets
      const searchInObject = (obj: any): boolean => {
        if (obj === null || obj === undefined) return false
        
        if (typeof obj === 'string') {
          return obj.toLowerCase().includes(searchValue)
        }
        
        if (typeof obj === 'object') {
          return Object.values(obj).some(value => {
            if (typeof value === 'string') {
              return value.toLowerCase().includes(searchValue)
            }
            if (typeof value === 'object' && value !== null) {
              return searchInObject(value)
            }
            return false
          })
        }
        
        return String(obj).toLowerCase().includes(searchValue)
      }
      
      // Chercher dans toutes les colonnes
      return Object.values(rowData).some(value => searchInObject(value))
    },
  })

  
  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
      <div className="min-h-0 flex-1 overflow-auto">
        <Table className="min-w-[900px]">
          <TableHeader className="bg-[#f8fafd] dark:bg-slate-800">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead
                      key={header.id}
                      className="h-11 border-b border-slate-100 px-5 text-left text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 dark:border-border dark:text-slate-400"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  onClick={() => {
                    if (onRowClick) {
                      onRowClick(row.original)
                    }
                  }}
                  className={onRowClick ? "cursor-pointer border-b border-slate-300 transition-colors hover:bg-slate-50/80 dark:border-slate-600 dark:hover:bg-slate-800/60" : ""}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className="px-5 py-3 align-middle text-xs text-slate-600 dark:text-slate-300"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-32 text-center text-sm text-slate-500">
                  Aucun résultat...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="shrink-0 border-t border-slate-100 px-4 py-2 dark:border-border">
        <DataTablePagination table={table}/>
      </div>
    </div>
  )
}