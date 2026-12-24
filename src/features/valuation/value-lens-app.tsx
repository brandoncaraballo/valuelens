"use client";

import * as React from "react";
import { validateImageMetadata } from "@/lib/security/image-metadata";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BarChart3Icon,
  CameraIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  CircleDollarSignIcon,
  ClipboardCheckIcon,
  CopyIcon,
  DownloadIcon,
  FileImageIcon,
  FlaskConicalIcon,
  GripVerticalIcon,
  ImagePlusIcon,
  InfoIcon,
  MoonIcon,
  PencilIcon,
  RefreshCwIcon,
  SaveIcon,
  SearchIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UploadCloudIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { buildDemoAnalysis } from "@/lib/analysis/mock";
import type { ProductAnalysis } from "@/lib/analysis/schema";
import { primaryDemoProduct } from "@/lib/demo/data";
import {
  generateListingDraft,
  type ListingDraft,
} from "@/lib/listing/generator";
import {
  DEFAULT_FEE_RULE,
  calculateFeeEstimate,
  calculateValuation,
} from "@/lib/valuation/engine";
import type {
  ConditionGrade,
  NormalizedComparable,
  ProductContext,
  ValuationResult,
} from "@/lib/valuation/types";
import { cn } from "@/lib/utils";

const steps = [
  { id: 0, label: "Upload photos", helper: "Add clear photos of the item" },
  { id: 1, label: "Identify product", helper: "Review sample details" },
  { id: 2, label: "Confirm condition", helper: "Adjust wear and defects" },
  { id: 3, label: "Find comps", helper: "Inspect sold listings" },
  { id: 4, label: "Valuation", helper: "Review result and listing" },
] as const;

const conditionLabels: Record<ConditionGrade, string> = {
  new_with_tags: "New with tags",
  new_without_tags: "New without tags",
  open_box: "Open box",
  excellent: "Excellent",
  very_good: "Very good",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  parts_or_repair: "For parts or repair",
};

const detailSchema = z.object({
  brand: z.string().optional(),
  productName: z.string().optional(),
  productLine: z.string().optional(),
  model: z.string().optional(),
  styleCode: z.string().optional(),
  size: z.string().optional(),
  color: z.string().optional(),
  material: z.string().optional(),
  category: z.string().optional(),
});

type DetailFormValues = z.infer<typeof detailSchema>;

interface UploadedPhoto {
  id: string;
  url: string;
  name: string;
  size: number;
  type: string;
}

interface SavedValuation {
  id: string;
  product: ProductContext;
  valuation: ValuationResult;
  createdAt: string;
  comparableCount: number;
  thumbnail?: string;
  excludedIds?: string[];
  conditionDetails?: string[];
}

const defaultStatuses: Record<
  string,
  "observed" | "inferred" | "user_provided" | "unknown"
> = {
  brand: "observed",
  productName: "inferred",
  productLine: "observed",
  model: "observed",
  styleCode: "observed",
  size: "inferred",
  color: "observed",
  material: "observed",
  category: "inferred",
};

function downloadReport(product: ProductContext, valuation: ValuationResult) {
  const file = new Blob(
    [JSON.stringify({ demo: true, product, valuation }, null, 2)],
    { type: "application/json" },
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "valuation.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function ValueLensApp() {
  const [view, setView] = React.useState<"new" | "dashboard">("new");
  const [activeStep, setActiveStep] = React.useState(0);
  const [photos, setPhotos] = React.useState<UploadedPhoto[]>([]);
  const [product, setProduct] = React.useState<ProductContext>(
    primaryDemoProduct.product,
  );
  const [fieldStatuses, setFieldStatuses] = React.useState(defaultStatuses);
  const [conditionDetails, setConditionDetails] = React.useState<string[]>([
    "Light corner wear",
  ]);
  const [comparables] = React.useState<NormalizedComparable[]>(
    primaryDemoProduct.comparables,
  );
  const [excludedIds, setExcludedIds] = React.useState<Set<string>>(new Set());
  const [showListing, setShowListing] = React.useState(false);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [saved, setSaved] = React.useState<SavedValuation[] | null>(() => {
    if (typeof window === "undefined") return [];
    try {
      const records = JSON.parse(
        window.localStorage.getItem("valuelens-saved") ?? "[]",
      );
      return Array.isArray(records) &&
        records.every(
          (row) => row?.product && row?.valuation && typeof row.id === "string",
        )
        ? records
        : null;
    } catch {
      return null;
    }
  });
  const history = saved ?? [];
  const [dashboardQuery, setDashboardQuery] = React.useState("");
  const [sort, setSort] = React.useState("created");
  const [dark, setDark] = React.useState(false);

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const liveComparables = React.useMemo(
    () =>
      comparables.map((comparable) => ({
        ...comparable,
        excluded: excludedIds.has(comparable.id),
        exclusionReason: excludedIds.has(comparable.id)
          ? "User excluded this comparable."
          : comparable.exclusionReason,
      })),
    [comparables, excludedIds],
  );

  const valuation = React.useMemo(
    () =>
      calculateValuation({
        product,
        comparables: liveComparables,
        feeRule: DEFAULT_FEE_RULE,
        now: new Date("2026-07-22"),
      }),
    [product, liveComparables],
  );

  const listing =
    showListing && valuation.comparableCount > 0
      ? generateListingDraft(product, valuation)
      : null;

  function persistSaved(next: SavedValuation[]) {
    try {
      if (saved === null) throw new Error("Unreadable history");
      window.localStorage.setItem("valuelens-saved", JSON.stringify(next));
      setSaved(next);
      return true;
    } catch {
      toast.error(
        "Cannot update local history. Check browser storage and export your result.",
      );
      return false;
    }
  }

  function saveValuation() {
    const record: SavedValuation = {
      id: `local-${Date.now()}`,
      product,
      valuation,
      createdAt: new Date().toISOString(),
      comparableCount: valuation.comparableCount,
      excludedIds: [...excludedIds],
      conditionDetails,
    };
    if (
      !persistSaved(
        [record, ...history.filter((item) => item.id !== record.id)].slice(
          0,
          20,
        ),
      )
    )
      return;
    toast.success("Valuation saved.");
  }

  function reopenValuation(record: SavedValuation) {
    setProduct(record.product);
    setExcludedIds(new Set(record.excludedIds ?? []));
    setConditionDetails(record.conditionDetails ?? []);
    setShowListing(false);
    photos.forEach((photo) => URL.revokeObjectURL(photo.url));
    setPhotos([]);
    setActiveStep(4);
    setView("new");
    toast("Saved valuation reopened.");
  }

  function deleteValuation(id: string) {
    if (!persistSaved(history.filter((item) => item.id !== id))) return;
    toast("Valuation deleted.");
  }

  async function analyzePhotos() {
    setIsAnalyzing(true);
    try {
      setExcludedIds(new Set());
      setShowListing(false);
      const analysis = buildDemoAnalysis(photos.map((photo) => photo.id));
      applyAnalysis(analysis);
      setActiveStep(1);
      toast.success(
        "Loaded sample product details. Photos stay in this browser.",
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function applyAnalysis(analysis: ProductAnalysis) {
    setProduct((current) => ({
      ...current,
      category: "fashion",
      subcategory: analysis.category.secondary ?? current.subcategory,
      brand: analysis.identification.brand.value ?? current.brand,
      productName:
        analysis.identification.productName.value ?? current.productName,
      productLine:
        analysis.identification.productLine.value ?? current.productLine,
      model: analysis.identification.model.value ?? current.model,
      styleCode: analysis.identification.styleCode.value ?? current.styleCode,
      size: analysis.identification.size.value ?? current.size,
      color: analysis.identification.color.value ?? current.color,
      material: analysis.identification.material.value ?? current.material,
      condition: analysis.proposedCondition.grade,
      accessories: analysis.accessories
        .filter((item) => item.present)
        .map((item) => item.name),
      identificationConfidence: analysis.category.confidence,
      conditionConfidence: analysis.proposedCondition.confidence,
      authenticityRisk: analysis.authenticity.status.includes("concerns")
        ? "high"
        : "medium",
    }));
    setFieldStatuses({
      brand: analysis.identification.brand.status,
      productName: analysis.identification.productName.status,
      productLine: analysis.identification.productLine.status,
      model: analysis.identification.model.status,
      styleCode: analysis.identification.styleCode.status,
      size: analysis.identification.size.status,
      color: analysis.identification.color.status,
      material: analysis.identification.material.status,
      category: analysis.category.confidence > 0.85 ? "observed" : "inferred",
    });
    setConditionDetails(
      analysis.defects.map(
        (defect) => `${defect.severity} ${defect.type.replaceAll("_", " ")}`,
      ),
    );
  }

  function generateListing() {
    setShowListing(true);
    setActiveStep(4);
    toast.success("Listing draft generated for review.");
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Header
        view={view}
        setView={setView}
        dark={dark}
        setDark={setDark}
        onSave={saveValuation}
      />
      {view === "dashboard" ? (
        <Dashboard
          saved={history}
          query={dashboardQuery}
          setQuery={setDashboardQuery}
          sort={sort}
          setSort={setSort}
          onReopen={reopenValuation}
          onDelete={deleteValuation}
        />
      ) : (
        <div className="mx-auto grid max-w-[1540px] grid-cols-1 lg:grid-cols-[184px_minmax(0,1fr)_540px]">
          <StepRail activeStep={activeStep} setActiveStep={setActiveStep} />
          <section className="min-w-0 border-border px-4 pb-28 pt-4 sm:px-6 lg:border-r lg:px-8 lg:pb-10">
            <MobileStepper
              activeStep={activeStep}
              setActiveStep={setActiveStep}
            />
            {activeStep === 0 && (
              <UploadStep
                photos={photos}
                setPhotos={setPhotos}
                isAnalyzing={isAnalyzing}
                onAnalyze={analyzePhotos}
                product={product}
                fieldStatuses={fieldStatuses}
                onContinue={() => setActiveStep(1)}
              />
            )}
            {activeStep === 1 && (
              <IdentifyStep
                product={product}
                setProduct={setProduct}
                fieldStatuses={fieldStatuses}
                setFieldStatuses={setFieldStatuses}
                onContinue={() => setActiveStep(2)}
              />
            )}
            {activeStep === 2 && (
              <ConditionStep
                product={product}
                setProduct={setProduct}
                conditionDetails={conditionDetails}
                setConditionDetails={setConditionDetails}
                onContinue={() => setActiveStep(3)}
              />
            )}
            {activeStep === 3 && (
              <CompsStep
                comparables={liveComparables}
                excludedIds={excludedIds}
                setExcludedIds={setExcludedIds}
                valuation={valuation}
                onContinue={() => setActiveStep(4)}
              />
            )}
            {activeStep === 4 && (
              <ValuationStep
                product={product}
                valuation={valuation}
                comparables={liveComparables}
                listing={listing}
                onGenerateListing={generateListing}
                onSave={saveValuation}
              />
            )}
          </section>
          <EvidencePanel
            product={product}
            valuation={valuation}
            comparables={liveComparables}
            listing={listing}
            onGenerateListing={generateListing}
            onStep={setActiveStep}
          />
        </div>
      )}
    </main>
  );
}

function Header({
  view,
  setView,
  dark,
  setDark,
  onSave,
}: {
  view: "new" | "dashboard";
  setView: (view: "new" | "dashboard") => void;
  dark: boolean;
  setDark: (value: boolean) => void;
  onSave: () => void;
}) {
  return (
    <header className="sticky top-0 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1540px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <button
            className="flex items-center gap-2"
            onClick={() => setView("new")}
            aria-label="Open ValueLens"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <CircleDollarSignIcon />
            </span>
            <span className="text-xl font-semibold">ValueLens</span>
          </button>
          <Separator orientation="vertical" className="hidden h-6 sm:block" />
          <Tabs
            value={view}
            onValueChange={(value) => setView(value as "new" | "dashboard")}
            className="hidden sm:block"
          >
            <TabsList>
              <TabsTrigger value="new">New valuation</TabsTrigger>
              <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="hidden sm:inline-flex">
            <FlaskConicalIcon />
            Demo data
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDark(!dark)}
            aria-label="Toggle light and dark mode"
          >
            <MoonIcon data-icon="inline-start" />
            <span className="hidden sm:inline">Mode</span>
          </Button>
          <Button variant="outline" size="sm" onClick={onSave}>
            <SaveIcon data-icon="inline-start" />
            <span className="hidden sm:inline">Save draft</span>
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 border-t border-border sm:hidden">
        <button
          className={cn(
            "py-2 text-sm",
            view === "new"
              ? "font-medium text-primary"
              : "text-muted-foreground",
          )}
          onClick={() => setView("new")}
        >
          New valuation
        </button>
        <button
          className={cn(
            "py-2 text-sm",
            view === "dashboard"
              ? "font-medium text-primary"
              : "text-muted-foreground",
          )}
          onClick={() => setView("dashboard")}
        >
          Dashboard
        </button>
      </div>
    </header>
  );
}

function StepRail({
  activeStep,
  setActiveStep,
}: {
  activeStep: number;
  setActiveStep: (step: number) => void;
}) {
  return (
    <aside className="hidden min-h-[calc(100vh-56px)] border-r border-border bg-sidebar px-4 py-6 lg:block">
      <div className="flex flex-col gap-8">
        {steps.map((step) => (
          <button
            key={step.id}
            className="grid grid-cols-[32px_1fr] gap-2 text-left"
            onClick={() => setActiveStep(step.id)}
          >
            <span
              className={cn(
                "grid size-8 place-items-center rounded-full border text-sm font-medium",
                activeStep === step.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground",
              )}
            >
              {step.id + 1}
            </span>
            <span className="flex flex-col gap-1">
              <span
                className={cn(
                  "text-sm font-medium",
                  activeStep === step.id ? "text-primary" : "text-foreground",
                )}
              >
                {step.label}
              </span>
              <span className="text-xs leading-5 text-muted-foreground">
                {step.helper}
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-32 flex flex-col gap-3 rounded-lg border border-border bg-background p-3 text-sm">
        <ShieldAlertIcon className="text-primary" />
        <p className="font-medium">Your privacy matters</p>
        <p className="text-muted-foreground">
          Photos are private and used only to analyze your item.
        </p>
      </div>
    </aside>
  );
}

function MobileStepper({
  activeStep,
  setActiveStep,
}: {
  activeStep: number;
  setActiveStep: (step: number) => void;
}) {
  return (
    <nav className="mb-5 lg:hidden" aria-label="Valuation steps">
      <div className="flex items-center gap-1">
        {steps.map((step) => (
          <button
            key={step.id}
            className="flex flex-1 flex-col items-center gap-1 text-xs"
            onClick={() => setActiveStep(step.id)}
          >
            <span
              className={cn(
                "grid size-8 place-items-center rounded-full border font-medium",
                activeStep === step.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : step.id < activeStep
                    ? "border-primary text-primary"
                    : "border-border text-muted-foreground",
              )}
            >
              {step.id < activeStep ? <CheckCircle2Icon /> : step.id + 1}
            </span>
            <span
              className={cn(
                activeStep === step.id
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {step.label.split(" ")[0]}
            </span>
          </button>
        ))}
      </div>
      <Progress
        value={((activeStep + 1) / steps.length) * 100}
        className="mt-3"
      />
    </nav>
  );
}

function UploadStep({
  photos,
  setPhotos,
  isAnalyzing,
  onAnalyze,
  product,
  fieldStatuses,
  onContinue,
}: {
  photos: UploadedPhoto[];
  setPhotos: React.Dispatch<React.SetStateAction<UploadedPhoto[]>>;
  isAnalyzing: boolean;
  onAnalyze: () => void;
  product: ProductContext;
  fieldStatuses: Record<string, string>;
  onContinue: () => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function addFiles(files: FileList | File[]) {
    const selected = Array.from(files).slice(
      0,
      Math.max(0, 10 - photos.length),
    );
    const nextPhotos: UploadedPhoto[] = [];
    for (const file of selected) {
      const error = validateImageMetadata(file);
      if (error) {
        toast.error(error);
        continue;
      }
      let uploadFile = file;
      if (file.size > 300_000) {
        try {
          const imageCompression = (await import("browser-image-compression"))
            .default;
          uploadFile = await imageCompression(file, {
            maxSizeMB: 1.2,
            maxWidthOrHeight: 1600,
            useWebWorker: false,
          });
        } catch {
          uploadFile = file;
        }
      }
      nextPhotos.push({
        id: crypto.randomUUID(),
        url: URL.createObjectURL(uploadFile),
        name: file.name,
        size: uploadFile.size,
        type: file.type,
      });
    }
    setPhotos((current) => [...current, ...nextPhotos].slice(0, 10));
  }

  function movePhoto(index: number, direction: -1 | 1) {
    setPhotos((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        step="Step 1 of 5"
        title="Upload photos"
        description="Add clear photos from multiple angles. Avoid faces, addresses, and payment info."
      />
      <Alert>
        <InfoIcon />
        <AlertTitle>Photo preview only</AlertTitle>
        <AlertDescription>
          Photos stay in this tab. The demo uses a sample handbag and simulated
          sales regardless of your photos.
        </AlertDescription>
      </Alert>
      <div
        className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/35 p-6 text-center"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void addFiles(event.dataTransfer.files);
        }}
      >
        <UploadCloudIcon className="text-primary" />
        <div>
          <p className="text-lg font-medium">Drag and drop photos here</p>
          <p className="text-sm text-muted-foreground">
            JPG, PNG, WebP, and HEIC up to 20MB each. Maximum 10 images.
          </p>
        </div>
        <Button onClick={() => inputRef.current?.click()}>
          <ImagePlusIcon data-icon="inline-start" />
          Choose files
        </Button>
        <input
          ref={inputRef}
          className="sr-only"
          style={{ caretColor: "transparent" }}
          type="file"
          accept="image/heic,image/heif,image/jpeg,image/png,image/webp"
          multiple
          onChange={(event) => {
            if (event.target.files) void addFiles(event.target.files);
          }}
        />
      </div>
      <div
        className="flex gap-3 overflow-x-auto pb-2"
        aria-label="Uploaded photos"
      >
        {photos.length === 0 ? (
          <PhotoGuidance />
        ) : (
          photos.map((photo, index) => (
            <div
              key={photo.id}
              className="relative h-36 w-36 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={`Uploaded product photo ${index + 1}`}
                className="size-full object-cover"
              />
              <div className="absolute left-2 top-2 flex gap-1">
                <Button
                  size="icon-xs"
                  variant="secondary"
                  onClick={() => movePhoto(index, -1)}
                  aria-label="Move photo earlier"
                >
                  <GripVerticalIcon />
                </Button>
              </div>
              <Button
                size="icon-xs"
                variant="secondary"
                className="absolute right-2 top-2"
                onClick={() => {
                  URL.revokeObjectURL(photo.url);
                  setPhotos((current) =>
                    current.filter((item) => item.id !== photo.id),
                  );
                }}
                aria-label="Delete photo"
              >
                <Trash2Icon />
              </Button>
              <Button
                size="icon-xs"
                variant="secondary"
                className="absolute bottom-2 left-2"
                onClick={() => movePhoto(index, 1)}
                aria-label="Move photo later"
              >
                <ChevronRightIcon />
              </Button>
            </div>
          ))
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {photos.length} of 10 photos
      </p>
      <DetectedDetailsPreview product={product} fieldStatuses={fieldStatuses} />
      <div className="sticky bottom-0 -mx-4 flex items-center justify-between border-t border-border bg-background/95 p-4 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:rounded-lg lg:border lg:p-3">
        <p className="hidden text-xs text-muted-foreground sm:block">
          Useful photos: front, back, brand label, size label, product code,
          damage, accessories, packaging.
        </p>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={onContinue}>
            Edit details
          </Button>
          <Button onClick={onAnalyze} disabled={isAnalyzing}>
            {isAnalyzing ? (
              <RefreshCwIcon data-icon="inline-start" />
            ) : (
              <CameraIcon data-icon="inline-start" />
            )}
            {isAnalyzing
              ? "Analyzing..."
              : photos.length
                ? "Load sample details"
                : "Load sample details"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function PhotoGuidance() {
  return (
    <div className="grid min-w-full grid-cols-2 gap-3 sm:grid-cols-4">
      {["Front", "Back", "Brand label", "Damage"].map((label) => (
        <div
          key={label}
          className="flex h-28 flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted/45"
        >
          <FileImageIcon className="text-muted-foreground" />
          <span className="text-sm font-medium">{label}</span>
        </div>
      ))}
    </div>
  );
}

function StepHeading({
  step,
  title,
  description,
}: {
  step: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium text-primary">{step}</p>
      <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
        {title}
      </h1>
      <p className="max-w-2xl text-muted-foreground">{description}</p>
    </div>
  );
}

function StatusBadge({ status }: { status?: string }) {
  if (status === "observed") return <Badge variant="secondary">Observed</Badge>;
  if (status === "user_provided") return <Badge>User provided</Badge>;
  if (status === "unknown") return <Badge variant="outline">Unknown</Badge>;
  return <Badge variant="outline">Inferred</Badge>;
}

function DetectedDetailsPreview({
  product,
  fieldStatuses,
}: {
  product: ProductContext;
  fieldStatuses: Record<string, string>;
}) {
  const rows = [
    ["Brand", product.brand, "brand"],
    ["Model", product.model, "model"],
    ["Material", product.material, "material"],
    ["Style code", product.styleCode, "styleCode"],
    ["Color", product.color, "color"],
    ["Category", product.subcategory ?? product.category, "category"],
  ] as const;
  return (
    <section className="rounded-lg border border-border bg-background p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Sample product details</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map(([label, value, key]) => (
          <div key={label} className="rounded-lg border border-border p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{label}</span>
              <StatusBadge status={fieldStatuses[key]} />
            </div>
            <p className="truncate text-sm font-medium">{value ?? "Unknown"}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function IdentifyStep({
  product,
  setProduct,
  fieldStatuses,
  setFieldStatuses,
  onContinue,
}: {
  product: ProductContext;
  setProduct: React.Dispatch<React.SetStateAction<ProductContext>>;
  fieldStatuses: Record<string, string>;
  setFieldStatuses: React.Dispatch<
    React.SetStateAction<
      Record<string, "observed" | "inferred" | "user_provided" | "unknown">
    >
  >;
  onContinue: () => void;
}) {
  const form = useForm<DetailFormValues>({
    resolver: zodResolver(detailSchema),
    defaultValues: {
      brand: product.brand ?? "",
      productName: product.productName ?? "",
      productLine: product.productLine ?? "",
      model: product.model ?? "",
      styleCode: product.styleCode ?? "",
      size: product.size ?? "",
      color: product.color ?? "",
      material: product.material ?? "",
      category: product.subcategory ?? product.category,
    },
  });

  function submit(values: DetailFormValues) {
    setProduct((current) => ({
      ...current,
      brand: values.brand,
      productName: values.productName,
      productLine: values.productLine,
      model: values.model,
      styleCode: values.styleCode,
      size: values.size,
      color: values.color,
      material: values.material,
      subcategory: values.category,
      identificationConfidence: Math.max(
        current.identificationConfidence,
        0.82,
      ),
    }));
    setFieldStatuses((current) => {
      const next = { ...current };
      Object.keys(values).forEach((key) => {
        next[key] = "user_provided";
      });
      return next;
    });
    onContinue();
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={form.handleSubmit(submit)}>
      <StepHeading
        step="Step 2 of 5"
        title="Identify product"
        description="Review what was observed, inferred, or supplied by you. Inferred fields are never treated as confirmed."
      />
      <Alert>
        <AlertTriangleIcon />
        <AlertTitle>Possible match requires review</AlertTitle>
        <AlertDescription>
          The sample sales are for the Speedy 30. Changing the model can leave
          you without matching sales.
        </AlertDescription>
      </Alert>
      <FieldGroup>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[
            ["brand", "Brand"],
            ["productName", "Product name"],
            ["productLine", "Product line"],
            ["model", "Model"],
            ["styleCode", "Style code / SKU"],
            ["size", "Size"],
            ["color", "Color"],
            ["material", "Material"],
            ["category", "Subcategory"],
          ].map(([name, label]) => (
            <Field key={name}>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor={name}>{label}</FieldLabel>
                <StatusBadge status={fieldStatuses[name]} />
              </div>
              <Input
                id={name}
                {...form.register(name as keyof DetailFormValues)}
              />
            </Field>
          ))}
        </div>
      </FieldGroup>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => form.reset()}>
          Reset
        </Button>
        <Button type="submit">
          Continue to condition
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </form>
  );
}

function ConditionStep({
  product,
  setProduct,
  conditionDetails,
  setConditionDetails,
  onContinue,
}: {
  product: ProductContext;
  setProduct: React.Dispatch<React.SetStateAction<ProductContext>>;
  conditionDetails: string[];
  setConditionDetails: React.Dispatch<React.SetStateAction<string[]>>;
  onContinue: () => void;
}) {
  const details = [
    "Stains",
    "Holes",
    "Pilling",
    "Fading",
    "Cracking graphics",
    "Odor",
    "Loose stitching",
    "Missing accessories",
  ];
  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        step="Step 3 of 5"
        title="Confirm condition"
        description="Choose a grade to compare the item with similar sales."
      />
      <FieldSet>
        <FieldLegend>Standardized condition</FieldLegend>
        <FieldDescription>
          Choose the closest grade. Specific defects are stored separately.
        </FieldDescription>
        <ToggleGroup
          value={[product.condition]}
          onValueChange={(value) => {
            const selected = Array.isArray(value) ? value[0] : value;
            if (selected) {
              setProduct((current) => ({
                ...current,
                condition: selected as ConditionGrade,
                conditionConfidence: 0.92,
              }));
            }
          }}
          className="flex w-full flex-wrap"
          spacing={1}
        >
          {Object.entries(conditionLabels).map(([value, label]) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="min-w-28 flex-1"
            >
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FieldSet>
      <FieldSet>
        <FieldLegend>Category-specific details</FieldLegend>
        <FieldDescription>
          Mark visible issues for your records. Only the condition grade changes
          the estimate.
        </FieldDescription>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {details.map((detail) => {
            const checked = conditionDetails.includes(detail);
            return (
              <Field
                key={detail}
                orientation="horizontal"
                className="rounded-lg border border-border p-3"
              >
                <Switch
                  checked={checked}
                  onCheckedChange={(value) =>
                    setConditionDetails((current) =>
                      value
                        ? [...current, detail]
                        : current.filter((item) => item !== detail),
                    )
                  }
                  aria-label={detail}
                />
                <FieldTitle>{detail}</FieldTitle>
              </Field>
            );
          })}
        </div>
      </FieldSet>
      <Alert>
        <ShieldAlertIcon />
        <AlertTitle>No authenticity claim from photos</AlertTitle>
        <AlertDescription>
          For luxury, sneakers, watches, jewelry, and collectibles, show “No
          obvious concerns visible” rather than “Authentic.”
        </AlertDescription>
      </Alert>
      <div className="flex justify-end">
        <Button onClick={onContinue}>
          Find comparable sales
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
}

function CompsStep({
  comparables,
  excludedIds,
  setExcludedIds,
  valuation,
  onContinue,
}: {
  comparables: NormalizedComparable[];
  excludedIds: Set<string>;
  setExcludedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  valuation: ValuationResult;
  onContinue: () => void;
}) {
  const [filter, setFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const accepted = new Set(valuation.includedComparables.map((row) => row.id));
  const scored = new Map(
    [...valuation.includedComparables, ...valuation.excludedComparables].map(
      (row) => [row.id, row],
    ),
  );
  const visible = comparables
    .map((row) => scored.get(row.id) ?? row)
    .filter((comparable) => {
      const text = [
        comparable.title,
        comparable.model,
        comparable.size,
        comparable.condition?.replaceAll("_", " "),
      ].join(" ");
      if (!text.toLowerCase().includes(search.trim().toLowerCase()))
        return false;
      if (filter === "included") return accepted.has(comparable.id);
      if (filter === "excluded") return !accepted.has(comparable.id);
      return true;
    });
  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        step="Step 4 of 5"
        title="Find comparable sales"
        description="Only completed sold comparables receive full valuation weight. Active listings are clearly labeled."
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <SearchIcon className="text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search comps by model, size, condition"
            className="w-full sm:w-80"
          />
        </div>
        <Select
          value={filter}
          onValueChange={(value) => value && setFilter(value)}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Filter" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">All records</SelectItem>
              <SelectItem value="included">Included</SelectItem>
              <SelectItem value="excluded">Excluded</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <ComparableTable
        comparables={visible}
        excludedIds={excludedIds}
        setExcludedIds={setExcludedIds}
      />
      <Alert>
        <InfoIcon />
        <AlertTitle>
          {valuation.warning ?? "Recalculated immediately"}
        </AlertTitle>
        <AlertDescription>
          Current fair-market range is ${valuation.fairMarket.low}-$
          {valuation.fairMarket.high} using {valuation.comparableCount} included
          sold comps.
        </AlertDescription>
      </Alert>
      <div className="flex justify-end">
        <Button onClick={onContinue}>
          Review valuation
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
}

function ComparableTable({
  comparables,
  excludedIds,
  setExcludedIds,
}: {
  comparables: NormalizedComparable[];
  excludedIds: Set<string>;
  setExcludedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Consider</TableHead>
            <TableHead>Listing</TableHead>
            <TableHead>Sold date</TableHead>
            <TableHead>Total buyer cost</TableHead>
            <TableHead>Match</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {comparables.map((comparable) => {
            const excluded = excludedIds.has(comparable.id);
            return (
              <TableRow
                key={comparable.id}
                className={cn(excluded && "opacity-55")}
              >
                <TableCell>
                  <Switch
                    checked={!excluded}
                    onCheckedChange={(value) =>
                      setExcludedIds((current) => {
                        const next = new Set(current);
                        if (value) next.delete(comparable.id);
                        else next.add(comparable.id);
                        return next;
                      })
                    }
                    aria-label={`Include ${comparable.title}`}
                  />
                </TableCell>
                <TableCell className="min-w-64">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{comparable.title}</span>
                      {comparable.demo && (
                        <Badge variant="secondary">Demo data</Badge>
                      )}
                      <Badge
                        variant={
                          comparable.sourceType === "sold"
                            ? "outline"
                            : "secondary"
                        }
                      >
                        {comparable.sourceType === "sold"
                          ? "Sold"
                          : "Active listing"}
                      </Badge>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {"hardExclusionReason" in comparable &&
                      typeof comparable.hardExclusionReason === "string"
                        ? comparable.hardExclusionReason
                        : comparable.matchExplanation}
                    </span>
                  </div>
                </TableCell>
                <TableCell>{comparable.saleDate ?? "Not sold"}</TableCell>
                <TableCell>
                  ${comparable.totalBuyerPrice ?? comparable.soldPrice ?? 0}
                </TableCell>
                <TableCell>{comparable.matchScore}%</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function ValuationStep({
  product,
  valuation,
  comparables,
  listing,
  onGenerateListing,
  onSave,
}: {
  product: ProductContext;
  valuation: ValuationResult;
  comparables: NormalizedComparable[];
  listing: ListingDraft | null;
  onGenerateListing: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        step="Step 5 of 5"
        title="Valuation result"
        description="The estimate is grounded in comparable sold products, fees, match quality, and confidence caps."
      />
      <ValueSummary valuation={valuation} />
      <VisualizationGrid valuation={valuation} comparables={comparables} />
      <section className="rounded-lg border border-border p-4">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Listing generator</h2>
            <p className="text-sm text-muted-foreground">
              Requires user review before copying. Private serials are excluded.
            </p>
          </div>
          <Button
            disabled={!valuation.comparableCount}
            onClick={onGenerateListing}
          >
            <ClipboardCheckIcon data-icon="inline-start" />
            Generate listing
          </Button>
        </div>
        {listing ? (
          <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
            <Textarea
              readOnly
              value={`${listing.title}\n\n${listing.description}`}
              rows={10}
            />
            <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
              <p className="text-sm text-muted-foreground">
                Suggested list price
              </p>
              <p className="text-3xl font-semibold">${listing.price}</p>
              <p className="text-sm">
                Negotiation floor: ${listing.negotiationFloor}
              </p>
              <div className="flex flex-wrap gap-2">
                {listing.keywords.map((keyword) => (
                  <Badge key={keyword} variant="secondary">
                    {keyword}
                  </Badge>
                ))}
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  navigator.clipboard
                    .writeText(`${listing.title}\n\n${listing.description}`)
                    .then(
                      () => toast.success("Listing copied."),
                      () => toast.error("Select and copy the text manually."),
                    );
                }}
              >
                <CopyIcon data-icon="inline-start" />
                Copy reviewed listing
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
            Listing draft will appear here after valuation review.
          </div>
        )}
      </section>
      <Alert>
        <AlertTriangleIcon />
        <AlertTitle>No authenticity claim from photos.</AlertTitle>
        <AlertDescription>
          Value scenarios should be adjusted if professional authentication is
          required or unavailable for {product.brand ?? "this item"}.
        </AlertDescription>
      </Alert>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          onClick={() => downloadReport(product, valuation)}
        >
          <DownloadIcon data-icon="inline-start" />
          Export JSON
        </Button>
        <Button onClick={onSave}>
          <SaveIcon data-icon="inline-start" />
          Save valuation
        </Button>
      </div>
    </div>
  );
}

function ValueSummary({ valuation }: { valuation: ValuationResult }) {
  return (
    <div className="grid gap-3 md:grid-cols-4">
      <MetricCard
        title="Quick sale"
        value={`$${valuation.quickSale.low} - $${valuation.quickSale.high}`}
        helper="Faster sale range"
      />
      <MetricCard
        title="Fair market"
        value={`$${valuation.fairMarket.low} - $${valuation.fairMarket.high}`}
        helper="Typical selling range"
      />
      <MetricCard
        title="List price"
        value={`$${valuation.recommendedListPrice}`}
        helper="Allows negotiation"
      />
      <MetricCard
        title="Net proceeds"
        value={`$${valuation.expectedNet.low} - $${valuation.expectedNet.high}`}
        helper="After estimated fees"
      />
    </div>
  );
}

function MetricCard({
  title,
  value,
  helper,
}: {
  title: string;
  value: string;
  helper: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{helper}</p>
      </CardContent>
    </Card>
  );
}

function VisualizationGrid({
  valuation,
  comparables,
}: {
  valuation: ValuationResult;
  comparables: NormalizedComparable[];
}) {
  const included = valuation.includedComparables;
  const distribution = included.map((comparable) => ({
    name: comparable.id.replace("speedy-", "#"),
    price: comparable.convertedPrice,
  }));
  const timeline = [...included]
    .sort((a, b) => String(a.saleDate).localeCompare(String(b.saleDate)))
    .map((comparable) => ({
      date: comparable.saleDate?.slice(5) ?? "n/a",
      price: comparable.convertedPrice,
    }));
  const conditionRows = Object.entries(conditionLabels).map(
    ([condition, label]) => ({
      condition: label,
      count: comparables.filter(
        (comparable) => comparable.condition === condition,
      ).length,
    }),
  );
  const netRows = ["Base fee", "+1 point", "+2 points"].map(
    (marketplace, index) => {
      const fee = calculateFeeEstimate(
        {
          ...DEFAULT_FEE_RULE,
          marketplace,
          percentageFee: DEFAULT_FEE_RULE.percentageFee + index * 0.01,
        },
        valuation.recommendedListPrice,
      );
      return { marketplace, net: Math.round(fee.estimatedNet) };
    },
  );

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <ChartPanel
        title="Price distribution"
        description="Included sold comparable buyer costs. Units: USD."
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={distribution}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" />
            <YAxis domain={[0, "dataMax + 100"]} />
            <RechartsTooltip formatter={(value) => `$${value}`} />
            <Bar dataKey="price" fill="var(--primary)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartPanel>
      <ChartPanel
        title="Sold-price timeline"
        description="Recent sold comps by sale date. Units: USD."
      >
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={timeline}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" />
            <YAxis domain={[0, "dataMax + 100"]} />
            <RechartsTooltip formatter={(value) => `$${value}`} />
            <Line
              type="monotone"
              dataKey="price"
              stroke="var(--primary)"
              strokeWidth={2}
              dot
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartPanel>
      <ChartPanel
        title="Condition comparison"
        description="Comparable count by condition."
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={conditionRows}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="condition" hide />
            <YAxis allowDecimals={false} />
            <RechartsTooltip />
            <Bar dataKey="count" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartPanel>
      <ChartPanel
        title="Fee sensitivity"
        description="Illustrative net proceeds in USD as selling fees increase."
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={netRows}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="marketplace" />
            <YAxis domain={[0, "dataMax + 100"]} />
            <RechartsTooltip formatter={(value) => `$${value}`} />
            <Bar dataKey="net" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartPanel>
    </div>
  );
}

function ChartPanel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border p-4">
      <div className="mb-3">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
      <p className="sr-only">{description}</p>
    </section>
  );
}

function EvidencePanel({
  product,
  valuation,
  comparables,
  listing,
  onGenerateListing,
  onStep,
}: {
  product: ProductContext;
  valuation: ValuationResult;
  comparables: NormalizedComparable[];
  listing: ListingDraft | null;
  onGenerateListing: () => void;
  onStep: (step: number) => void;
}) {
  return (
    <aside className="hidden min-h-[calc(100vh-56px)] bg-muted/20 p-5 lg:block">
      <div className="sticky top-20 flex flex-col gap-4">
        <ValueSummary valuation={valuation} />
        <section className="rounded-lg border border-border bg-background p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Confidence</h2>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Confidence scoring details"
                  >
                    <InfoIcon />
                  </Button>
                }
              />
              <TooltipContent>
                Based on identification, identifiers, sold comps, match quality,
                dispersion, recency, condition, and source reliability.
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="flex items-center gap-5">
            <div className="grid size-28 place-items-center rounded-full border-8 border-primary">
              <div className="text-center">
                <p className="text-2xl font-semibold">
                  {valuation.confidenceScore}%
                </p>
                <p className="text-sm text-muted-foreground">
                  {valuation.confidenceLabel}
                </p>
              </div>
            </div>
            <ul className="flex flex-col gap-2 text-sm">
              {valuation.valueDrivers.map((driver) => (
                <li key={driver} className="flex gap-2">
                  <CheckCircle2Icon className="text-success" />
                  {driver}
                </li>
              ))}
            </ul>
          </div>
          <Alert className="mt-4">
            <AlertTriangleIcon />
            <AlertTitle>No authenticity claim from photos.</AlertTitle>
          </Alert>
        </section>
        <section className="rounded-lg border border-border bg-background">
          <div className="flex items-center justify-between border-b border-border p-3">
            <h2 className="font-semibold">Comparable sold listings</h2>
            <Button variant="link" onClick={() => onStep(3)}>
              See all ({comparables.length})
            </Button>
          </div>
          <ScrollArea className="h-72">
            {comparables.slice(0, 5).map((comparable) => (
              <div
                key={comparable.id}
                className="grid grid-cols-[1fr_80px] gap-2 border-b border-border p-3 text-sm last:border-b-0"
              >
                <div>
                  <p className="font-medium">{comparable.title}</p>
                  <p className="text-muted-foreground">
                    {comparable.condition
                      ? conditionLabels[comparable.condition]
                      : "Condition unknown"}{" "}
                    · {comparable.saleDate ?? "not sold"}
                  </p>
                </div>
                <p className="text-right font-semibold">
                  ${comparable.totalBuyerPrice ?? comparable.soldPrice}
                </p>
              </div>
            ))}
          </ScrollArea>
        </section>
        <section className="rounded-lg border border-border bg-background p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recommended listing</h2>
            <Button
              disabled={!valuation.comparableCount}
              variant="outline"
              size="sm"
              onClick={onGenerateListing}
            >
              {listing ? "Refresh" : "Generate"}
            </Button>
          </div>
          <div className="grid grid-cols-[72px_1fr] gap-3">
            <div
              className="rounded-lg border border-border"
              style={{ background: primaryDemoProduct.thumbnail }}
            />
            <div>
              <p className="font-medium">
                {listing?.title ?? `${product.brand} ${product.model}`}
              </p>
              <p className="text-sm text-muted-foreground">
                List price ${valuation.recommendedListPrice}
              </p>
            </div>
          </div>
        </section>
      </div>
    </aside>
  );
}

function Dashboard({
  saved,
  query,
  setQuery,
  sort,
  setSort,
  onReopen,
  onDelete,
}: {
  saved: SavedValuation[];
  query: string;
  setQuery: (value: string) => void;
  sort: string;
  setSort: (value: string) => void;
  onReopen: (record: SavedValuation) => void;
  onDelete: (id: string) => void;
}) {
  const rows = [...saved]
    .filter((row) =>
      `${row.product.brand ?? ""} ${row.product.model ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "confidence"
        ? b.valuation.confidenceScore - a.valuation.confidenceScore
        : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  return (
    <section className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-primary">Saved valuations</p>
        <h1 className="text-3xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground">
          Search, sort, reopen, export, and delete saved valuation sessions.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_220px]">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by product, brand, or model"
        />
        <Select value={sort} onValueChange={(value) => value && setSort(value)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="created">Newest first</SelectItem>
              <SelectItem value="confidence">Confidence</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center">
          <BarChart3Icon className="mx-auto text-muted-foreground" />
          <p className="mt-3 font-medium">No matching saved valuations</p>
          <p className="text-sm text-muted-foreground">
            Save a valuation from the wizard to see it here.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {rows.map((row) => (
            <Card key={row.id}>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="size-16 rounded-lg border border-border"
                    style={{
                      background: row.thumbnail ?? primaryDemoProduct.thumbnail,
                    }}
                  />
                  <div>
                    <CardTitle>
                      {[row.product.brand, row.product.model]
                        .filter(Boolean)
                        .join(" ")}
                    </CardTitle>
                    <CardDescription>
                      {row.product.category} ·{" "}
                      {new Date(row.createdAt).toLocaleDateString()} ·{" "}
                      {row.comparableCount} comps
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge>{row.valuation.confidenceLabel}</Badge>
                  <Badge variant="secondary">
                    ${row.valuation.fairMarket.low}-$
                    {row.valuation.fairMarket.high}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => onReopen(row)}>
                  <PencilIcon data-icon="inline-start" />
                  Reopen
                </Button>
                <Button
                  variant="outline"
                  onClick={() => downloadReport(row.product, row.valuation)}
                >
                  <DownloadIcon data-icon="inline-start" /> Export JSON
                </Button>
                <Button variant="destructive" onClick={() => onDelete(row.id)}>
                  <Trash2Icon data-icon="inline-start" />
                  Delete
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
