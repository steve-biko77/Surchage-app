"use client";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import InstallBanner from "./InstallBanner";
import PushOptIn from "./PushOptIn";

export default function AppNotices() {
  const pathname = usePathname();
  const notices = <><InstallBanner/><PushOptIn/></>;
  if (pathname !== "/lobby") return <>{notices}</>;
  return <div className="app-notices">
    <details><summary><Bell size={15}/> Rappels</summary><div className="app-notices-popover">{notices}</div></details>
  </div>;
}