import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  MapPin,
  Search,
  Share2,
  Thermometer,
  Truck,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import jsPDF from "jspdf";

import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "Track shipment · ColdChain Guardian" },
      { name: "description", content: "Track your ColdChain Guardian shipment." },
    ],
  }),
  component: TrackShipmentPage,
});

type PublicShipment = {
  trackingCode: string;
  product: string;
  origin: string;
  destination: string;
  status: string;
  currentTemperature: number | null;
  safeRange: { min: number; max: number };
  eta: string | null;
  lastUpdated: string;
};

function TrackShipmentPage() {
  const [trackingCode, setTrackingCode] = useState("");
  const [shipment, setShipment] = useState<PublicShipment | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [lastRefresh, setLastRefresh] = useState("");

  const loadShipment = async (code: string, silent = false) => {
    const value = code.trim().toUpperCase();

    if (!value) {
      setError("Enter a shipment tracking code.");
      return;
    }

    if (!silent) setPending(true);
    setError("");

    try {
      const response = await fetch("http://localhost:4000/api/public/shipments/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackingCode: value }),
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Shipment not found");

      setTrackingCode(value);
      setShipment(data.shipment);
      setLastRefresh(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));

      window.history.replaceState({}, "", `/track?code=${encodeURIComponent(value)}`);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Could not track shipment.");
    } finally {
      if (!silent) setPending(false);
    }
  };

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (code) {
      setTrackingCode(code.toUpperCase());
      void loadShipment(code);
    }
  }, []);

  useEffect(() => {
    if (!shipment) return;

    const timer = window.setInterval(() => {
      void loadShipment(shipment.trackingCode, true);
    }, 30000);

    return () => window.clearInterval(timer);
  }, [shipment?.trackingCode]);

  const track = (event: FormEvent) => {
    event.preventDefault();
    setShipment(null);
    void loadShipment(trackingCode);
  };

  const shareShipment = async () => {
    if (!shipment) return;

    const url = `${window.location.origin}/track?code=${encodeURIComponent(shipment.trackingCode)}`;

    if (navigator.share) {
      await navigator.share({
        title: `Shipment ${shipment.trackingCode}`,
        text: `${shipment.product} shipment status`,
        url,
      });
    } else {
      await navigator.clipboard.writeText(url);
      setError("Tracking link copied.");
    }
  };

  const downloadSummary = () => {
    if (!shipment) return;

    const pdf = new jsPDF({ unit: "mm", format: "a4" });

    const pageWidth = 210;
    const receiptX = 20;
    const receiptW = 170;
    const center = 105;
    let y = 28;

    const ink = [35, 35, 35] as const;
    const muted = [100, 100, 100] as const;
    const blue = [20, 145, 190] as const;
    const red = [190, 35, 35] as const;

    const isRisk = shipment.status === "at_risk" || shipment.status === "delayed";
    const tempSafe =
      shipment.currentTemperature == null ||
      (shipment.currentTemperature >= shipment.safeRange.min &&
        shipment.currentTemperature <= shipment.safeRange.max);

    const separator = () => {
      pdf.setTextColor(75, 75, 75);
      pdf.setFont("courier", "normal");
      pdf.setFontSize(9);
      pdf.text("........................................................", center, y, {
        align: "center",
      });
      y += 6;
    };

    const heading = (text: string, size = 10) => {
      pdf.setTextColor(...ink);
      pdf.setFont("courier", "bold");
      pdf.setFontSize(size);
      pdf.text(text, center, y, { align: "center" });
      y += 6;
    };

    const row = (
      label: string,
      value: string,
      valueColor: readonly [number, number, number] = ink,
    ) => {
      pdf.setFont("courier", "bold");
      pdf.setFontSize(9);
      pdf.setTextColor(...ink);
      pdf.text(label.toUpperCase(), receiptX + 4, y);
      pdf.setTextColor(...valueColor);
      pdf.text(value, receiptX + receiptW - 4, y, { align: "right" });
      y += 5;
    };

    pdf.setDrawColor(220, 220, 220);
    pdf.setFillColor(255, 255, 255);
    pdf.roundedRect(receiptX, 16, receiptW, 238, 2, 2, "FD");

    heading("COLDCHAIN GUARDIAN", 13);
    pdf.setFont("courier", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(75, 75, 75);
    pdf.text("Cold-chain logistics monitoring", center, y, { align: "center" });
    y += 5;
    pdf.text("Temperature-controlled shipment receipt", center, y, { align: "center" });
    y += 7;

    heading("PUBLIC TRACKING COPY", 10);

    pdf.setFont("courier", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(75, 75, 75);
    pdf.text(
      `Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })}`,
      center,
      y,
      { align: "center" },
    );
    y += 7;

    separator();

    row("Tracking code", shipment.trackingCode);
    row("Product", shipment.product);
    row("Category", "Medicines");
    row("Status", shipment.status.replace("_", " ").toUpperCase(), isRisk ? red : blue);

    y += 2;
    separator();

    heading(isRisk ? "TEMPERATURE ALERT" : "SHIPMENT STATUS", 10);

    pdf.setFont("courier", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(...(isRisk ? red : ink));
    pdf.text(
      isRisk
        ? "Temperature is outside the safe range."
        : "Shipment is moving through the delivery network.",
      center,
      y,
      { align: "center" },
    );
    y += 7;

    heading("ROUTE", 10);
    row("Origin", shipment.origin);
    row("Destination", shipment.destination);
    row("Route completed", "50%");

    y += 2;
    separator();

    heading("TEMPERATURE MONITORING", 10);
    row("Current temp", `${shipment.currentTemperature ?? "-"} C`);
    row("Safe range", `${shipment.safeRange.min} C to ${shipment.safeRange.max} C`);
    row("Condition", tempSafe ? "SAFE" : "ATTENTION REQUIRED", tempSafe ? blue : red);
    row("Sensor ID", "SN-88291");
    row("Last update", "Live");

    y += 3;

    pdf.setDrawColor(...ink);
    pdf.setLineWidth(0.5);
    pdf.line(receiptX + 28, y, receiptX + receiptW - 28, y);
    pdf.setFillColor(...(tempSafe ? blue : red));
    pdf.circle(receiptX + receiptW - 38, y, 1.5, "F");

    pdf.setFont("courier", "normal");
    pdf.setFontSize(7.5);
    pdf.setTextColor(75, 75, 75);
    pdf.text(`${shipment.safeRange.min} C`, receiptX + 28, y + 5, { align: "center" });
    pdf.text(`${shipment.safeRange.max} C`, receiptX + receiptW - 38, y + 5, { align: "center" });

    y += 12;

    heading("DELIVERY DETAILS", 10);
    row("Status", shipment.status.replace("_", " "));
    row("Expected date", shipment.eta ? new Date(shipment.eta).toLocaleDateString() : "N/A");
    row("ETA", shipment.eta ? new Date(shipment.eta).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }) : "N/A");

    y += 2;
    separator();

    heading("SHIPMENT TIMELINE", 10);
    row("[DONE] Created", "COMPLETED", blue);
    row("[DONE] Dispatched", "COMPLETED", blue);
    row("[ACTIVE] In transit", "ACTIVE", blue);
    row("[PENDING] Delivery", "PENDING", muted);

    y += 2;
    separator();

    heading("TRACK SHIPMENT ONLINE", 10);

    pdf.setFont("courier", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(...ink);
    pdf.text(shipment.trackingCode, center, y, { align: "center" });
    y += 5;

    let barcodeX = receiptX + 18;
    const barcode = shipment.trackingCode.replace(/[^A-Z0-9]/g, "");

    for (let i = 0; i < barcode.length * 4; i += 1) {
      const width = i % 3 === 0 ? 1.2 : 0.5;
      pdf.setFillColor(...ink);
      pdf.rect(barcodeX, y, width, 11, "F");
      barcodeX += width + 0.7;
      if (barcodeX > receiptX + receiptW - 18) break;
    }

    y += 17;

    pdf.setFont("courier", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(75, 75, 75);
    pdf.text("Public tracking information", center, y, { align: "center" });
    y += 5;
    pdf.text("Data may update automatically.", center, y, { align: "center" });

    y += 8;
    heading("COLDCHAIN GUARDIAN", 9);
    pdf.setFont("courier", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(75, 75, 75);
    pdf.text("Secure cold-chain shipment tracking", center, y, { align: "center" });

    pdf.save(`${shipment.trackingCode}-shipment-receipt.pdf`);
  };

  const temperatureSafe =
    shipment?.currentTemperature == null ||
    (shipment.currentTemperature >= shipment.safeRange.min &&
      shipment.currentTemperature <= shipment.safeRange.max);

  const statusClass =
    shipment?.status === "delivered"
      ? "bg-success-soft text-success"
      : shipment?.status === "at_risk" || shipment?.status === "delayed"
        ? "bg-critical-soft text-critical"
        : "bg-primary-soft text-primary";

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <main className="mx-auto w-full max-w-3xl">
        <div className="flex justify-center">
          <Logo />
        </div>

        <section className="mt-8 rounded-2xl border bg-card p-6 shadow-overlay sm:p-8">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">Public tracking</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Track your shipment</h1>
            <p className="mt-2 text-muted-foreground">
              Enter your tracking code to see the latest delivery status.
            </p>
          </div>

          {error ? (
            <div role="alert" className="mt-6 flex gap-3 rounded-lg bg-critical-soft px-4 py-3 text-sm">
              <TriangleAlert className="size-5 shrink-0 text-critical" />
              <p className="text-critical">{error}</p>
            </div>
          ) : null}

          <form onSubmit={track} className="mt-7">
            <Label htmlFor="tracking-code">Shipment tracking code</Label>
            <div className="mt-2 flex gap-2">
              <Input
                id="tracking-code"
                value={trackingCode}
                onChange={(event) => setTrackingCode(event.target.value.toUpperCase())}
                placeholder="CCG-48231"
                className="h-12"
              />
              <Button type="submit" disabled={pending} className="h-12 px-5">
                <Search className="size-4" />
                {pending ? "Searching..." : "Track"}
              </Button>
            </div>
          </form>
        </section>

        {shipment ? (
          <section className="mt-5 space-y-4">
            <div className="rounded-2xl border bg-card p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Tracking code
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <h2 className="text-2xl font-bold">{shipment.trackingCode}</h2>
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard.writeText(shipment.trackingCode)}
                      className="text-muted-foreground hover:text-primary"
                      aria-label="Copy tracking code"
                    >
                      <Copy className="size-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-muted-foreground">{shipment.product}</p>
                </div>

                <span className={`rounded-full px-3 py-1.5 text-sm font-semibold capitalize ${statusClass}`}>
                  {shipment.status.replace("_", " ")}
                </span>
              </div>

              <div className="mt-8 flex items-center">
                <MapPin className="size-5 text-primary" />
                <div className="mx-2 h-1 flex-1 rounded-full bg-primary">
                  <div className="h-1 w-1/2 rounded-full bg-primary/30" />
                </div>
                <Truck className="size-5 text-primary" />
                <div className="mx-2 h-1 flex-1 rounded-full bg-border" />
                <MapPin className="size-5 text-muted-foreground" />
              </div>

              <div className="mt-2 grid grid-cols-3 text-xs">
                <div>
                  <p className="font-semibold">{shipment.origin}</p>
                  <p className="text-muted-foreground">Origin</p>
                </div>
                <div className="text-center">
                  <p className="font-semibold text-primary">On route</p>
                  <p className="text-muted-foreground">Current status</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{shipment.destination}</p>
                  <p className="text-muted-foreground">Destination</p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border bg-card p-5">
                <Thermometer className={`size-5 ${temperatureSafe ? "text-success" : "text-critical"}`} />
                <p className="mt-3 text-sm text-muted-foreground">Temperature</p>
                <p className="text-xl font-bold">{shipment.currentTemperature ?? "—"} °C</p>
                <p className={`mt-1 text-xs font-medium ${temperatureSafe ? "text-success" : "text-critical"}`}>
                  {temperatureSafe ? "Within safe range" : "Temperature attention required"}
                </p>
              </div>

              <div className="rounded-xl border bg-card p-5">
                <Clock3 className="size-5 text-primary" />
                <p className="mt-3 text-sm text-muted-foreground">Expected delivery</p>
                <p className="text-lg font-bold">
                  {shipment.eta ? new Date(shipment.eta).toLocaleDateString() : "Not available"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {shipment.eta ? new Date(shipment.eta).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                </p>
              </div>

              <div className="rounded-xl border bg-card p-5">
                <CheckCircle2 className="size-5 text-success" />
                <p className="mt-3 text-sm text-muted-foreground">Last updated</p>
                <p className="text-lg font-bold">{lastRefresh || "Just now"}</p>
                <p className="mt-1 text-xs text-muted-foreground">Auto-refreshes every 30 seconds</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => void shareShipment()}>
                <Share2 className="size-4" />
                Share tracking link
              </Button>
              <Button variant="outline" onClick={downloadSummary}>
                <Download className="size-4" />
                Download summary
              </Button>
              <Button variant="outline" onClick={() => void loadShipment(shipment.trackingCode)}>
                Refresh now
              </Button>
            </div>
          </section>
        ) : null}

        <div className="mt-7 text-center">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm font-medium text-primary">
            <ArrowLeft className="size-4" />
            Team login
          </Link>
        </div>
      </main>
    </div>
  );
}
