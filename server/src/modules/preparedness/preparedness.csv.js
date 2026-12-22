const escapeCsvCell = (value) => {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
};

export const drillsToCsv = (drills) => {
  const header = [
    "Title",
    "Type",
    "Scheduled Date",
    "Status",
    "Evacuation Time (s)",
    "Headcount",
    "Problems Found",
    "Open Follow-up Actions",
  ];
  const rows = drills.map((d) => {
    const openCount = (d.followUpActions ?? []).filter((a) => a.status !== "done").length;
    return [
      d.title,
      d.type,
      d.scheduledDate ? new Date(d.scheduledDate).toISOString().slice(0, 10) : "",
      d.status,
      d.evacuationTimeSeconds ?? "",
      d.headcount ?? "",
      d.problemsFound ?? "",
      openCount,
    ]
      .map(escapeCsvCell)
      .join(",");
  });
  return [header.map(escapeCsvCell).join(","), ...rows].join("\n");
};

