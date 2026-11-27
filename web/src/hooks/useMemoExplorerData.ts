import { useEffect, useMemo, useState } from "react";
import { matchPath, useLocation } from "react-router-dom";
import type { MemoExplorerContext } from "@/components/MemoExplorer";
import { userServiceClient } from "@/connect";
import useCurrentUser from "@/hooks/useCurrentUser";
import { useFilteredMemoStats } from "@/hooks/useFilteredMemoStats";
import { Routes } from "@/router";
import type { StatisticsData } from "@/types/statistics";

const ARCHIVED_ROUTE = "/archived";
const PROFILE_ROUTE = "/u/:username";

interface MemoExplorerData {
  context: MemoExplorerContext;
  statistics: StatisticsData;
  tags: Record<string, number>;
}

/**
 * Resolves the explorer context (home/explore/archived/profile) for the current
 * route together with the statistics and tag counts the sidebar needs.
 * Shared by the desktop sidebar and the mobile explorer drawer so both render
 * exactly the same data.
 */
export const useMemoExplorerData = (): MemoExplorerData => {
  const location = useLocation();
  const currentUser = useCurrentUser();
  const [profileUserName, setProfileUserName] = useState<string | undefined>();

  const context: MemoExplorerContext = useMemo(() => {
    if (location.pathname === Routes.HOME) return "home";
    if (location.pathname === Routes.EXPLORE) return "explore";
    if (matchPath(ARCHIVED_ROUTE, location.pathname)) return "archived";
    if (matchPath(PROFILE_ROUTE, location.pathname)) return "profile";
    return "home"; // fallback
  }, [location.pathname]);

  useEffect(() => {
    const match = matchPath(PROFILE_ROUTE, location.pathname);
    if (match && context === "profile") {
      const username = match.params.username;
      if (username) {
        userServiceClient
          .getUser({ name: `users/${username}` })
          .then((user) => {
            setProfileUserName(user.name);
          })
          .catch((error) => {
            console.error("Failed to fetch profile user:", error);
            setProfileUserName(undefined);
          });
      }
    } else {
      setProfileUserName(undefined);
    }
  }, [location.pathname, context]);

  const statsUserName = useMemo(() => {
    if (context === "home") return currentUser?.name;
    if (context === "profile") return profileUserName;
    return undefined;
  }, [context, currentUser, profileUserName]);

  const { statistics, tags } = useFilteredMemoStats({ userName: statsUserName, context });

  return { context, statistics, tags };
};

export default useMemoExplorerData;
