export function getViewerTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function formatDualTime(
  isoDate: string | null,
  branchTimezone: string
): { branchFormatted: string; viewerFormatted: string; viewerTz: string } {
  const viewerTz = getViewerTimezone();

  if (!isoDate) {
    return {
      branchFormatted: '—',
      viewerFormatted: '—',
      viewerTz,
    };
  }

  const dateObj = new Date(isoDate);
  const formatOptions: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  };

  const branchFormatter = new Intl.DateTimeFormat('en-US', {
    ...formatOptions,
    timeZone: branchTimezone,
  });

  const viewerFormatter = new Intl.DateTimeFormat('en-US', {
    ...formatOptions,
    timeZone: viewerTz,
  });

  return {
    branchFormatted: `${branchFormatter.format(dateObj)} (${branchTimezone})`,
    viewerFormatted: `${viewerFormatter.format(dateObj)} (${viewerTz})`,
    viewerTz,
  };
}

export function formatUtcTimestamp(isoDate: string | null): string {
  if (!isoDate) return '—';
  return isoDate.replace('T', ' ').replace('.000Z', ' UTC');
}
