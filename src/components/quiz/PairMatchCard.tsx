'use client';

import React, { useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { resolveLocalizedText, UI_STRINGS } from '@/domain/i18n';
import type { Locale, MatchPair } from '@/domain/schemas';

interface PairMatchCardProps {
  questionId: string;
  pairs: ReadonlyArray<MatchPair>;
  matchedRightByLeftPairId: Record<string, string>;
  onChange: (nextMatches: Record<string, string>) => void;
  activeLocale: Locale;
  primaryLocale: Locale;
  disabled?: boolean;
}

const PAIR_BADGES = ['①', '②', '③', '④', '⑤', '⑥'] as const;

function shufflePairsForRightColumn(pairs: ReadonlyArray<MatchPair>, seed: string): MatchPair[] {
  const arr = [...pairs];
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    h = (h * 1664525 + 1013904223) >>> 0;
    const j = h % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j]!;
    arr[j] = tmp!;
  }
  if (arr.length >= 2 && arr.every((p, idx) => p.pairId === pairs[idx]?.pairId)) {
    const first = arr.shift()!;
    arr.push(first);
  }
  return arr;
}

function DraggableLeftItem({
  pairId,
  label,
  badge,
  isSelected,
  isMatched,
  disabled,
  onClick,
}: {
  pairId: string;
  label: string;
  badge: string;
  isSelected: boolean;
  isMatched: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `left:${pairId}`,
    disabled,
  });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

  return (
    <button
      ref={setNodeRef}
      style={style}
      type="button"
      disabled={disabled}
      {...attributes}
      {...listeners}
      aria-pressed={isSelected}
      data-testid={`pair-left-${pairId}`}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`touch-target-answer flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left text-base font-bold transition ${
        isSelected
          ? 'border-brand-700 bg-brand-100 text-brand-900 ring-2 ring-brand-600'
          : isMatched
            ? 'border-cosmic-teal bg-teal-50 text-teal-950'
            : 'border-border-subtle bg-surface text-ink hover:border-brand-600'
      } ${isDragging ? 'z-20 opacity-80 shadow-lg' : ''}`}
    >
      <span>{label}</span>
      <span
        aria-hidden="true"
        className="rounded-lg bg-white/80 px-2 py-0.5 text-sm font-extrabold text-brand-900"
      >
        {badge}
      </span>
    </button>
  );
}

function DroppableRightItem({
  pairId,
  label,
  matchedBadge,
  isTargetHighlight,
  disabled,
  onClick,
}: {
  pairId: string;
  label: string;
  matchedBadge: string | null;
  isTargetHighlight: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `right:${pairId}`,
    disabled,
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      disabled={disabled}
      aria-pressed={Boolean(matchedBadge)}
      data-testid={`pair-right-${pairId}`}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`touch-target-answer flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left text-base font-semibold transition ${
        isOver
          ? 'border-brand-700 bg-brand-100 text-brand-900'
          : matchedBadge
            ? 'border-cosmic-teal bg-teal-50 text-teal-950'
            : isTargetHighlight
              ? 'border-dashed border-brand-600 bg-brand-50/40 text-ink hover:bg-brand-50'
              : 'border-border-subtle bg-surface text-ink hover:border-brand-600'
      }`}
    >
      <span>{label}</span>
      {matchedBadge && (
        <span
          data-testid={`pair-badge-right-${pairId}`}
          className="rounded-lg bg-cosmic-teal px-2 py-0.5 text-sm font-extrabold text-white"
        >
          {matchedBadge}
        </span>
      )}
    </button>
  );
}

/**
 * Pair Match question renderer supporting @dnd-kit drag-and-drop, two-tap pairing/unpairing,
 * and Enter/Space keyboard controls.
 */
export function PairMatchCard({
  questionId,
  pairs,
  matchedRightByLeftPairId,
  onChange,
  activeLocale,
  primaryLocale,
  disabled = false,
}: PairMatchCardProps) {
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const strings = UI_STRINGS[activeLocale];

  const rightOrder = useMemo(
    () => shufflePairsForRightColumn(pairs, questionId),
    [pairs, questionId],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const badgeByLeftId = useMemo(() => {
    const map = new Map<string, string>();
    pairs.forEach((p, idx) => {
      map.set(p.pairId, PAIR_BADGES[idx] ?? String(idx + 1));
    });
    return map;
  }, [pairs]);

  const leftIdByRightId = useMemo(() => {
    const map = new Map<string, string>();
    for (const [leftId, rightId] of Object.entries(matchedRightByLeftPairId)) {
      if (rightId) map.set(rightId, leftId);
    }
    return map;
  }, [matchedRightByLeftPairId]);

  const assignPair = (leftId: string, rightId: string) => {
    const next = { ...matchedRightByLeftPairId };
    // Clear any previous left mapped to this rightId
    for (const [k, v] of Object.entries(next)) {
      if (v === rightId) {
        delete next[k];
      }
    }
    next[leftId] = rightId;
    onChange(next);
    setSelectedLeftId(null);
  };

  const unpairLeft = (leftId: string) => {
    const next = { ...matchedRightByLeftPairId };
    delete next[leftId];
    onChange(next);
    setSelectedLeftId(null);
  };

  const handleLeftClick = (leftId: string) => {
    if (disabled) return;
    if (matchedRightByLeftPairId[leftId] && selectedLeftId === null) {
      unpairLeft(leftId);
      return;
    }
    setSelectedLeftId((prev) => (prev === leftId ? null : leftId));
  };

  const handleRightClick = (rightId: string) => {
    if (disabled) return;
    if (selectedLeftId) {
      assignPair(selectedLeftId, rightId);
      return;
    }
    const pairedLeft = leftIdByRightId.get(rightId);
    if (pairedLeft) {
      unpairLeft(pairedLeft);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (disabled || !event.over) return;
    const activeStr = String(event.active.id);
    const overStr = String(event.over.id);
    if (activeStr.startsWith('left:') && overStr.startsWith('right:')) {
      assignPair(activeStr.slice(5), overStr.slice(6));
    }
  };

  return (
    <div data-testid={`pair-match-${questionId}`} className="space-y-3">
      <p className="text-sm font-medium text-ink-muted">{strings.tapToPairHint}</p>

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2.5" aria-label="Left items">
            {pairs.map((pair) => {
              const label = resolveLocalizedText(pair.left, activeLocale, primaryLocale).text;
              return (
                <DraggableLeftItem
                  key={pair.pairId}
                  pairId={pair.pairId}
                  label={label}
                  badge={badgeByLeftId.get(pair.pairId) ?? ''}
                  isSelected={selectedLeftId === pair.pairId}
                  isMatched={Boolean(matchedRightByLeftPairId[pair.pairId])}
                  disabled={disabled}
                  onClick={() => handleLeftClick(pair.pairId)}
                />
              );
            })}
          </div>

          <div className="space-y-2.5" aria-label="Right items">
            {rightOrder.map((pair) => {
              const label = resolveLocalizedText(pair.right, activeLocale, primaryLocale).text;
              const matchedLeftId = leftIdByRightId.get(pair.pairId);
              const matchedBadge = matchedLeftId ? (badgeByLeftId.get(matchedLeftId) ?? null) : null;
              return (
                <DroppableRightItem
                  key={pair.pairId}
                  pairId={pair.pairId}
                  label={label}
                  matchedBadge={matchedBadge}
                  isTargetHighlight={Boolean(selectedLeftId) && !matchedBadge}
                  disabled={disabled}
                  onClick={() => handleRightClick(pair.pairId)}
                />
              );
            })}
          </div>
        </div>
      </DndContext>
    </div>
  );
}
