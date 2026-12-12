'use client';

import React from 'react';
import Link from 'next/link';
import { Flame } from 'lucide-react';

export function BrandMark({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
        <Flame className="h-5 w-5" />
      </span>
      <span className="flex flex-col">
        <span className="text-base font-bold tracking-tight leading-none">
          MacroMate <span className="text-primary">AI</span>
        </span>
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground mt-0.5">
          Nutrition OS
        </span>
      </span>
    </Link>
  );
}
