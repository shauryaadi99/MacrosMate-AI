'use client';

import React from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowLeft, Layers } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function RoadmapModulePage({
  title,
  subtitle,
  chapter,
  icon: Icon,
  capabilities,
}: {
  title: string;
  subtitle: string;
  chapter: string;
  icon: LucideIcon;
  capabilities: string[];
}) {
  return (
    <AppShell title={title} subtitle={subtitle}>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>{title}</CardTitle>
              <CardDescription className="inline-flex items-center gap-1.5 mt-1">
                <Layers className="h-3.5 w-3.5 text-primary" />
                Scheduled for {chapter}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This module is wired into navigation and will connect to its dedicated backend APIs in{' '}
            <strong className="text-foreground">{chapter}</strong>:
          </p>
          <ul className="grid gap-2 sm:grid-cols-2 text-sm">
            {capabilities.map((item) => (
              <li
                key={item}
                className="rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-foreground"
              >
                {item}
              </li>
            ))}
          </ul>
          <div className="pt-2">
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
