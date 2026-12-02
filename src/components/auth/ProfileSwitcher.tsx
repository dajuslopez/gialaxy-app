'use client';

import React from 'react';
import { AVATAR_CATALOG } from '@/domain/schemas';
import type { LearnerProfileWithId } from '@/components/providers/AppProviders';

interface ProfileSwitcherProps {
  learners: ReadonlyArray<LearnerProfileWithId>;
  activeLearnerId: string | null;
  onSelect: (learnerId: string) => void;
  heading?: string;
}

export function ProfileSwitcher({
  learners,
  activeLearnerId,
  onSelect,
  heading = 'Who is studying?',
}: ProfileSwitcherProps) {
  if (learners.length === 0) return null;

  return (
    <section aria-label={heading} className="w-full">
      <p className="mb-2 text-sm font-semibold text-ink-muted">{heading}</p>
      <div className="flex flex-wrap gap-3">
        {learners.map((learner) => {
          const isSelected = learner.id === activeLearnerId;
          const avatar =
            AVATAR_CATALOG.find((a) => a.id === learner.avatarPresetId) ?? AVATAR_CATALOG[0]!;
          return (
            <button
              key={learner.id}
              type="button"
              data-testid={`profile-tile-${learner.id}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(learner.id)}
              className={`touch-target-answer flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition ${
                isSelected
                  ? 'border-brand-700 bg-brand-50 text-brand-900 shadow-sm'
                  : 'border-border-subtle bg-surface text-ink hover:border-brand-600'
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-2xl ${avatar.bgClass}`}
              >
                {avatar.symbol}
              </span>
              <span className="font-bold text-base">{learner.displayName}</span>
              {isSelected && (
                <span className="rounded-full bg-brand-700 px-2 py-0.5 text-xs font-bold text-white">
                  Active
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
