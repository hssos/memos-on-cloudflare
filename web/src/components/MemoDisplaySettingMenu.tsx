import { Columns2Icon, Columns3Icon, InfinityIcon, ListIcon, Settings2Icon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { type MemoLayout, useView } from "@/contexts/ViewContext";
import { cn } from "@/lib/utils";
import { useTranslate } from "@/utils/i18n";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

interface Props {
  className?: string;
}

const LAYOUT_OPTIONS: { value: MemoLayout; icon: typeof ListIcon; labelKey: string }[] = [
  { value: "list", icon: ListIcon, labelKey: "memo.layout-list" },
  { value: "2", icon: Columns2Icon, labelKey: "memo.layout-two-columns" },
  { value: "3", icon: Columns3Icon, labelKey: "memo.layout-three-columns" },
  { value: "auto", icon: InfinityIcon, labelKey: "memo.layout-auto" },
];

function MemoDisplaySettingMenu({ className }: Props) {
  const t = useTranslate();
  const { orderByTimeAsc, timeBasis, layout, fullWidth, setTimeBasis, setLayout, setFullWidth, toggleSortOrder } = useView();
  const isApplying = orderByTimeAsc !== false || timeBasis !== "create_time" || layout !== "list" || fullWidth;

  return (
    <Popover>
      <PopoverTrigger className={cn(className, isApplying ? "text-primary bg-primary/10 rounded" : "opacity-40")}>
        <Settings2Icon className="w-4 h-auto shrink-0" />
      </PopoverTrigger>
      <PopoverContent align="end" alignOffset={-12} sideOffset={14} className="w-72">
        <div className="flex flex-col gap-3 p-1">
          {/* Layout switcher */}
          <div className="w-full flex flex-row justify-between items-center gap-2">
            <span className="text-sm shrink-0 text-foreground">{t("memo.layout")}</span>
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5">
              {LAYOUT_OPTIONS.map(({ value, icon: Icon, labelKey }) => (
                <button
                  key={value}
                  type="button"
                  title={t(labelKey)}
                  aria-label={t(labelKey)}
                  aria-pressed={layout === value}
                  onClick={() => setLayout(value)}
                  className={cn(
                    "flex h-7 min-w-7 items-center justify-center gap-1 rounded-md px-1.5 text-xs transition-colors",
                    layout === value
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  {value === "list" || value === "auto" ? <span>{t(labelKey)}</span> : <span>{value}</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Sort field */}
          <div className="w-full flex flex-row justify-between items-center gap-2">
            <span className="text-sm shrink-0 text-foreground">{t("memo.order-by")}</span>
            <Select value={timeBasis} onValueChange={(value) => setTimeBasis(value === "update_time" ? "update_time" : "create_time")}>
              <SelectTrigger size="sm" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="create_time">{t("common.created-at")}</SelectItem>
                <SelectItem value="update_time">{t("common.last-updated-at")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Sort direction */}
          <div className="w-full flex flex-row justify-between items-center gap-2">
            <span className="text-sm shrink-0 text-foreground">{t("memo.order-direction")}</span>
            <Select
              value={orderByTimeAsc.toString()}
              onValueChange={(value) => {
                if ((value === "true") !== orderByTimeAsc) {
                  toggleSortOrder();
                }
              }}
            >
              <SelectTrigger size="sm" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="false">{t("memo.newest-first")}</SelectItem>
                <SelectItem value="true">{t("memo.oldest-first")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="h-px w-full bg-border" />

          {/* Full width */}
          <div className="flex flex-col gap-1">
            <div className="w-full flex flex-row justify-between items-center gap-2">
              <span className="text-sm shrink-0 text-foreground">{t("memo.full-width")}</span>
              <Switch checked={fullWidth} onCheckedChange={setFullWidth} />
            </div>
            <p className="text-xs leading-snug text-muted-foreground">{t("memo.full-width-hint")}</p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default MemoDisplaySettingMenu;
