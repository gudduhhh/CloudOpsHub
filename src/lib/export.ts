import { formatDate, formatPercent } from "@/lib/formatters";
import { deliveryStatusOf, type ReportSummary } from "@/lib/reports";
import type { Shipment } from "@/types";

/** Saves a file made in the browser. Call it straight from the click handler. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const HEADERS = [
  "Shipment",
  "Product",
  "Route",
  "Dispatched",
  "Compliance",
  "Excursions",
  "Average excursion (min)",
  "Delivery status",
];

function rowsOf(shipments: Shipment[]): string[][] {
  return shipments.map((s) => [
    s.id,
    s.product,
    `${s.origin} to ${s.destination}`,
    formatDate(s.createdAt),
    formatPercent(s.compliance),
    String(s.excursions),
    s.excursions === 0 ? "0" : String(Math.round(s.excursionMinutes / s.excursions)),
    deliveryStatusOf(s),
  ]);
}

function csvCell(value: string): string {
  // A leading =, +, - or @ would run as a formula in a spreadsheet.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function exportReportCsv(shipments: Shipment[], filename: string): void {
  const lines = [HEADERS, ...rowsOf(shipments)].map((row) => row.map(csvCell).join(","));
  downloadBlob(new Blob([`\uFEFF${lines.join("\n")}`], { type: "text/csv;charset=utf-8" }), filename);
}

/** Loads the PDF libraries ahead of the click so the download starts at once. */
export function preloadPdf(): void {
  void import("jspdf");
  void import("jspdf-autotable");
}

export async function exportReportPdf(params: {
  shipments: Shipment[];
  summary: ReportSummary;
  periodLabel: string;
  filters: string;
  filename: string;
}): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const { summary } = params;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("ColdChain Guardian", 40, 44);
  doc.setFontSize(12);
  doc.text("Cold-chain performance report", 40, 64);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(`${params.periodLabel} · ${params.filters}`, 40, 82);

  autoTable(doc, {
    startY: 98,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 4 },
    head: [["Temperature compliance", "Shipments monitored", "Temperature excursions", "Average excursion", "On time", "Delayed"]],
    body: [
      [
        formatPercent(summary.compliance),
        String(summary.monitored),
        String(summary.excursions),
        `${summary.avgExcursionMinutes} min`,
        String(summary.onTime),
        String(summary.delayed),
      ],
    ],
    headStyles: { textColor: 110, fontStyle: "normal" },
    bodyStyles: { fontSize: 14, fontStyle: "bold", textColor: 20 },
  });

  autoTable(doc, {
    startY: 160,
    head: [HEADERS],
    body: rowsOf(params.shipments),
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [20, 99, 255], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 248, 252] },
    margin: { left: 40, right: 40 },
  });

  downloadBlob(doc.output("blob"), params.filename);
}
