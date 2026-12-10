import { useEffect, useEffectEvent, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { duration, easeOut, fade, useReducedMotionSafe } from '@/lib/motion';
import { cn, humanize } from '@/lib/utils';
import { CONTENT_TYPES, PUBLICATION_STATUSES, VISIBILITIES } from './types';
import type { ContentFilterParams } from './useContentQueryParams';

const ALL = '__all__';
export const SEARCH_DEBOUNCE_MS = 250;

interface ContentFiltersProps {
  params: ContentFilterParams;
  activeFilterCount: number;
  onChange: (patch: ContentFilterParams) => void;
  onClear: () => void;
}

/**
 * Debounced search box. The only list state kept in React is the raw text being typed;
 * the committed value lives in the URL (`q`).
 */
function SearchInput({
  value,
  onCommit,
}: {
  value: string | undefined;
  onCommit: (q: string | undefined) => void;
}) {
  const [text, setText] = useState(value ?? '');
  const normalized = text.trim() || undefined;

  // The URL changed from outside (Clear filters, Back): adopt it. Skipped when the URL
  // merely caught up with our own commit, so a trailing space being typed is kept.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (normalized !== value) setText(value ?? '');
  }

  // Parent re-renders (e.g. a refetch finishing) must not restart the debounce timer.
  const commit = useEffectEvent((q: string | undefined) => onCommit(q));
  useEffect(() => {
    if (normalized === value) return;
    const t = setTimeout(() => commit(normalized), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [normalized, value]);

  return (
    <div className="relative w-full md:w-64">
      <Label htmlFor="content-search" className="sr-only">
        Search content
      </Label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        id="content-search"
        type="search"
        placeholder="Search by title"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && text) {
            e.preventDefault();
            setText('');
            onCommit(undefined);
          }
        }}
        className="min-h-11 pr-9 pl-8 md:min-h-8 md:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Clear search"
          onClick={() => {
            setText('');
            onCommit(undefined);
          }}
          className="absolute top-1/2 right-1 size-9 -translate-y-1/2 md:size-7"
        >
          <X />
        </Button>
      )}
    </div>
  );
}

function FilterSelect<T extends string>({
  id,
  label,
  allLabel,
  value,
  options,
  onChange,
  className,
}: {
  id: string;
  label: string;
  allLabel: string;
  value: T | undefined;
  options: readonly T[];
  onChange: (value: T | undefined) => void;
  className?: string;
}) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : (v as T))}>
      <SelectTrigger
        id={id}
        size="sm"
        aria-label={label}
        className={cn('min-h-11 w-full md:min-h-8 md:w-auto md:min-w-32', className)}
      >
        <span aria-hidden className="text-muted-foreground">
          {label}:
        </span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {humanize(o)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function FilterSelects({
  idPrefix,
  params,
  onChange,
  className,
}: {
  idPrefix: string;
  params: ContentFilterParams;
  onChange: (patch: ContentFilterParams) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <FilterSelect
        id={`${idPrefix}-type`}
        label="Type"
        allLabel="All types"
        value={params.type}
        options={CONTENT_TYPES}
        onChange={(type) => onChange({ type })}
      />
      <FilterSelect
        id={`${idPrefix}-status`}
        label="Status"
        allLabel="All statuses"
        value={params.status}
        options={PUBLICATION_STATUSES}
        onChange={(status) => onChange({ status })}
      />
      <FilterSelect
        id={`${idPrefix}-visibility`}
        label="Visibility"
        allLabel="All visibilities"
        value={params.visibility}
        options={VISIBILITIES}
        onChange={(visibility) => onChange({ visibility })}
      />
    </div>
  );
}

function CountBadge({ count }: { count: number }) {
  const reduced = useReducedMotionSafe();
  return (
    <motion.span
      key={count}
      initial={reduced ? false : { scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: duration.base, ease: easeOut }}
      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground tabular-nums"
    >
      {count}
    </motion.span>
  );
}

export function ContentFilters({
  params,
  activeFilterCount,
  onChange,
  onClear,
}: ContentFiltersProps) {
  const reduced = useReducedMotionSafe();
  const active = activeFilterCount > 0;
  const selectCount = [params.type, params.status, params.visibility].filter(Boolean).length;

  return (
    <div role="search" aria-label="Filter content" className="flex flex-wrap items-center gap-2">
      <SearchInput value={params.q} onCommit={(q) => onChange({ q })} />

      <FilterSelects
        idPrefix="filter"
        params={params}
        onChange={onChange}
        className="hidden items-center gap-2 md:flex"
      />

      {/* Below md the selects move into a sheet. Its content mounts only when open. */}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" size="sm" className="min-h-11 md:hidden">
            <SlidersHorizontal /> Filters
            {selectCount > 0 && (
              <>
                <CountBadge count={selectCount} />
                <span className="sr-only">active</span>
              </>
            )}
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="gap-0">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Narrow the content list.</SheetDescription>
          </SheetHeader>
          <FilterSelects
            idPrefix="sheet-filter"
            params={params}
            onChange={onChange}
            className="flex flex-col gap-3 px-4 pb-6"
          />
        </SheetContent>
      </Sheet>

      <AnimatePresence initial={false}>
        {active && (
          <motion.div
            key="clear"
            variants={fade}
            initial={reduced ? false : 'hidden'}
            animate="visible"
            exit={reduced ? undefined : 'exit'}
            className="flex items-center gap-2"
          >
            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground md:inline-flex">
              <CountBadge count={activeFilterCount} />
              {activeFilterCount === 1 ? 'filter' : 'filters'} active
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClear}
              className="min-h-11 active:scale-[0.98] md:min-h-8"
            >
              <X /> Clear filters
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
