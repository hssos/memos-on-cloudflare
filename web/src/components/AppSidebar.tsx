import {
  ArchiveIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  EarthIcon,
  InboxIcon,
  LibraryIcon,
  PaperclipIcon,
  SearchIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import useLocalStorage from "react-use/lib/useLocalStorage";
import MemoDisplaySettingMenu from "@/components/MemoDisplaySettingMenu";
import ShortcutsSection from "@/components/MemoExplorer/ShortcutsSection";
import TagsSection from "@/components/MemoExplorer/TagsSection";
import MemosLogo from "@/components/MemosLogo";
import SearchBar from "@/components/SearchBar";
import StatisticsView from "@/components/StatisticsView";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import UserMenu from "@/components/UserMenu";
import useCurrentUser from "@/hooks/useCurrentUser";
import useMemoExplorerData from "@/hooks/useMemoExplorerData";
import useNavigateTo from "@/hooks/useNavigateTo";
import { useNotifications } from "@/hooks/useUserQueries";
import { cn } from "@/lib/utils";
import { Routes } from "@/router";
import { UserNotification_Status } from "@/types/proto/api/v1/user_service_pb";
import { useTranslate } from "@/utils/i18n";

interface NavItem {
  id: string;
  path: string;
  label: string;
  icon: React.ReactNode;
}

const iconClassName = "size-4 shrink-0";
const iconButtonClassName =
  "flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground";

/**
 * Single desktop sidebar: account header, page switcher, search, calendar,
 * saved views and tags. Replaces the old icon rail + explorer card so the whole
 * left edge reads as one panel.
 */
const AppSidebar = () => {
  const t = useTranslate();
  const location = useLocation();
  const navigateTo = useNavigateTo();
  const currentUser = useCurrentUser();
  const { context, statistics, tags } = useMemoExplorerData();
  const { data: notifications = [] } = useNotifications();
  const [calendarOpen, setCalendarOpen] = useLocalStorage<boolean>("sidebar-calendar-open", true);
  const [searchOpen, setSearchOpen] = useState(false);

  const unreadCount = notifications.filter((n: { status: UserNotification_Status }) => n.status === UserNotification_Status.UNREAD).length;

  const navItems = useMemo<NavItem[]>(
    () => [
      { id: "home", path: Routes.HOME, label: t("common.memos"), icon: <LibraryIcon className={iconClassName} /> },
      { id: "explore", path: Routes.EXPLORE, label: t("common.explore"), icon: <EarthIcon className={iconClassName} /> },
      { id: "attachments", path: Routes.ATTACHMENTS, label: t("common.attachments"), icon: <PaperclipIcon className={iconClassName} /> },
      { id: "inbox", path: Routes.INBOX, label: t("common.inbox"), icon: <InboxIcon className={iconClassName} /> },
      { id: "archived", path: Routes.ARCHIVED, label: t("common.archived"), icon: <ArchiveIcon className={iconClassName} /> },
    ],
    [t],
  );

  const activeItem = navItems.find((item) => item.path === location.pathname) ?? navItems[0];

  return (
    <aside className="sticky top-0 flex h-svh w-[272px] shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
      {/* Account header */}
      <div className="flex shrink-0 items-center gap-1 px-3 pt-4 pb-2">
        <div className="min-w-0 flex-1">
          <MemosLogo />
        </div>
        {currentUser && <UserMenu collapsed />}
      </div>

      {/* Page switcher + tools */}
      <div className="flex shrink-0 items-center gap-1 px-3 pt-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-8 min-w-0 items-center gap-2 rounded-lg border border-border bg-background px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-sidebar-accent"
            >
              {activeItem.icon}
              <span className="truncate">{activeItem.label}</span>
              <ChevronDownIcon className="size-3.5 shrink-0 opacity-50" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            {navItems.map((item) => (
              <DropdownMenuItem key={item.id} onClick={() => navigateTo(item.path)}>
                {item.icon}
                <span className="flex-1 truncate">{item.label}</span>
                {item.id === "inbox" && unreadCount > 0 && (
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{unreadCount > 99 ? "99+" : unreadCount}</span>
                )}
                {item.path === location.pathname && <CheckIcon className="size-3.5 shrink-0 opacity-50" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className={cn(iconButtonClassName, calendarOpen && "text-foreground")}
            aria-label={t("common.calendar")}
            aria-pressed={!!calendarOpen}
            onClick={() => setCalendarOpen(!calendarOpen)}
          >
            <CalendarIcon className={iconClassName} />
          </button>
          <MemoDisplaySettingMenu className={iconButtonClassName} />
          <button
            type="button"
            className={cn(iconButtonClassName, searchOpen && "text-foreground")}
            aria-label={t("memo.search-placeholder")}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((open) => !open)}
          >
            <SearchIcon className={iconClassName} />
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="shrink-0 px-3 pt-2">
          <SearchBar autoFocus />
        </div>
      )}

      {/* Scrollable context: calendar, saved views, tags */}
      <div className="mt-1 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-6">
        {calendarOpen && (
          <div className="pt-1">
            <StatisticsView statisticsData={statistics} flat />
          </div>
        )}
        {currentUser && <ShortcutsSection />}
        <TagsSection readonly={context === "explore"} tagCount={tags} />
      </div>
    </aside>
  );
};

export default AppSidebar;
