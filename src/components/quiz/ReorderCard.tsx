'use client';

import React from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { resolveLocalizedText, UI_STRINGS } from '@/domain/i18n';
import type { Locale, LocalizedText, ReorderItem } from '@/domain/schemas';

interface ReorderCardProps {
  questionId: string;
  directionLabel: LocalizedText;
  items: ReadonlyArray<ReorderItem>;
  orderedItemIds: ReadonlyArray<string>;
  onChange: (nextOrderedIds: string[]) => void;
  activeLocale: Locale;
  primaryLocale: Locale;
  disabled?: boolean;
}

function SortableRow({
  itemId,
  position,
  total,
  label,
  moveUpLabel,
  moveDownLabel,
  disabled,
  onMoveUp,
  onMoveDown,
}: {
  itemId: string;
  position: number;
  total: number;
  label: string;
  moveUpLabel: string;
  moveDownLabel: string;
  disabled: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: itemId,
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      data-testid={`reorder-row-${itemId}`}
      className={`touch-target-answer flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-border-subtle bg-surface px-3.5 py-2.5 shadow-xs ${
        isDragging ? 'z-20 border-brand-700 bg-brand-50 shadow-md' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          disabled={disabled}
          aria-label={`Drag item ${position + 1}: ${label}`}
          {...attributes}
          {...listeners}
          className="touch-target-control flex h-11 w-11 shrink-0 cursor-grab items-center justify-center rounded-xl bg-brand-100 text-sm font-extrabold text-brand-900 active:cursor-grabbing"
        >
          {position + 1}
        </button>
        <span className="min-w-0 flex-1 text-base font-semibold text-ink">{label}</span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={disabled || position === 0}
          aria-label={`${moveUpLabel}: ${label}`}
          data-testid={`reorder-up-${itemId}`}
          onClick={onMoveUp}
          className="touch-target-control rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-xs font-bold text-ink hover:bg-brand-50 disabled:opacity-40"
        >
          ↑ {moveUpLabel}
        </button>
        <button
          type="button"
          disabled={disabled || position === total - 1}
          aria-label={`${moveDownLabel}: ${label}`}
          data-testid={`reorder-down-${itemId}`}
          onClick={onMoveDown}
          className="touch-target-control rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-xs font-bold text-ink hover:bg-brand-50 disabled:opacity-40"
        >
          ↓ {moveDownLabel}
        </button>
      </div>
    </li>
  );
}

/**
 * Reorder Sequence question renderer combining @dnd-kit/sortable with explicit >= 44px Move Up / Move Down buttons.
 */
export function ReorderCard({
  questionId,
  directionLabel,
  items,
  orderedItemIds,
  onChange,
  activeLocale,
  primaryLocale,
  disabled = false,
}: ReorderCardProps) {
  const strings = UI_STRINGS[activeLocale];
  const resolvedDirection = resolveLocalizedText(directionLabel, activeLocale, primaryLocale);

  const itemById = new Map(items.map((it) => [it.itemId, it]));
  const currentIds = orderedItemIds.length > 0 ? [...orderedItemIds] : items.map((it) => it.itemId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    if (disabled || !event.over || event.active.id === event.over.id) return;
    const oldIndex = currentIds.indexOf(String(event.active.id));
    const newIndex = currentIds.indexOf(String(event.over.id));
    if (oldIndex !== -1 && newIndex !== -1) {
      onChange(arrayMove(currentIds, oldIndex, newIndex));
    }
  };

  const moveBy = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= currentIds.length) return;
    onChange(arrayMove(currentIds, index, target));
  };

  return (
    <div data-testid={`reorder-${questionId}`} className="space-y-3">
      <p className="inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-extrabold text-brand-900">
        {resolvedDirection.text}
      </p>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={currentIds} strategy={verticalListSortingStrategy}>
          <ol className="space-y-2.5">
            {currentIds.map((id, idx) => {
              const item = itemById.get(id);
              if (!item) return null;
              const label = resolveLocalizedText(item.text, activeLocale, primaryLocale).text;
              return (
                <SortableRow
                  key={id}
                  itemId={id}
                  position={idx}
                  total={currentIds.length}
                  label={label}
                  moveUpLabel={strings.moveUp}
                  moveDownLabel={strings.moveDown}
                  disabled={disabled}
                  onMoveUp={() => moveBy(idx, -1)}
                  onMoveDown={() => moveBy(idx, 1)}
                />
              );
            })}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}
