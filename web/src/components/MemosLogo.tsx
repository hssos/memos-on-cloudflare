import { useInstance } from "@/contexts/InstanceContext";
import { cn } from "@/lib/utils";
import UserAvatar from "./UserAvatar";

interface Props {
  className?: string;
  collapsed?: boolean;
}

function MemosLogo(props: Props) {
  const { collapsed } = props;
  const { generalSetting: instanceGeneralSetting } = useInstance();
  const title = instanceGeneralSetting.customProfile?.title || "Memos";
  const customLogoUrl = instanceGeneralSetting.customProfile?.logoUrl;

  return (
    <div className={cn("relative w-full h-auto shrink-0", props.className)}>
      <div className={cn("w-auto flex flex-row justify-start items-center text-foreground", collapsed ? "px-1" : "px-3")}>
        {customLogoUrl ? (
          <UserAvatar className="shrink-0" avatarUrl={customLogoUrl} />
        ) : (
          /* Default brand mark: transparent line art, so it picks up whatever the
             surface colour is (no tile, no outer frame behind it). */
          <img className="brand-logo h-8 w-8 shrink-0 object-contain" src="/full-logo.webp" decoding="async" alt="" />
        )}
        {!collapsed && <span className="ml-2 text-lg font-medium text-foreground shrink truncate">{title}</span>}
      </div>
    </div>
  );
}

export default MemosLogo;
